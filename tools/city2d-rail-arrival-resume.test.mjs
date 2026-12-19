import assert from 'node:assert/strict';
import test from 'node:test';
import {railwayArrivalMemory} from '../site/city2d-rail-resume.js';

const world='a'.repeat(64);
const identity={cid:'fixture-role',generation:5};
const ride={id:'fixture-actual-ride',line:'G102',from:'喜乐西站',to:'松泽湖站',
 departedAt:1000,arriveMotion:64000,...identity,worldScope:world};
const entry={id:ride.id,line:ride.line,from:ride.from,to:ride.to,departedAt:ride.departedAt,
 arrivedAt:97000,confirmedMotion:64000,...identity,worldScope:world};

function fixture(){
 let now=10_000;
 const memory=new Map();
 const storage=()=>({getItem:key=>memory.get(key)??null,
  setItem:(key,value)=>memory.set(key,value),removeItem:key=>memory.delete(key)});
 return {newTabContext:()=>railwayArrivalMemory({storage,now:()=>now}),advanceWall:n=>{now+=n}};
}

test('same-tab reload only recovers the current actual arrival once',()=>{
 const f=fixture();
 const first=f.newTabContext(),stillOnboard={...identity,railJourney:ride};
 assert.equal(first.remember(ride,stillOnboard,world),true);
 const reloaded=f.newTabContext();
 assert.equal(reloaded.receipt(stillOnboard,world,entry.confirmedMotion),null);
 const after={...identity,railHistory:[entry]};
 assert.equal(reloaded.receipt(after,world,entry.confirmedMotion-1),null);
 assert.equal(reloaded.receipt(after,world,entry.confirmedMotion)?.to,'松泽湖站');
 reloaded.clear(entry);
 assert.equal(f.newTabContext().receipt(after,world,entry.confirmedMotion),null);
});

test('an older or different-direction receipt cannot relocate the player',()=>{
 for(const history of [
  [{...entry,from:entry.to,to:entry.from}],
  [{...entry,id:'a-later-trip'},entry],
  [{...entry,departedAt:entry.departedAt+1}],
  [{...entry,confirmedMotion:ride.arriveMotion-1}],
  [entry].map(({worldScope,...rest})=>rest)
 ]){
  const f=fixture();
  f.newTabContext().remember(ride,identity,world);
  assert.equal(f.newTabContext().receipt({...identity,railHistory:history},world,entry.confirmedMotion),null);
 }
});

test('no recovered arrival across CID, life generation or world changes',()=>{
 const f=fixture();
 const attempts=[
  [{...identity,cid:'replacement-at-same-generation'},world],
  [{...identity,generation:identity.generation+1},world],
  [identity,'b'.repeat(64)]
 ];
 for(const [role,scope] of attempts){
  f.newTabContext().remember(ride,identity,world);
  assert.equal(f.newTabContext().receipt({...role,railHistory:[entry]},scope,entry.confirmedMotion),null);
  assert.equal(f.newTabContext().receipt({...identity,railHistory:[entry]},world,entry.confirmedMotion),null);
 }
});

test('both marker age and confirmed server motion age are bounded',()=>{
 let f=fixture();
 f.newTabContext().remember(ride,identity,world);
 f.advanceWall(180_001);
 const after={...identity,railHistory:[entry]};
 assert.equal(f.newTabContext().receipt(after,world,entry.confirmedMotion),null);
 f=fixture();
 f.newTabContext().remember(ride,identity,world);
 assert.equal(f.newTabContext().receipt(after,world,entry.confirmedMotion+180_001),null);
});

test('old unbound or partially bound rides never get a new recovery marker',()=>{
 const f=fixture();
 const before=f.newTabContext();
 const {cid,worldScope,...unbound}=ride;
 assert.equal(before.remember(unbound,identity,world),false);
 assert.equal(before.remember({...unbound,cid},identity,world),false);
 assert.equal(f.newTabContext().receipt({...identity,railHistory:[entry]},world,entry.confirmedMotion),null);
});
