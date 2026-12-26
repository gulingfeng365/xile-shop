import assert from 'node:assert/strict';
import test from 'node:test';
import {world63LifePolicy} from './world63-life-policy.mjs';
import {stageWorld63LakeExposure} from './world63-lake-exposure-candidate.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {layouts} from '../../site/city2d-jobs.js';
import {blocker,lakeFooting,lakeReturnPoint} from '../../site/city2d-geometry.js';

const minute=60_000,base=1700000000000,revision=17;
const world=expand(region(simulate(12)),12,()=>{});
const x=(coreI+1)*width,y=streetTop(coreJ+1);
const middle=[x+420,y+343],west=[x+316,y+343],east=[x+523,y+343],shallows=[x+420,y+430];
const lake=world.at(...middle);
const clockAt=worldMs=>({worldMs,rate:50,paused:false,revision});
const slate=(c,t)=>({state:{...c.state,now:t},version:(c.version??(c.expectedVersion+1))+1});
const span=(from,to,start=middle,end=start)=>({from,to,start,end,motion:
 start[0]===end[0]&&start[1]===end[1]?'held':'linear'});
const player={cid:'current-virtual-cid',generation:3,health:79,fitness:40,vitals:{
 natural:0,protection:{key:'equipped-coat-fixture',max:12,durability:12}
}};
function worldAt(at){
 return {state:{now:at,people:{'water-actor':structuredClone(player)},firms:{}},version:3};
}
function trace(s,spans,{actor='water-actor',sequence=1,exposureId='server-lake-test-001'}={}){
 return {exposureId,worldVersion:s.version,clockRevision:revision,kind:'continuous-foot-immersion',
  room:'street',actor,cid:s.state.people[actor].cid,generation:s.state.people[actor].generation,
  from:spans[0]?.from,at:s.state.now,sequence,segments:spans};
}
function candidate(s,record,{officialWorld=world,clock=clockAt(s.state.now)}={}){
 return stageWorld63LakeExposure(s,{exposureId:record.exposureId,policy:world63LifePolicy,clock},{
  officialWorld,lookup:async ref=>{
   assert.deepEqual(ref,{exposureId:record.exposureId,worldVersion:s.version,clockRevision:revision});
   assert.ok(Object.isFrozen(ref));
   return record;
  }
 });
}

test('continuous verified movement and waiting in the official lake are the only counted deep exposure',async()=>{
 const snapshot=worldAt(base+5*minute),p=snapshot.state.people['water-actor'];
 const record=trace(snapshot,[span(base,base+minute,west,east),span(base+minute,base+5*minute,east)]);
 const outcome=await candidate(snapshot,record);
 assert.equal(lake.lake,true);
 assert.equal(outcome.applied,true);
 const next=outcome.state.people['water-actor'];
 assert.equal(next.health,67);
 assert.equal(next.vitals.protection.durability,12);
 assert.equal(next.cid,p.cid);
 assert.equal(snapshot.state.people['water-actor'].health,79);
 assert.equal(snapshot.state.now,outcome.state.now);
 assert.equal(outcome.receipt.delta,0);
 assert.strictEqual(outcome.state.firms,snapshot.state.firms);
 assert.equal(next.sceneHazard.water.at,record.at);
});

test('an official assist exit or real ponds, ground and a fixed fixture never masquerade as continuous deep water',async()=>{
 const snapshot=worldAt(base+5*minute),at=snapshot.state.now;
 const shore=lakeReturnPoint(lake,...middle,(a,b,final)=>world.at(a,b)===lake&&
  !blocker('street',a,b,world,true,!final));
 assert.ok(shore);
 const dry=[shore.x,shore.y];
 assert.equal(lakeFooting(lake,...dry),null);
 const [i,j]=layouts[2][5],tile=world.at(i*width+420,streetTop(j)+343);
 assert.ok(tile?.water&&!tile.lake,'an actual decorative neighborhood pond has water but is not swimmable');
 const pond=[tile.x+tile.water[0],tile.y+tile.water[1]];
 for(const segments of [[span(base,at,middle,dry)],[span(base,at,dry)],[span(base,at,pond)],[span(base,at,shallows)]]){
  const result=await candidate(snapshot,{...trace(snapshot,segments),depth:'deep'});
  assert.equal(result.reason,'not-continuously-in-real-deep-water');
 }
 // Hold the official footprint and insert a test fixture between the true
 // endpoints. Both endpoints remain deep, but the entire chord is not clear.
 const obstructed={...lake,boxes:lake.boxes.concat([[418,341,4,4]])};
 const changed={...world,at:(a,b)=>world.at(a,b)===lake?obstructed:world.at(a,b)};
 assert.equal(lakeFooting(lake,...west).kind,'deep');
 assert.equal(lakeFooting(lake,...east).kind,'deep');
 assert.equal(blocker('street',...west,changed,true,true),undefined);
 assert.equal(blocker('street',...east,changed,true,true),undefined);
 const proposal=await candidate(snapshot,trace(snapshot,[span(base,at,west,east)]),{officialWorld:changed});
 assert.equal(proposal.reason,'not-continuously-in-real-deep-water');
 assert.equal(snapshot.state.people['water-actor'].health,79);
});

