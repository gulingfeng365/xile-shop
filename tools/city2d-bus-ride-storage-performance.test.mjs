import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Use the real standalone source and native EventTarget, no network.
// One deterministic document lifespan per case (including shared listener
// registration after the module body as on the production static import).
const source=readFileSync(new URL('../site/city2d-bus-ride-resume.js',import.meta.url),'utf8');
const scope='a'.repeat(64),other='b'.repeat(64),key='ct329/city-a/line-1';
function fixture(){
 const rows=new Map(),writes=[],removed=[],doc=new EventTarget(),win=new EventTarget(),clock={now:0},ctx={
  document:doc,addEventListener:win.addEventListener.bind(win),performance:{now:()=>clock.now},
  Date,Map,WeakMap,JSON,Number,Object,Error
 };
 doc.hidden=false;ctx.globalThis=ctx;
 const api=runInNewContext(source.replaceAll('export ','')+';({persistBoardedRide,readBoardedRide,restoreBoardedRide,clearBoardedRide})',ctx);
 let fail=false;
 const storage={getItem:k=>rows.get(k)??null,setItem(k,v){if(fail)throw Error('quota');rows.set(k,v);writes.push({at:clock.now,key:k,value:JSON.parse(v)})},removeItem:k=>{rows.delete(k);removed.push(k)}};
 let ride={scope,key,from:'甲',to:'乙',vehicleId:'v1',cycle:4,arrivalPhase:100000,boardedPhase:1000,lastPhase:4000,wallAt:1000,line:{mode:'公交',route:key},routeGroundProof:{pass:true,revision:'v2'},serviceRevision:'v2'};
 const trip={scope,destination:{x:100,y:200},legs:[{from:ride.from,to:ride.to,line:{mode:'公交',route:key}}],index:0};
 const save=(next=ride,nextTrip=trip,s=next.scope)=>api.persistBoardedRide(storage,s,next,nextTrip);
 const frame=(ms)=>{clock.now=ms;ride={...ride,lastPhase:4000+ms,wallAt:1000+ms};return ride};
 // These are the same synchronous calls made by current city2d.js listeners.
 doc.addEventListener('visibilitychange',()=>save());
 win.addEventListener('pagehide',()=>save());
 return {api,storage,writes,removed,doc,win,clock,trip,get ride(){return ride},set ride(x){ride=x},save,frame,setFail:v=>{fail=v}};
}
test('61 foreground frames retain the exact seat with bounded progress writes and synchronously flush final pagehide',()=>{
 const f=fixture();
 for(let i=0;i<=60;i++){
  const r=f.frame(Math.round(i*1000/60));assert.equal(f.save(),true);
  const s=f.api.readBoardedRide(f.storage,scope);
  assert.equal(s.vehicleId,r.vehicleId);assert.equal(s.cycle,r.cycle);
  assert.ok(r.wallAt-s.wallAt<=250);assert.ok(r.lastPhase-s.lastPhase<=250);
 }
 console.log('actual setItem calls in 61 frames:',f.writes.length);
 assert.equal(f.writes.length,5);
 const latest=f.frame(1013);assert.equal(f.save(),true);assert.equal(f.writes.length,5);
 f.win.dispatchEvent(new Event('pagehide'));
 assert.equal(f.writes.length,6);
 const stored=f.api.readBoardedRide(f.storage,scope);
 assert.equal(stored.lastPhase,latest.lastPhase);assert.equal(stored.wallAt,latest.wallAt);
 const restored=f.api.restoreBoardedRide(stored,scope);assert.equal(restored.key,key);assert.equal(restored.vehicleId,'v1');assert.equal(restored.lastPhase,latest.lastPhase);
});
test('visibility change, hidden-state write, restored page and exact final snapshot are synchronous',()=>{
 const f=fixture();f.frame(0);assert.ok(f.save());f.frame(10);assert.ok(f.save());assert.equal(f.writes.length,1);
 f.doc.hidden=true;f.doc.dispatchEvent(new Event('visibilitychange'));assert.equal(f.writes.length,2);
 f.frame(20);assert.ok(f.save());assert.equal(f.writes.length,3);
 f.doc.hidden=false;f.doc.dispatchEvent(new Event('visibilitychange'));assert.equal(f.writes.length,4);
 f.frame(30);f.win.dispatchEvent(new Event('pageshow'));assert.ok(f.save());assert.equal(f.writes.length,5);
 assert.equal(f.api.readBoardedRide(f.storage,scope).lastPhase,f.ride.lastPhase);
});
test('all stable seat, route proof, itinerary, generation and role changes remain immediate',()=>{
 const f=fixture();f.frame(0);assert.ok(f.save());
 f.frame(10);assert.ok(f.save());assert.equal(f.writes.length,1);
 for(const [field,value] of [['routeGroundProof',{pass:true,revision:'v3'}],['serviceRevision','v3'],['vehicleId','v2'],['cycle',5],['arrivalPhase',100100],['runAfterRide',true]]){
  f.ride={...f.ride,[field]:value};const n=f.writes.length;assert.ok(f.save());assert.equal(f.writes.length,n+1);assert.deepEqual(f.writes.at(-1).value[field],value)
 }
 const changedTrip={...f.trip,destination:{x:101,y:201}},n=f.writes.length;assert.ok(f.save(f.ride,changedTrip));assert.equal(f.writes.length,n+1);assert.equal(f.writes.at(-1).value.autoTrip.destination.x,101);
 assert.equal(f.save(f.ride,changedTrip,other),false);assert.equal(f.writes.length,n+1);
 const another={...f.ride,scope:other};assert.ok(f.save(another,{...f.trip,scope:other},other));assert.equal(f.writes.length,n+2);assert.equal(f.writes.at(-1).value.scope,other)
});
test('stale same-seat replay, invalid scope and clear cannot undermine a coalesced observed cursor',()=>{
 const f=fixture();f.frame(0);assert.ok(f.save());f.frame(100);assert.ok(f.save());assert.equal(f.writes.length,1);
 const rewind={...f.ride,lastPhase:f.ride.lastPhase-30,wallAt:f.ride.wallAt+1};assert.equal(f.save(rewind),false);assert.equal(f.writes.length,1);
 assert.equal(f.save({...f.ride,scope:'bad'}),false);assert.equal(f.writes.length,1);
 assert.ok(f.api.clearBoardedRide(f.storage,scope));assert.equal(f.api.readBoardedRide(f.storage,scope),null);
 // No timer or event-only write can resurrect a cleared ride.
 assert.equal(f.removed.length,1);assert.equal(f.writes.length,1);
 const newSame={...f.ride,lastPhase:1,wallAt:1,boardedPhase:0};assert.ok(f.save(newSame));assert.equal(f.writes.length,2)
});
test('clock reanchor and failed storage flush retry without falsely suppressing progress',()=>{
 const f=fixture();f.frame(0);assert.ok(f.save());
 f.frame(250);f.setFail(true);assert.equal(f.save(),false);assert.equal(f.writes.length,1);
 f.setFail(false);assert.ok(f.save());assert.equal(f.writes.length,2);
 f.ride={...f.ride,lastPhase:f.ride.lastPhase+1,wallAt:100};assert.ok(f.save());assert.equal(f.writes.length,3);
 assert.equal(f.api.readBoardedRide(f.storage,scope).wallAt,100);
});

test('compatibility writes without complete clock fields invalidate coalescing cache',()=>{
 const f=fixture();f.frame(0);assert.ok(f.save());f.frame(10);assert.ok(f.save());assert.equal(f.writes.length,1);
 const legacy={...f.ride,lastPhase:undefined,wallAt:undefined};assert.ok(f.save(legacy));assert.equal(f.writes.length,2);
 f.frame(20);assert.ok(f.save());assert.equal(f.writes.length,3);
 assert.equal(f.api.readBoardedRide(f.storage,scope).lastPhase,f.ride.lastPhase);
});