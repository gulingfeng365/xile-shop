import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {fleet} from '../site/city2d-fleet.js';
import {chooseRegisteredDepotBay,freightPickupCounter} from '../site/city2d-depot-bays.js';
import {activeDepotTitle,currentDepotProjection,parkingActorCid,registeredParkedLocations} from '../site/city2d-depot-title.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function part(a,b){return source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)))}
const check=part('function registeredTitle(', 'function localRegisteredPlate(');
const project=part('function projectRegisteredParking(', 'function markRegisteredPickup(');
const stamp=1802479753000,end=stamp+1500,scope='1'.repeat(64);
const model=fleet.findIndex(x=>x[4]==='compact');
const plate='杏·12345';
const world=region(simulate(0));expand(world,0,()=>{});
function snapshot(cid,worldMs) {
 return {now:stamp,me:{cid,generation:2,caravan:{city:0,model,plate,purchased:stamp-50,rentedUntil:end}},
  trafficClock:{worldMs,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',motionMs:600,revision:1}}
}
test('official role update and timer expiry preserve the actual depot pickup only for eligible titles',()=>{
 const old=snapshot('paid-role-first',end-1),fresh=snapshot('paid-role-now',end-1),
  legacy=snapshot(undefined,end-1),closing=snapshot('paid-role-now',end);
 const original=activeDepotTitle(old,()=>true),counter=freightPickupCounter(world,'district-0-8');
 const survey=chooseRegisteredDepotBay(world,original);
 assert.ok(counter&&survey.ok&&survey.pickup.door);
 assert.equal(survey.pickup.source,'freight-apron');
 const curb={x:survey.pickup.x+17,y:survey.pickup.y+18,heading:0};
 const cache=registeredParkedLocations();
 const c={world63OwnerPlay:true,world,registeredParked:{...original,cid:old.me.cid,scope,spot:curb},
  drivingRegistered:null,parkedLocations:cache,snapshot:old,
  activeDepotTitle,currentDepotProjection,parkingActorCid,chooseRegisteredDepotBay,
  society:{visualReturnScope:()=>scope,sessionRejected:()=>false,canDrive:()=>true,tradeSnapshot:()=>c.snapshot}};
 const projected=()=>runInNewContext(check+project+'\nprojectRegisteredParking(registeredTitle());',c);
 cache.put(scope,original.key,curb,old.me.cid);
 assert.deepEqual(projected().spot,curb,'current CID keeps its local stop in the same page');
 for(const [current,cid] of [[fresh,'paid-role-now'],[legacy,null]]){
  c.snapshot=current;
  const ready=projected();
  assert.equal(ready.cid,cid);
  assert.equal(ready.key,original.key);
  assert.deepEqual(ready.spot,survey.pickup,'no CID or a newly bound CID retains only the verified pickup');
  assert.equal(cache.get(scope,original.key,cid),null);
 }
 c.snapshot=closing;
 assert.equal(projected(),null,'expired title is never replaced using a depot fallback');
 assert.equal(runInNewContext(check+'\nvisibleRegisteredParking();',c),null,'no residual pose may be rendered');
});
