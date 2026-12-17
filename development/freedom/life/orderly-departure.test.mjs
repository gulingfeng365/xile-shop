import test from 'node:test';
import assert from 'node:assert/strict';
import {frontage,shiftMs} from '../../../site/city2d-jobs.js';
import {guest,sandbox} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';
import {readParticipantEvents} from '../shark/world-events.mjs';
import {archiveWorldRelay,initializeIsolatedArchive} from '../shark/event-archive.mjs';

for(const [settlement,target] of [['early',2400000],['full',shiftMs]])test('settled '+settlement+' departure moves wages and vacancy together, or neither', async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 env.SOCIETY_WORLD_EVENTS='isolated';
 let worldMs=3600000,paused=false;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:paused?0:50,paused});
 const owner=await guest(env.db),worker1=await guest(env.db),worker2=await guest(env.db);
 const origin='http://127.0.0.1';
 const call=async(actor,body,path='')=>{
  const res=await worker.fetch(new Request(origin+'/api/world/society'+path,{
   ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
   headers:{origin,'content-type':'application/json',cookie:'trial_id='+actor.token}
  }),env);
  return {status:res.status,data:await res.json()};
 };
 const ok=async(...args)=>{const r=await call(...args);assert.equal(r.status,200,JSON.stringify(r.data));return r.data};
 const saved=async()=>(await readState(env.XILE_DB)).state;
 const firm=(await ok(owner)).firms.length;
 const baseline=(await ok(worker1)).account.deposit;
 await ok(owner,{type:'found',city:0,sector:6,name:'清晨面包社',request:'orderly-found'});
 await ok(worker1,{type:'apply',firm,role:0,request:'orderly-apply'});
 const replacement={type:'apply',firm,role:0,request:'replace-ready'};
 assert.equal((await call(worker2,replacement)).status,409);
 const site=frontage(0,(await saved()).firms[firm].sites[0]);
 const visit=()=>ok(worker1,{room:site.id+':1',x:166,y:236},'/presence');
 await visit();
 await ok(worker1,{type:'start',request:'orderly-start'});
 const quit={type:'quit',settle:true,request:'orderly-quit'};
 assert.equal((await call(worker1,quit)).status,409);
 assert.equal((await call(worker1,{type:'quit',request:'plain-quit'})).status,409);
 await ok(worker1,{type:'duty',request:'orderly-duty'});
 for(let elapsed=0;elapsed<target;elapsed+=600000){
  worldMs+=Math.min(600000,target-elapsed);
  await visit();
  await ok(worker1,{type:'pulse',request:'orderly-pulse-'+elapsed});
 }
 const before=await saved();
 const {escrow,elapsed}=before.people[worker1.id].work;
 const earned=Math.floor(escrow*elapsed/shiftMs);
 assert.equal(elapsed,target);
 assert.ok(earned>0);
 assert.equal(earned===escrow,settlement==='full');
 paused=true;
 assert.equal((await call(worker1,quit)).status,409);
 paused=false;
 env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(worker1.id);
 assert.equal((await call(worker1,quit)).status,409);
 env.db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(worker1.id);
 env.db.exec(`CREATE TEMP TRIGGER fail_departure BEFORE INSERT ON society_world
   WHEN json_extract(NEW.body,'$.worldEventRelay.events[#-1].kind')='job.left'
   BEGIN SELECT RAISE(ABORT,'isolated-departure-save-failed'); END`);
 assert.equal((await call(worker1,quit)).status,503);
 assert.equal((await ok(worker1)).account.deposit,baseline);
 let current=await saved();
 assert.equal(current.people[worker1.id].work.escrow,escrow);
 assert.equal(current.firms[firm].cash,before.firms[firm].cash);
 assert.deepEqual(current.firms[firm].staff,[worker1.id]);
 assert.deepEqual(readParticipantEvents(current,worker1.id).map(e=>e.kind),['job.started']);
 assert.equal((await call(worker2,replacement)).status,409);
 env.db.exec('DROP TRIGGER fail_departure');
 const concurrent=await Promise.all([ok(worker1,quit),ok(worker1,quit)]);
 assert.deepEqual(concurrent.map(x=>x.replay).sort(),[false,true]);
 for(const data of concurrent){
  assert.equal(data.account.deposit,baseline+earned);
  assert.equal(data.me.firm,null);
  assert.equal(data.me.work,null);
  assert.equal(data.me.xp[firm]??0,settlement==='full'?1:0);
 }
 assert.equal((await call(worker1,{...quit,request:'quit-twice-no'})).status,409);
 current=await saved();
 assert.equal(current.firms[firm].cash,before.firms[firm].cash+escrow-earned);
 assert.deepEqual(current.firms[firm].staff,[]);
 assert.deepEqual(readParticipantEvents(current,worker1.id).map(({kind,data})=>[kind,data]),[
  ['job.started',{firm,role:0}],['job.left',{firm,role:0,finalWageMinor:earned,settlement}]
 ]);
 assert.deepEqual(readParticipantEvents(current,worker2.id),[]);
 assert.deepEqual(readParticipantEvents(current,owner.id).map(e=>e.kind),['organization.founded']);
 assert.equal((await ok(worker2,replacement)).me.firm,firm);
 assert.deepEqual((await saved()).firms[firm].staff,[worker2.id]);
 // The former worker can verify the real last settlement after rehire by
 // another player and event rotation, without affecting either account.
 const left={kind:'job.left',worldMs,firm,role:0,amountMinor:earned,settlement};
 const start={kind:'job.started',worldMs:3600000,firm,role:0};
 assert.deepEqual((await ok(worker1)).employmentHistory,[left,start]);
 assert.deepEqual((await ok(owner)).employmentHistory,[]);
 assert.deepEqual((await ok(worker2)).employmentHistory,[{...start,worldMs}]);
 const cutoff=(await saved()).worldEventRelay.events.find(e=>e.kind==='job.left').sequence;
 assert.equal((await initializeIsolatedArchive(env)).ok,true);
 assert.equal((await archiveWorldRelay(env,cutoff)).ok,true);
 assert.deepEqual((await ok(worker1)).employmentHistory,[left,start]);
 assert.deepEqual((await ok(owner)).employmentHistory,[]);
 assert.deepEqual((await ok(worker2)).employmentHistory,[{...start,worldMs}]);
 assert.equal((await ok(worker1)).account.deposit,baseline+earned);
 env.SOCIETY_WORLD_EVENTS=undefined;
 assert.equal(Object.hasOwn(await ok(worker1),'employmentHistory'),false);
});
