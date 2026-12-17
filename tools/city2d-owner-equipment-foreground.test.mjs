import assert from 'node:assert/strict';
import test from 'node:test';
import {createOwnerEquipmentForeground,createOwnerEquipmentLease} from '../site/city2d-owner-equipment-refresh.js';
import {superWalkPaces} from '../site/city2d-super-walk.js';

const entry={me:{generation:1},paused:false,visualReturnScope:'a'.repeat(64),ownerEquipment:['super-walk']};
const verified=()=>({status:200,json:async()=>entry});
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {resolve,promise}};
const flush=()=>new Promise(resolve=>setImmediate(resolve));

function fixture(){
 let clock=1_000,hidden=false,next=0;
 const requests=[],fallbackAt=[],outcomes=[],timers=new Map();
 const lease=createOwnerEquipmentLease({now:()=>clock,hidden:()=>hidden});
 assert.equal(lease.observe(entry,lease.epoch()),true);
 assert.equal(lease.set(true),true);
 const foreground=createOwnerEquipmentForeground({lease,hidden:()=>hidden,
  read:signal=>{const request={...deferred(),signal};requests.push(request);return request.promise},
  schedule:(fn,ms)=>{const id=++next;timers.set(id,{fn,at:clock+ms});return id},
  unschedule:id=>timers.delete(id),
  fallback:()=>fallbackAt.push(clock),
  observed:(ok,status)=>outcomes.push({ok,status})});
 const visibility=next=>{
  hidden=next;lease.suspend();
  foreground.cancel?.();
 };
 const advance=ms=>{
  const goal=clock+ms;
  while(true){
   const first=[...timers].filter(([,timer])=>timer.at<=goal).sort((a,b)=>a[1].at-b[1].at)[0];
   if(!first)break;
   const [id,timer]=first;clock=timer.at;timers.delete(id);timer.fn()
  }
  clock=goal
 };
 const pace=()=>superWalkPaces(36,36,{authorized:lease.valid(),equipped:lease.equipped(),focused:!hidden,land:true,freeFoot:true,sprint:false}).manual;
 return {foreground,lease,visibility,advance,pace,requests,fallbackAt,outcomes,timers,now:()=>clock};
}

test('a same-character reply can restore equipped speed immediately, with no wait floor or second read',async()=>{
 const f=fixture();
 f.visibility(true);assert.equal(f.pace(),36);
 f.advance(10_000);f.visibility(false);
 const a=f.foreground.wake(),b=f.foreground.wake();
 assert.equal(a,b);
 assert.equal(f.requests.length,1);assert.equal(f.pace(),36);
 f.advance(145);f.requests[0].resolve(verified());
 assert.equal(await a,true);
 assert.equal(f.pace(),3_636);
 assert.deepEqual(f.fallbackAt,[]);
 assert.deepEqual(f.outcomes,[{ok:true,status:200}]);
 assert.equal(f.timers.size,0);
});

test('a slow read hands off once after 1.2 seconds without discarding a slightly later valid reply',async()=>{
 const f=fixture();
 f.visibility(false);
 const started=f.now(),waiting=f.foreground.wake();
 f.advance(1199);assert.deepEqual(f.fallbackAt,[]);assert.equal(f.pace(),36);
 f.advance(1);assert.deepEqual(f.fallbackAt,[started+1200]);
 assert.equal(f.requests[0].signal.aborted,false);
 f.advance(200);f.requests[0].resolve(verified());
 assert.equal(await waiting,true);
 assert.equal(f.pace(),3_636);
 f.advance(5000);assert.deepEqual(f.fallbackAt,[started+1200]);
});

test('slow result body is also bounded; late same-character data cannot reactivate the cancelled request',async()=>{
 const f=fixture();f.visibility(false);
 const slowBody=deferred(),started=f.now(),waiting=f.foreground.wake();
 f.requests[0].resolve({status:200,json:()=>slowBody.promise});await flush();
 f.advance(4499);assert.deepEqual(f.fallbackAt,[started+1200]);assert.equal(f.pace(),36);
 f.advance(1);assert.equal(await waiting,false);
 assert.equal(f.requests[0].signal.aborted,true);
 slowBody.resolve(entry);await flush();
 assert.deepEqual(f.outcomes,[]);
 assert.equal(f.pace(),36,'no fresh authority was accepted');
 assert.equal(f.fallbackAt.length,1);
});

test('hiding again cancels the earlier attempt without a retry and only the new foreground response can restore speed',async()=>{
 const f=fixture();f.visibility(false);
 const old=f.foreground.wake();
 f.advance(300);f.visibility(true);
 assert.equal(f.requests[0].signal?.aborted,true);
 assert.equal(await old,false);
 f.advance(2000);assert.deepEqual(f.fallbackAt,[]);
 f.visibility(false);const fresh=f.foreground.wake();
 f.requests[0].resolve(verified());
 await flush();assert.equal(f.pace(),36);
 f.requests[1].resolve(verified());assert.equal(await fresh,true);assert.equal(f.pace(),3_636);
});

test('an unrecognized session never enables the speed or retries, and a transient error uses the normal read',async()=>{
 const f=fixture();f.visibility(false);
 let now=f.foreground.wake();
 f.requests[0].resolve({status:503});
 assert.equal(await now,false);assert.equal(f.fallbackAt.length,1);
 assert.equal(f.pace(),36);
 f.visibility(false);
 now=f.foreground.wake();f.requests[1].resolve({status:403});
 assert.equal(await now,false);
 assert.equal(f.lease.intended(),false);assert.equal(f.pace(),36);
 assert.equal(f.fallbackAt.length,1);
});
