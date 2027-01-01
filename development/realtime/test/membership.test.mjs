import test from 'node:test';
import assert from 'node:assert/strict';
import {member,isolated,testMap,intent} from '../fixtures/connection.mjs';
import {membershipBatch} from '../src/worker.mjs';
import {regionalView,countVisible} from '../src/interest.mjs';

function fixture(){
 const jobs=new Map();
 let serial=0;
 const group=membershipBatch({schedule:(f,dt)=>{assert.equal(dt,16);jobs.set(++serial,f);return serial},
  cancel:id=>jobs.delete(id)});
 const view=regionalView({bounds:testMap,maxDetail:24,visible:()=>true,priority:(a,b)=>a.mate===b.alias});
 const h=isolated(member(),{membership:group.change,...view});
 function drain(){
  assert.equal(jobs.size,1);
  const [i,f]=[...jobs][0];jobs.delete(i);h.advance(16);f();
 }
 return {jobs,drain,...h};
}
test('one thousand same-turn arrivals, concurrent departures and old-session eviction each need only one sweep',t=>{
 const h=fixture(),opened=performance.now();
 const users=Array.from({length:1000},(_,i)=>h.join(member('v'+i,{mate:'v'+(i^1),x:200+i%50*34,y:300+Math.floor(i/50)*41})));
 assert.equal(h.jobs.size,1);
 assert.equal(h.region.stats.bytes,0);
 h.drain();
 const duration=performance.now()-opened;
 for(const c of users){
  assert.equal(countVisible(c.views),999);assert.equal(c.wire.frames.length,1);
  assert.equal(c.wire.frames[0].type,'full');
  assert.equal(c.views.get(c.actor.mate).tier,0);
  c.wire.frames.length=0;
 }
 assert.equal(h.region.stats.full,1000);
 for(const c of users.slice(500))h.region.close(c);
 const old=users[2],newer=h.join({...old.actor,version:2,owner:2,handle:'newer'});
 assert.ok(old.closed);assert.equal(h.send(old,intent(old,1)),false);
 h.drain();assert.equal(h.jobs.size,0);
 assert.equal(newer.number,1);
 for(const c of h.region.members.values())assert.equal(countVisible(c.views),499);
 t.diagnostic(JSON.stringify({duration,bytes:h.region.stats.bytes,full:h.region.stats.full,delta:h.region.stats.delta}));
 h.region.stop();assert.equal(h.region.connections.size,0);
 assert.equal(h.jobs.size+h.region.members.size+h.region.deferred.size,0);
});

test('uninitialized inputs, replaced or revoked first frames and flooded malformed handshakes never get a membership snapshot',()=>{
 const h=fixture(),a=h.join(member()),b=h.join(member('second'));
 h.region.revoke(b.actor.handle);
 const q=h.join(member('early'));
 assert.equal(h.send(q,intent(q,1)),false);
 h.drain();
 assert.equal(a.views.size,0);
 for(const c of [b,q])assert.ok(c.wire.frames.every(f=>f.type==='revoke'));
 for(let i=0;i<300;i++){
  const c=h.join(member('other'+i),null);assert.equal(h.send(c,'bad'),false);
 }
 assert.equal(h.jobs.size,0);
 assert.equal(a.wire.frames.length,1);
 assert.throws(()=>membershipBatch({windowMs:500}));
});

test('a transfer cannot outrun a deferred initial full frame',async()=>{
 const {Handoff}=await import('../src/handoff.mjs');
 const {temporaryFence}=await import('../fixtures/fence.mjs');
 const h=fixture(),p=member('new'),c=h.join(p),owner=temporaryFence(p);
 const handoff=new Handoff({owner,check:()=>true,drain:()=>({event:11,revision:31}),
  stage:({intent,mark})=>({token:intent.token,area:intent.target,mark})});
 const next={...p,owner:2,version:2,x:p.x+testMap.cell};
 assert.equal(await handoff.move(h.region,c,next),'denied');
 assert.equal(c.wire.frames.length,0);assert.deepEqual(owner.changes,[]);
 h.drain();
 assert.equal(await handoff.move(h.region,c,next),'transferred');
 assert.deepEqual(c.wire.frames.map(q=>q.type),['full','freeze','transfer']);
});
