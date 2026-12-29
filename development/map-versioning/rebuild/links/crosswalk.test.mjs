import test from 'node:test';
import assert from 'node:assert/strict';
import {streetTop,streetInset} from '../../../../site/city2d-grid.js';
import {streetZebraOffset,pedestrianRoadPlace} from '../../../../site/city2d-streets.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';

const i=500,j=500,x=i*840,y=streetTop(j),dy=streetInset(j);
const cx=x+420,cy=y+dy+280,d=streetZebraOffset;
const fixture=(extra={})=>{
  const tile={x,y,dy,...extra};
  const ground=streetGround({around:()=>[],at:()=>null},{at:()=>tile});
  return {ground,tile};
};

test('a saved foot or short packet may stop on either end of a native zebra',()=>{
  const {tile,ground}=fixture();
  for(const side of [-1,1])for(const s of [-1,1])for(const across of [true,false]){
    const at=(r,lateral=0)=>across?[cx+side*(d+lateral),cy+s*r]:[cx+s*r,cy+side*(d+lateral)];
    assert.equal(pedestrianRoadPlace(tile,...at(70)),'road');
    assert.equal(pedestrianRoadPlace(tile,...at(67)),'zebra');
    assert.equal(pedestrianRoadPlace(tile,...at(73)),null);
    for(let u=67;u<73;u+=.25){
      assert.ok(ground.clear(at(u)),JSON.stringify(at(u)));
      assert.ok(ground.clear(at(u),at(u+.25)));
      assert.ok(ground.clear(at(u+.25),at(u)));
    }
    assert.ok(!ground.clear(at(70,13)));
    assert.ok(!ground.clear(at(60,13)));
    assert.ok(!ground.clear(at(69,14),at(71,14)));
  }
});

test('a missing stripe, blocked pavement and nearby parallel road do not authorize a shortcut',()=>{
  const p=[cx-d,cy-70];
  assert.equal(fixture({rural:true}).ground.clear(p),false);
  assert.equal(fixture({boxes:[[420-d-6,dy+208,12,5,'wall']]}).ground.clear(p),false);
  assert.equal(fixture({busCourt:true}).ground.clear(p),false);
  assert.equal(fixture().ground.clear([cx-d-18,cy-71],[cx-d-30,cy]),false);
  assert.equal(fixture().ground.clear([cx,cy]),false);
});
