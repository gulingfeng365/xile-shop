import assert from 'node:assert/strict';
import {test} from 'node:test';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {railY,stations,railClock} from '../../site/city2d-corridors.js';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {tramPilotPlatforms,tramPassengerPilot,tramPassengerHandoff} from './world63-tram-passenger.mjs';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const geometry=tramPilotPlatforms(world);
const clock={protocol:dualPhaseV1,revision:4,rate:1.5,paused:false,worldMs:1500000000,motionMs:1000};
const account={world:'formal-world-test',cid:'some-registered-role',generation:4};
const run={...tramPassengerPilot,world:account.world,runId:'run-fixture-known-by-authority',vehicleId:'real-tram-fixture'};
const sample=(p,seq,motionMs)=>({world:run.world,runId:run.runId,vehicleId:run.vehicleId,line:run.line,
 direction:run.direction,clockRevision:clock.revision,seq,motionMs,...p.centre,speed:0,stop:p.name,doors:'north-open',platformClear:true});
const route=()=>{
 const p=geometry.origin;
 return {world,clock,run,account,previous:sample(p,8,840),frame:sample(p,9,970),
  presence:{...account,...p.pad,motionMs:960,clockRevision:4,mode:'street',level:'surface',approachClear:true}};
};
test('surveyed northern low-floor pads and real apertures are distinct from mapped street signs',()=>{
 assert.ok(geometry);
 for(const p of Object.values(geometry)){
  const s=stations.find(s=>s.name===p.name),tile=world.at(s.i*width,originY(s.j));
  assert.deepEqual(p.centre,{x:tile.x+631,y:tile.y+railY(-1)});
  assert.deepEqual(p.door,{x:tile.x+632,y:tile.y+287});
  assert.deepEqual(p.pad,{x:tile.x+632,y:tile.y+274});
  assert.notDeepEqual([p.entrance.x,p.entrance.y],[p.pad.x,p.pad.y]);
 }
 assert.equal(geometry.origin.centre.x-geometry.destination.centre.x,2520);
});
test('only two consecutive trusted still/open frames of the same run prove a westbound boarding opportunity',()=>{
 const args=route();
 const fareFreeEligibility=tramPassengerHandoff(args);
 assert.equal(fareFreeEligibility.kind,'at-open-door');
 assert.equal(fareFreeEligibility.vehicleId,run.vehicleId);
 assert.equal(Object.hasOwn(fareFreeEligibility,'receipt'),false);
 assert.equal(Object.hasOwn(fareFreeEligibility,'fare'),false);
 assert.equal(tramPassengerHandoff({...args,presence:{...args.presence,...geometry.origin.entrance}}).kind,'wait');
 assert.equal(tramPassengerHandoff({...args,presence:{...args.presence,y:args.presence.y+172}}).kind,'wait');
 assert.equal(tramPassengerHandoff({...args,presence:{...args.presence,mode:'driver'}}).kind,'wait');
 const variants=[{doors:'closed'},{doors:'south-open'},{speed:.1},{platformClear:false},{stop:'杏林广场'}];
 for(const change of variants)assert.equal(tramPassengerHandoff({...args,frame:{...args.frame,...change}}).kind,'wait');
 for(const change of [{vehicleId:'some-other-entity'},{runId:'other-run'},{seq:15},{clockRevision:5},{motionMs:1004}])
  assert.equal(tramPassengerHandoff({...args,frame:{...args.frame,...change}}).kind,'unverified');
 assert.equal(railClock(clock.motionMs,-1).waiting,false,'eligibility consumes trusted frames, not the old 16 s loop');
 assert.equal(tramPassengerHandoff({...args,previous:null}).kind,'unverified');
 assert.equal(tramPassengerHandoff({...args,clock:{...clock,paused:true,rate:0}}).kind,'unverified');
 assert.equal(tramPassengerHandoff({...args,clock:{worldMs:100000,rate:50,paused:false}}).kind,'unverified');
});
test('a pre-existing verified receipt follows that exact vehicle and never guesses an arrival from time',()=>{
 const args=route(),receipt={...account,runId:run.runId,vehicleId:run.vehicleId,from:run.from,to:run.to,
  clockRevision:4,boardedMotionMs:940,state:'aboard'};
 assert.equal(tramPassengerHandoff({...args,receipt}).kind,'follow');
 const p=geometry.destination;
 assert.equal(tramPassengerHandoff({...args,receipt,previous:sample(p,8,8840),frame:sample(p,9,970)}).kind,'unverified','no instant arrival from recently boarded');
 args.clock={...clock,motionMs:9000};
 const previous={...sample(p,8,8840),x:p.centre.x+12,stop:null,doors:'closed',speed:.2};
 const frame=sample(p,9,8970);
 assert.equal(tramPassengerHandoff({...args,receipt,previous,frame}).kind,'follow');
 const at=tramPassengerHandoff({...args,receipt,previous:sample(p,8,8840),frame});
 assert.equal(at.kind,'alight-at-door');
 assert.deepEqual(at.platform.pad,p.pad);
 assert.equal(tramPassengerHandoff({...args,receipt,frame,previous:sample(geometry.origin,8,8840)}).kind,'unverified','no 2520-unit pose jump');
 for(const change of [{generation:3},{vehicleId:'other'},{cid:'other'},{runId:'prior-run'},{state:'void'},{from:run.to}]){
  assert.equal(tramPassengerHandoff({...args,receipt:{...receipt,...change},previous:sample(p,8,8840),frame}).kind,'unverified');
 }
});
