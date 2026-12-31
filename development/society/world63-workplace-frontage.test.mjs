import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {simulate,region,width,originY} from '../../site/city2d-region.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {districtSites,builds,byDoor} from '../../site/city2d-development.js';
import {workplaceDoorApproach,workplaceFrontage} from './world63-workplace-door.mjs';
import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';
import {repairWorkplaceFrontage} from './world63-workplace-frontage.mjs';
import {candidateMap,patchFrontage,originalMap,unpatchFrontage} from '../../tools/xl32-g09-frontage.mjs';
import {sha} from '../../tools/xl32-g09-host.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const {expand}=await candidateMap(),{expand:original}=await originalMap();
const world=(records={},fn=expand)=>{
  const m=fn(region(simulate(0)),0,()=>{});
  m.syncSites(records);
  return m;
};
const build=(slot,kind)=>Object.fromEntries(districtSites.filter(s=>s.slot===slot)
  .map(q=>[q.id,{phase:'open',kind}]));
const tileFor=(m,q)=>m.at(q.i*width,originY(q.j));
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function checkEntry(m,q){
  const door=workplaceDoorApproach(m,q.id);
  assert.ok(door,q.id);
  const {point,approach}=door,n=distance(point,approach);
  assert.ok(n>=18&&n<=24&&distance(point,door.door)<29);
  for(let i=0;i<=n;i++){
    const p=point.map((v,k)=>v+(approach[k]-v)*i/n);
    const t=m.at(...p);
    assert.equal(t.key,q.key);
    assert.notEqual(pedestrianRoadPlace(t,...p),'road');
    assert.ok(!blocker('street',...p,m,true));
  }
  return door;
}

test('correct only single developments that leave no pedestrian foot in interaction range',()=>{
  const repaired={1:0,2:0,3:0};
  for(const slot of [2,3])for(const kind of [1,2,3]){
    const records=build(slot,kind),prior=world(records,original),m=world(records);
    for(const q of districtSites.filter(s=>s.slot===slot)){
      const a=tileFor(prior,q),b=tileFor(m,q),id=q.id;
      const door=checkEntry(m,q);
      assert.deepEqual(b.boxes,a.boxes);
      assert.deepEqual(b.streetLights,a.streetLights);
      assert.deepEqual(b.plotIds,a.plotIds);
      assert.equal(repairWorkplaceFrontage(b,records,m),0);
      if(workplaceDoorApproach(prior,id)){
        assert.deepEqual(b.stops,a.stops);
        assert.deepEqual(b.lots,a.lots);
        continue;
      }
      const [x,y]=a.stops[id];
      for(let i=-28;i<=28;i++)for(let j=-28;j<=28;j++)if(i*i+j*j<29*29)
        assert.ok(pedestrianRoadPlace(a,x+i,y+j)==='road'||blocker('street',x+i,y+j,prior,true));
      assert.equal(door.facing,'S');
      assert.equal(door.distance,0);
      const l=b.lots.find(v=>v.plotId===id);
      assert.deepEqual(b.lots,a.lots.map(v=>v.plotId===id?{...v,facing:'S'}:v));
      assert.deepEqual(b.stops,{...a.stops,[id]:[b.x+l.u,b.y+l.v+30,...a.stops[id].slice(2)]});
      assert.deepEqual(door.door,b.stops[id].slice(0,2));
      assert.equal(m.venues.get(id),l);
      repaired[kind]++;
    }
  }
  assert.deepEqual(repaired,{1:81,2:218,3:0});
});

test('paired openings, residential neighbours and all original boards keep their ownership and marker',()=>{
  const base=world(),prior=world({},original);
  for(const q of districtSites)assert.deepEqual(workplaceFrontage(base,q.id),workplaceFrontage(prior,q.id));
  let checks=0;
  for(let a=0;a<=3;a++)for(let b=0;b<=3;b++){
    const records={...build(2,a),...build(3,b)},m=world(records),old=world(records,original);
    for(const q of districtSites){
      const t=tileFor(m,q),source=tileFor(old,q);
      if(q.slot===2){
        assert.deepEqual(t.lots,source.lots);
        assert.deepEqual(t.stops,source.stops);
      }
      if(!records[q.id].kind){assert.equal(workplaceDoorApproach(m,q.id),null);continue}
      checkEntry(m,q);
      checks++;
    }
  }
  assert.equal(checks,3024);
});

test('same-phase snapshot refresh, paired rebuild and exit through the actual furniture layout',()=>{
  const id='road-969792531',q=byDoor.get(id),adjacent=districtSites.find(s=>s.key===q.key&&s.id!==id);
  const m=world();
  for(const kind of [1,2,3,0,2]){
    const records={[id]:{phase:'open',kind}};
    m.syncSites(records);
    const old=tileFor(m,q),lot=m.venues.get(id);
    assert.equal(lot.name,builds[kind].name);
    assert.deepEqual(old.stops, tileFor(world(records),q).stops);
    if(!kind){assert.equal(workplaceSpace(m,id),null);continue}
    const v=workplaceSpace(m,id);
    assert.equal(v.name,lot.name);
    const feet=v.stations.find(p=>p.roles.length>0);
    assert.ok(feet);
    const route=(position,target)=>workplaceRoute(m,{plotId:id,floor:1,from:{position,room:v.room},target,others:[]});
    const visit=route(v.landing,feet.id),exit=route(feet.position,'exit');
    assert.ok(visit?.distance>0&&exit?.distance>0);
    assert.deepEqual(visit.pts.at(-1),feet.position);
    assert.deepEqual(exit.pts.at(-1),v.landing);
    assert.ok(!v.formalPresence);
  }
  const before=workplaceDoorApproach(m,id);
  m.syncSites({[id]:{phase:'open',kind:2},[adjacent.id]:{phase:'open',kind:1}});
  assert.notDeepEqual(checkEntry(m,q).point,before.point);
  m.syncSites({});
  assert.equal(workplaceSpace(m,id),null);
  assert.deepEqual(workplaceFrontage(m,id),workplaceFrontage(world(),id));
});

test('unsafe setbacks, neighbouring markers, stale lots and unexpected clients do not receive an entrance',()=>{
  const q=byDoor.get('road-969792531'),id=q.id;
  const records={[id]:{phase:'open',kind:2}},m=world(records,original),t=tileFor(m,q);
  const orig=t.lots.find(v=>v.plotId===id),p=[t.x+orig.u,t.y+orig.v+30];
  for(const changes of [{water:[1,1,1,1]},{boxes:[...t.boxes,[orig.u-15,orig.v+16,30,30]]},
    {stops:{...t.stops,conflict:p}},{lots:[...t.lots,orig]},
    {streetLights:[{base:[orig.u,orig.v+30,6,8]}]}]){
    assert.equal(repairWorkplaceFrontage({...t,...changes},records,m),0);
  }
  for(const patch of [{closed:true},{rebuilt:true},{city:6},{site:'clearing'},{levels:5},{terminal:true}]){
    const lots=t.lots.map(l=>l===orig?{...l,...patch}:l);
    assert.equal(repairWorkplaceFrontage({...t,lots},records,m),0);
  }
  assert.equal(repairWorkplaceFrontage(t,{[id]:{phase:'open',kind:0}},m),0);
  const source=unpatchFrontage(readFileSync(new URL('../../site/city2d-roam.js',import.meta.url),'utf8'));
  assert.throws(()=>patchFrontage(source,'unverified'));
  const result=patchFrontage(source,sha(source));
  assert.throws(()=>patchFrontage(result,sha(result)));
});