test('ending deep after an excursion does not erase the gap or carry earlier immersion across it',async()=>{
 const initial=worldAt(base+4*minute);
 const first=await candidate(initial,trace(initial,[span(base,initial.state.now)]));
 assert.equal(first.applied,true);
 assert.equal(first.state.people['water-actor'].sceneHazard.water.exposure,4*minute);
 const excursion=slate(first,base+5*minute);
 const exit=base+4.5*minute;
 const second=await candidate(excursion,trace(excursion,[
  span(base+4*minute,exit,middle,shallows),span(exit,excursion.state.now,shallows,middle)
 ],{sequence:2,exposureId:'server-lake-excursion'}));
 assert.equal(second.reason,'not-continuously-in-real-deep-water','the same deep endpoints are insufficient');
 const after=slate(excursion,base+7*minute);
 const resumed=await candidate(after,trace(after,[span(base+5*minute,after.state.now)],
  {sequence:3,exposureId:'server-lake-resumed'}));
 assert.equal(resumed.applied,true);
 assert.equal(resumed.state.people['water-actor'].sceneHazard.water.exposure,2*minute);
 assert.equal(resumed.state.people['water-actor'].health,79);
});

test('no internal source or broken trajectory makes no candidate even when both ends look valid',async()=>{
 const snapshot=worldAt(base+5*minute),at=snapshot.state.now,segments=[span(base,at)],record=trace(snapshot,segments);
 assert.equal((await stageWorld63LakeExposure(snapshot,{exposureId:record.exposureId,clock:clockAt(at),
  policy:world63LifePolicy})).reason,'no-trusted-path');
 for(const proof of [
  {...record,segments:undefined},{...record,segments:[]},
  {...record,segments:[span(base,base+minute,west),span(base+minute+1,at,west)]},
  {...record,segments:[span(base,base+minute,west),span(base+minute,at,east)]},
  {...record,segments:[{...span(base,at,west,east),motion:'held'}]},
  {...record,segments:[{...span(base,at,west,east),motion:'unattested-curve'}]},
  {...record,segments:[span(base,at-1)]},{...record,from:at-7*minute,segments:[span(at-7*minute,at)]},
  {...record,room:'park:1'},{...record,cid:'prior-life'},{...record,generation:2},
  {...record,worldVersion:snapshot.version-1},{...record,clockRevision:revision-1}
 ])assert.equal((await candidate(snapshot,proof)).applied,false);
 assert.equal((await candidate(snapshot,record,{clock:{...clockAt(at),paused:true,rate:0}})).applied,false);
 assert.equal(snapshot.state.people['water-actor'].health,79);
});

test('a dual-phase interval is validated on the water timeline with the matching revision',async()=>{
 const at=base+5*minute,snapshot=worldAt(at);
 const clock={...clockAt(at),protocol:'world63-dual-phase-v1',motionMs:70000,rate:1.5};
 const record=trace(snapshot,[span(base,base+minute,west,east),span(base+minute,at,east)]);
 const result=await candidate(snapshot,record,{clock});
 assert.equal(result.applied,true);
 assert.equal(result.expectedVersion,snapshot.version);
 assert.equal(result.state.people['water-actor'].health,67);
 assert.equal(snapshot.state.people['water-actor'].health,79);
 assert.equal(result.receipt.delta,0);
 const stale=await candidate(snapshot,{...record,clockRevision:revision-1},{clock});
 assert.equal(stale.applied,false);
 for(const change of [{motionMs:-1},{protocol:null},{worldMs:at-1},{paused:true},{rate:0}]){
  assert.equal((await candidate(snapshot,record,{clock:{...clock,...change}})).applied,false);
 }
 const broken=trace(snapshot,[span(base,base+minute,west,east),span(base+minute+1,at,east)]);
 assert.equal((await candidate(snapshot,broken,{clock})).applied,false);
});
