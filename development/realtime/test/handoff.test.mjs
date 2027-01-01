import test from 'node:test';
import assert from 'node:assert/strict';
import {Handoff} from '../src/handoff.mjs';
import {temporaryFence} from '../fixtures/fence.mjs';
import {isolated,member,intent} from '../fixtures/connection.mjs';

function setup(){
 const a=member('a',{x:6143}),b={...a,x:6145,owner:2,version:2};
 const owner=temporaryFence(a),old=isolated(a,{current:owner.current}),dest=isolated(b,{current:owner.current});
 const c=old.join(a);
 const opts={owner,drain:async()=>({event:12,revision:32}),check:()=>true,
  stage:async({intent,mark})=>({area:intent.target,token:intent.token,mark})};
 return {a,b,owner,old,dest,c,opts};
}
test('old writer freezes before draining, target cannot publish until commit, no overlapping writer',async()=>{
 const {a,b,owner,old,dest,c,opts}=setup();
 const h=new Handoff({...opts,stage:async q=>{
  assert.ok(c.frozen);assert.equal(old.region.confirm(c,{...a,version:a.version+1}),false);assert.equal(c.closed,false);
  assert.equal(owner.writable(a),false);assert.equal(owner.writable(b),false);
  assert.throws(()=>dest.join(b),/denied/);
  assert.ok(old.send(c,intent(c,1)));assert.equal(c.sequence,0);
  assert.equal(c.wire.frames.at(-1).type,'freeze');
  assert.equal(await h.move(old.region,c,b),'denied');
  return opts.stage(q);
 }});
 assert.equal(await h.move(old.region,c,b),'transferred');
 assert.equal(c.wire.frames.at(-1).type,'transfer');
 assert.equal(old.send(c,intent(c,2)),false);
 assert.throws(()=>old.join(a),/denied/);assert.ok(dest.join(b).ready);
 assert.deepEqual(owner.changes,['held','active']);assert.deepEqual(owner.peek().mark,{event:12,revision:32});
 assert.ok(!owner.writable(a)&&owner.writable(b));
});
test('deadline, unavailable target and stale attestation roll back with new fence, preserve committed event watermark',async()=>{
 for(const fault of ['timeout','error','earlier','wrong-zone','wrong-token']){
  const {a,b,owner,old,c,opts}=setup();
  const h=new Handoff({...opts,timeout:15,stage:async q=>{
   if(fault==='timeout')return new Promise(()=>{});
   if(fault==='error')throw Error('offline');
   const ok=await opts.stage(q);
   if(fault==='wrong-zone')ok.area='somewhere';
   if(fault==='wrong-token')ok.token='earlier';
   if(fault==='earlier')ok.mark={revision:31,event:11};
   return ok;
  }});
  assert.equal(await h.move(old.region,c,b),'rolled-back');
  assert.ok(owner.writable(a)&&!owner.writable(b));
  assert.equal(owner.peek().mark.event,12);
  assert.equal(c.wire.frames.at(-1).type,'full');assert.ok(old.send(c,intent(c,3)));
 }
});
test('lost response after owner commit re-reads destination; retry cannot thaw the source',async()=>{
 const {a,b,owner,old,c,opts}=setup(),cas=owner.cas;
 owner.cas=async(before,next)=>{
  const result=await cas(before,next);
  if(next.previous)throw Error('reply dropped');
  return result;
 };
 assert.equal(await new Handoff(opts).move(old.region,c,b),'transferred');
 assert.ok(!owner.writable(a)&&owner.writable(b));assert.ok(c.closed);
});
test('withheld freeze CAS is fenced before resuming, concurrent new login forces recheck',async()=>{
 const {a,b,owner,old,c,opts}=setup(),cas=owner.cas;
 let late;
 owner.cas=(r,next)=>{
  if(next.phase==='held'){late=()=>cas(r,next);return new Promise(()=>{})}
  return cas(r,next);
 };
 assert.equal(await new Handoff({...opts,timeout:15}).move(old.region,c,b),'rolled-back');
 assert.equal(await late(),null);assert.ok(owner.writable(a));
 owner.cas=cas;
 const h=new Handoff({...opts,stage:async q=>{
  owner.replace({...owner.peek(),actor:{...a,handle:'second-device'},phase:'active'});return opts.stage(q);
 }});
 assert.equal(await h.move(old.region,c,b),'recheck');
 assert.equal(c.closed,true);assert.equal(owner.writable(a),false);assert.equal(owner.writable(b),false);
});
test('cross-world, old life, wrong floor, stale or unauthorized token rejected before staging',async()=>{
 const {a,b,owner,old,c,opts}=setup();
 const h=new Handoff({...opts,check:(_,p)=>p.room==='street'});
 for(const patch of [{x:a.x},{owner:3},{epoch:'other'},{world:'other'},{handle:'other'},{life:2},{room:'hall:1',x:30},
  {allowed:false},{expires:20},{version:1}]){
  assert.equal(await h.move(old.region,c,{...b,...patch}),'denied');
 }
 assert.deepEqual(owner.changes,[]);assert.ok(owner.writable(a));
 assert.throws(()=>old.join({...a,epoch:'old'}),/denied/);
});
