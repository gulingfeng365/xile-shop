import test from 'node:test';
import assert from 'node:assert/strict';
import {metre} from '../../../../site/city2d-grid.js';
import {serviceFloor} from '../../../../site/city2d-rebuild-services.js';
import {contains,fromFloor,toFloor} from '../../../../site/city2d-rebuild-block.js';
import {deckRecords} from '../../../../site/city2d-rebuild-air-catalog.js';
import {airPin,airSite,helicopterSites,districtSite,nearestSites,roofAt} from '../../../../site/city2d-rebuild-air-sites.js';
import {expandRoof,hospitalType,airGap,walkStages,walkAt,duration,padRadiusM,rotorcraft} from '../../../../site/city2d-rebuild-air-geometry.js';
import {drawAirRoof} from '../../../../site/city2d-rebuild-air-roof.js';
import {revision,testMap} from './fixture.mjs';
import {padRecord,verifyPad} from './pad.mjs';

test('all districts have one usable public pad, isolated from medical berths',()=>{
  assert.deepEqual(airPin,revision);assert.equal(metre,24);
  assert.equal(helicopterSites.length,296);
  assert.equal(helicopterSites.filter(s=>s.reserve).length,43);
  assert.deepEqual(new Set(helicopterSites.map(s=>s.facing)),new Set('NSEW'));
  for(const site of helicopterSites){
    assert.equal(site,airSite(site.id));assert.equal(site,districtSite(site.district));
    assert.equal(nearestSites(site.point,1)[0].site,site);
    assert.equal(!!site.reserve,site.type===hospitalType);
    assert.ok(Object.isFrozen(site)&&Object.isFrozen(site.ramp[0]));
    assert.ok(contains(site.rect,...site.center,9*metre));
    assert.ok(airGap(site.center,site.holding)>padRadiusM+8/metre);
    assert.ok(padRadiusM>rotorcraft.rotorM&&padRadiusM>rotorcraft.tailM);
    assert.ok(Math.abs(airGap(site.doorPoint,site.center)-rotorcraft.doorM)<1e-8);
    if(site.reserve){
      assert.ok(contains(site.rect,...site.reserve,9*metre));
      for(const p of [...site.ramp,...site.boarding])assert.ok(airGap(site.reserve,p)>9+8/metre);
    }
    assert.deepEqual(fromFloor(site,site.publicHall.at(-1)),site.ramp[0]);
  }
  assert.equal(airSite(helicopterSites[0].door),null);
  assert.deepEqual(nearestSites([0,NaN]),[]);
  assert.deepEqual(nearestSites([0,1],-1),[]);
  const row=[...deckRecords[0]];row[9]=16*metre;
  assert.throws(()=>expandRoof(row),/insufficient roof/);
  assert.throws(()=>expandRoof(deckRecords[0].slice(1)));
});

test('1.4 m/s pedestrian and 2 m/s lift follow the surveyed route both ways with no jumps',()=>{
  for(const site of helicopterSites){
    const up=walkStages(site),down=walkStages(site,true),total=duration(up);
    assert.ok(total>0&&total===duration(down));
    assert.deepEqual(walkAt(up,0).point,site.point);
    assert.deepEqual(walkAt(down,total+4000).point,site.point);
    assert.equal(walkAt(down,0).elevationM,site.topM);
    assert.equal(walkAt(down,total).elevationM,site.groundM);
    assert.deepEqual(walkAt(up,total).point,site.holding);
    let prev=walkAt(up,0);
    for(let t=100;t<=total;t+=100){
      const p=walkAt(up,t),q=walkAt(down,total-t);
      assert.ok(airGap(p.point,prev.point)<=.14000001);
      assert.ok(Math.abs(p.elevationM-prev.elevationM)<=.20000001);
      assert.ok(airGap(p.point,q.point)<1e-8&&Math.abs(p.elevationM-q.elevationM)<1e-8);
      prev=p;
    }
    const [lobby,lift,roof]=up;
    assert.deepEqual(lift.points,[site.cabin,site.cabin]);
    assert.deepEqual(lobby.points.at(-1),site.cabin);
    assert.deepEqual(roof.points[0],site.cabin);
    assert.ok(Math.abs(airGap(site.cabin,site.ramp[0])-39/metre)<1e-7);
    assert.equal(walkAt(up,lobby.durationMs+2000).elevationM,site.groundM);
    assert.equal(walkAt(up,lobby.durationMs+lift.durationMs-2000).elevationM,site.topM);
    assert.throws(()=>walkAt(up,-1));assert.throws(()=>walkAt(up,NaN));
  }
});

// Track the canvas transform independently and compare the actual painted
// landing rings against the centres used for navigation on all four axes.
function trace(site,lot){
  const [x,y]=site.rect;
  let t=[1,0,0,1,x,y],rings=[],stack=[],text=[];
  function pos(x,y){const [a,b,c,d,u,v]=t;return [u+a*x+c*y,v+b*x+d*y]}
  const c={
    save(){stack.push(t)},restore(){t=stack.pop()},
    transform(a,b,c,d,e,f){const [s,z,h,k]=t;t=[a*s+b*h,a*z+b*k,c*s+d*h,c*z+d*k,...pos(e,f)]},
    rotate(a){this.transform(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0)},
    translate(x,y){this.transform(1,0,0,1,x,y)},scale(x,y){this.transform(x,0,0,y,0,0)},
    arc(x,y,r){if(r===9*24)rings.push(pos(x,y))},
    fillText(s){text.push(s)},setLineDash(){},beginPath(){},fill(){},moveTo(){},lineTo(){},stroke(){},fillRect(){}
  };
  assert.equal(drawAirRoof(c,lot,revision),true);
  assert.deepEqual(rings,site.reserve?[site.center,site.reserve]:[site.center]);
  assert.equal(text.includes('救援专用'),!!site.reserve);
  assert.deepEqual(t,[1,0,0,1,x,y]);assert.equal(stack.length,0);
  assert.equal(drawAirRoof(null,{...lot,id:'home'},revision),false);
  assert.equal(drawAirRoof(null,lot,{...revision,revision:'old'}),false);
}

test('reopen the 296 pinned districts, verify placement, all lift floors and unchanged public doors',async()=>{
  const view=await testMap();
  for(const site of helicopterSites){
    const lot=await view.locate(site.door);
    const cabin=toFloor(lot,site.cabin);
    for(let i=1;i<=lot.spec.levels;i++){
      const [x,y,w,h]=serviceFloor(lot.spec,i).fixtures.find(o=>o.kind==='lift').rect;
      assert.deepEqual(cabin,[x+w/2,y+h/2]);
    }
    assert.equal(roofAt(lot,view.pin),site);
    assert.equal(await verifyPad(view,view.pin,site),true,site.id);
    assert.equal(roofAt({...lot,source:'old'}),null);
    assert.equal(roofAt({...lot,point:[0,0]}),null);
    assert.equal(roofAt({...lot,rect:[0,0,500,500]}),null);
    trace(site,lot);
  }
  const site=helicopterSites[0],lot=await view.locate(site.door);
  assert.throws(()=>padRecord({...lot,source:'home'},site.districtName,site.groundM));
  assert.equal(await verifyPad(view,view.pin,{...site,center:[1,2]}),false);
  await assert.rejects(verifyPad(view,{...revision,revision:'stale'},site));
});
