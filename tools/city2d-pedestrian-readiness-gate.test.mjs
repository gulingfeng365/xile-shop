import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

// Regression specification only. The test-only gate is not imported by the
// game, and the original implementation below keeps its known failure.
const main=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const visual=readFileSync(new URL('../site/city2d-visual-return.js',import.meta.url),'utf8');
const start=main.indexOf('function resumePedestrianIntent(');
const end=main.indexOf('let visualChanged=',start);
assert.ok(start>=0&&end>start,'exact R130 resume source not found');
const old=main.slice(start,end);
const scope='a'.repeat(64);
const own={scope,cid:'qa-native'};
const key='xile.world63.pedestrian-intent.v2';
const goal={name:'总统府',x:430,y:520};
const verified=(identity=own)=>({kind:'verified',identity});

const fixture=Function('key','own','goal',`
${visual.replaceAll('export function ','function ')}
${old}
let clock=1000, checkedPedestrianResume=false,taken=0,chosen=[],read={kind:'pending'};
let mapEntryPainted=true, path=[], waypoint=null, autoTrip=null, busWait=null;
let x=331,y=485, blocked=false, street=true, live=true, rejected=false;
const document={hidden:false}, firstStreetFoot={x,y};
const paused=()=>blocked,stableStreetView=()=>street,canPlanAtFeet=()=>true;
const canReach=()=>true,world={at:canReach},walkable=canReach;
const guideWalkingDestination=(name,x,y)=>chosen.push({name,x,y});
const society={
  pedestrianIntentIdentity:()=>read.kind==='verified'?read.identity:null,
  live:()=>live, sessionRejected:()=>rejected, tradeSnapshot:()=>({})
};
const data=new Map();
const backing=pedestrianIntentMemory({storage:()=>({
  getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)
}),now:()=>clock});
const pedestrianResume={...backing,take(identity){taken++;return backing.take(identity)}};
if(!pedestrianResume.save(own,goal))throw new Error('invalid fixture');

// Classifier inputs represent independently authenticated formal reads. A missing
// response is pending; an authenticated reply with no verified CID is denied.
// Only the test specification implements this order; never accept raw client
// identity, cache a ride, advance the world, or write to any authority.
function gated(manual=false){
 if(checkedPedestrianResume||!mapEntryPainted||document.hidden)return;
 if(manual||path.length||waypoint||autoTrip||busWait||!street||
    x!==firstStreetFoot.x||y!==firstStreetFoot.y){
  checkedPedestrianResume=true;pedestrianResume.clear();return;
 }
 if(rejected||read.kind==='denied'){checkedPedestrianResume=true;return}
 if(read.kind!=='verified'||paused()||!live)return;
 resumePedestrianIntent(false)
}
return {
 old:()=>resumePedestrianIntent(false),gated,
 peek:()=>({saved:data.has(key),taken,checked:checkedPedestrianResume,chosen:[...chosen]}),
 set:(patch)=>{
  if('read' in patch)read=patch.read;
  if('blocked' in patch)blocked=patch.blocked;
  if('x' in patch)x=patch.x;
  if('live' in patch)live=patch.live;
  if('hidden' in patch)document.hidden=patch.hidden;
  if('rejected' in patch)rejected=patch.rejected;
  if('clock' in patch)clock=patch.clock;
 }
};`);
const boot=()=>fixture(key,own,goal);
const untouched={saved:true,taken:0,checked:false,chosen:[]};
const noRouteAfterTake={saved:false,taken:1,checked:true,chosen:[]};

test('exact R130 counterexample: waiting after first paint erroneously consumes',()=>{
 const f=boot();f.set({live:false});f.old();
 assert.deepEqual(f.peek(),noRouteAfterTake);
 f.set({read:verified(),live:true});f.old();
 assert.deepEqual(f.peek(),noRouteAfterTake);
});
test('temporary read gap never consumes, then one authoritative same-life read replans once',()=>{
 const f=boot();f.set({live:false});f.gated();f.gated();
 assert.deepEqual(f.peek(),untouched);
 f.set({read:verified(),live:true});f.gated();f.gated();
 assert.deepEqual(f.peek(),{...noRouteAfterTake,chosen:[goal]});
});
test('formal role exists but GET cannot verify its CID: deny without reading prior target',()=>{
 const f=boot();f.set({read:{kind:'denied',roleExists:true,reason:'no-verified-cid'}});f.gated();
 f.set({read:verified()});f.gated();
 assert.deepEqual(f.peek(),{...untouched,checked:true});
});
test('formal current account not yet enrolled: separate denial, never restore by scope',()=>{
 const f=boot();f.set({read:{kind:'denied',roleExists:false,reason:'new-player'}});f.gated();
 assert.deepEqual(f.peek(),{...untouched,checked:true});
});
test('same scope but different CID never picks the old destination',()=>{
 const f=boot();f.set({read:verified({...own,cid:'qa-replacement'})});f.gated();
 assert.deepEqual(f.peek(),noRouteAfterTake);
});
test('same CID but different scope (cross-epoch or changed generation) refuses',()=>{
 const f=boot();f.set({read:verified({...own,scope:'b'.repeat(64)})});f.gated();
 assert.deepEqual(f.peek(),noRouteAfterTake);
});
test('manual input while waiting invalidates the intent and does not yield later control',()=>{
 const f=boot();f.gated(true);
 assert.deepEqual(f.peek(),{saved:false,taken:0,checked:true,chosen:[]});
 f.set({read:verified()});f.gated();
 assert.deepEqual(f.peek(),{saved:false,taken:0,checked:true,chosen:[]});
});
test('temporary visible modal blocks consumption; closing it permits exactly one replan',()=>{
 const f=boot();f.set({read:verified(),blocked:true});f.gated();
 assert.deepEqual(f.peek(),untouched);
 f.set({blocked:false});f.gated();f.gated();
 assert.deepEqual(f.peek(),{...noRouteAfterTake,chosen:[goal]});
});
test('changed feet while waiting discards instead of resuming from a stale point',()=>{
 const f=boot();f.set({x:332});f.gated();f.set({read:verified()});f.gated();
 assert.deepEqual(f.peek(),{saved:false,taken:0,checked:true,chosen:[]});
});
test('session rejection never calls take, even if later responses contain matching CID',()=>{
 const f=boot();f.set({read:verified(),rejected:true});f.gated();
 f.set({read:verified(),rejected:false});f.gated();
 assert.deepEqual(f.peek(),{...untouched,checked:true});
});
test('waiting across expiry cannot revive the intent',()=>{
 const f=boot();f.set({clock:1001+15*60*1000});f.gated();
 assert.deepEqual(f.peek(),untouched);
 f.set({read:verified()});f.gated();
 assert.deepEqual(f.peek(),noRouteAfterTake);
});
