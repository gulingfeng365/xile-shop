import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {byDoor,districtSites,developmentEntrance} from '../../site/city2d-development.js';
import {workplaceDoorApproach,workplaceFrontage} from './world63-workplace-door.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
function scene(sites=[],kind=1) {
  const map = expand(region(simulate(0)),0,()=>{});
  map.syncSites(Object.fromEntries(sites.map(({id})=>[id,{phase:'open',kind}])));
  return map;
}
const length = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const tileOf = (map,q) => map.at(q.i*width,originY(q.j));
function checkRun(map,q,point,approach) {
  const lengthUnits = length(point,approach);
  assert.ok(lengthUnits >= 18 && lengthUnits <= 24);
  for (let n=0;n<=lengthUnits;n++) {
    const p = point.map((a,i)=>a+(approach[i]-a)*n/lengthUnits), tile=map.at(...p);
    assert.equal(tile.key,q.key);
    assert.ok(!blocker('street',...p,map,true));
    assert.notEqual(pedestrianRoadPlace(tile,...p),'road');
  }
}

test('63 cities, 252 vacant/derelict boards, 0 open shops, narrow western frontages are flagged',()=>{
  assert.equal(districtSites.length,252);
  const map = scene();
  let near = 0, corners = 0;
  for (const q of districtSites) {
    const f = workplaceFrontage(map,q.id);
    const original = developmentEntrance(q.id);
    assert.equal(f.phase,q.phase);
    assert.equal(f.city,q.city);
    assert.deepEqual(f.board,[original.x,original.y]);
    assert.deepEqual(tileOf(map,q).stops[q.id].slice(0,2),f.board);
    assert.equal(f.publicInterior,false);
    assert.equal(f.capacity,0);
    assert.equal(workplaceDoorApproach(map,q.id),null);
    const {position,approach} = f.entrance;
    checkRun(map,q,position,approach);
    assert.ok(length(position,f.board)<86);
    assert.equal(f.currentInteraction,length(position,f.board)<29);
    if (f.currentInteraction) near++;
    else {assert.equal(f.boardFacing,'W');corners++;}
  }
  assert.deepEqual([near,corners],[171,81]);
});

test('single and paired developments respect moved entrances, customer radius and nearest-door selection',()=>{
  for (const [slot,total] of [[2,126],[3,45],[null,252]]) {
    const sites=districtSites.filter(q=>slot==null || q.slot===slot);
    const map=scene(sites);
    let found=0;
    for (const q of sites) {
      const r=workplaceDoorApproach(map,q.id),tile=tileOf(map,q);
      assert.equal(workplaceFrontage(map,q.id),null);
      if (!r) {
        assert.equal(slot,3);
        assert.equal(tile.lots.find(l=>l.plotId===q.id).facing,'W');
        continue;
      }
      found++;
      assert.equal(r.id,q.id);
      assert.equal(r.city,q.city);
      assert.deepEqual(r.door,tile.stops[q.id].slice(0,2));
      assert.equal(r.distance,slot==null ? 0 : 18);
      const closest=Object.keys(tile.stops).sort((a,b)=>length(tile.stops[a],r.point)-length(tile.stops[b],r.point))[0];
      assert.equal(closest,r.id);
      checkRun(map,q,r.point,r.approach);
    }
    assert.equal(found,total);
  }
});

test('customer entrance is derived afresh after reload, closed and altered parcels fail safely',()=>{
  const id='road-1046367802', q=byDoor.get(id);
  const map=scene([q]);
  const first=workplaceDoorApproach(map,id);
  assert.ok(first && first.distance<29);
  assert.deepEqual(workplaceDoorApproach(scene([q]),id),first);
  assert.notDeepEqual(workplaceDoorApproach(scene(districtSites),id).point,first.point);
  assert.equal(workplaceDoorApproach(scene([q],0),id),null);
  assert.ok(workplaceDoorApproach(scene([q],3),id));
  // A clinic on this plot faces the main road. No legal landing in
  // interaction range. Do not turn a failed check into a visit.
  const clinic=scene([q],2), t=tileOf(clinic,q);
  const [x,y]=t.stops[id];
  assert.equal(workplaceDoorApproach(clinic,id),null);
  for(let i=-28;i<=28;i++) for(let j=-28;j<=28;j++) if (Math.hypot(i,j)<29)
    assert.ok(blocker('street',x+i,y+j,clinic,true) || pedestrianRoadPlace(t,x+i,y+j)==='road');
  assert.ok(workplaceDoorApproach(scene(districtSites,2),id));
  const tile=tileOf(map,q);
  const mock = t => ({...map,at:()=>t});
  const withStop=changes=>mock({...tile,stops:{...tile.stops,...changes}});
  assert.equal(workplaceDoorApproach(withStop({nearer:first.point}),id),null);
  assert.equal(workplaceDoorApproach(withStop({[id]:[first.door[0]+1,...tile.stops[id].slice(1)]}),id),null);
  const patchLot=patch=>mock({...tile,lots:tile.lots.map(l=>l.plotId===id?{...l,...patch}:l)});
  for (const patch of [{facing:'S'},{city:0},{closed:true},{site:'building'},{name:'其他'},{rebuilt:true}])
    assert.equal(workplaceDoorApproach(patchLot(patch),id),null);
  assert.equal(workplaceDoorApproach(map,'road-0'),null);
  assert.equal(workplaceDoorApproach(null,id),null);
});
