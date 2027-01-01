import test from 'node:test';
import assert from 'node:assert/strict';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {linkApproachGround} from '../../../../site/city2d-rebuild-link-ground.js';
import {streetRow} from '../../../../site/city2d-grid.js';

const start=[8914204,7696362]; // 海门渔市. All same-tile corners are behind the original bus court.
const stations=[[8917740,7696445],[8917740,7699325],[8917726,7693565]];
test('a stranded native bus court can reach each adjoining sign and return at street scale',async()=>{
  const {original,view,pin}=await linksFixture();
  const g=await linkGround({original,view,pin})(start);
  assert.ok(g.clear(start));assert.equal(g.anchors(start).length,0);
  const read=linkApproachGround(g,[start,...stations]);
  const district=view.districtAt(...start);
  for(const q of stations)for(const [a,b] of [[start,q],[q,start]]){
    const path=read.walk(a,b,{limit:512});
    assert.ok(path?.points.length>1,'no link to '+b);
    assert.deepEqual(path.points[0],a);assert.deepEqual(path.points.at(-1),b);
    const starting=a===start?path.points:path.points.slice().reverse();
    assert.ok(starting.slice(1,3).some(p=>p[0]===8913826||p[1]===7695976));
    for(let i=1;i<starting.length;i++){
      const x=starting[i-1],y=starting[i];
      assert.ok(g.clear(x,y)&&g.clear(y,x));assert.equal(view.districtAt(...y),district);
    }
  }
  const i=Math.floor(start[0]/840),j=streetRow(start[1]);
  const changed={...g,lookup:(x,y)=>x===i&&y===j?g.lookup(x,y):{...g.lookup(x,y),changed:true}};
  assert.equal(linkApproachGround(changed,[start,stations[0]]).walk(start,stations[0]),null);
  const missing={...g,lookup:(x,y)=>x===i&&y===j?g.lookup(x,y):{tile:null}};
  assert.equal(linkApproachGround(missing,[start,stations[0]]).walk(start,stations[0]),null);
  assert.equal(linkApproachGround(g,[stations[0]]).walk(start,stations[0]),null);
});
