import test from 'node:test';
import assert from 'node:assert/strict';
import {frontage,shiftMs} from '../../../site/city2d-jobs.js';
import {guest,sandbox} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';
import {readParticipantEvents} from '../shark/world-events.mjs';

test('ending a completed shift early posts the earned share and returns the rest to the employer', async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 env.SOCIETY_WORLD_EVENTS='isolated';
 let worldMs=3600000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:50});
 const owner=await guest(env.db),employee=await guest(env.db);
 const call=async(actor,body,path='')=>{
  const res=await worker.fetch(new Request('http://127.0.0.1/api/world/society'+path,{
   ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
   headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+actor.token}
  }),env);
  return {status:res.status,data:await res.json()};
 };
 const ok=async(actor,body,path)=>{const r=await call(actor,body,path);assert.equal(r.status,200,JSON.stringify(r.data));return r.data};
 const saved=async()=>(await readState(env.XILE_DB)).state;
 const [firm,startDeposit]=[(await ok(owner)).firms.length,(await ok(employee)).account.deposit];
 await ok(owner,{type:'found',city:0,sector:6,name:'清晨面包社',request:'early-found'});
 await ok(employee,{type:'apply',firm,role:0,request:'early-apply'});
 const state=await saved(),site=frontage(0,state.firms[firm].sites[0]);
 const visit=()=>ok(employee,{room:site.id+':1',x:166,y:236},'/presence');
 // An unfinished shift records no income.
 await visit();
 await ok(employee,{type:'start',request:'empty-start'});
 await ok(employee,{type:'cancel',request:'empty-cancel'});
 assert.deepEqual(readParticipantEvents(await saved(),employee.id).map(e=>e.kind),['job.started']);
 assert.equal((await ok(employee)).account.deposit,startDeposit);
 await ok(employee,{type:'start',request:'early-start'});
 await ok(employee,{type:'duty',request:'early-duty'});
 for(let i=0;i<4;i++){
  worldMs+=600000;await visit();await ok(employee,{type:'pulse',request:'early-pulse-'+i});
 }
 const before=await saved(),{escrow,elapsed}=before.people[employee.id].work;
 assert.equal(elapsed,2400000);
 const earned=Math.floor(escrow*elapsed/shiftMs);
 assert.ok(earned>0&&earned<escrow);
 const close={type:'cancel',request:'early-finish'};
 env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(employee.id);
 assert.equal((await call(employee,close)).status,409);
 env.db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(employee.id);
 assert.equal((await saved()).people[employee.id].work.escrow,escrow);
 assert.equal((await saved()).firms[firm].cash,before.firms[firm].cash);
 const result=await ok(employee,close);
 assert.equal(result.account.deposit,startDeposit+earned);
 assert.equal((await ok(employee,close)).replay,true);
 const after=await saved();
 assert.equal(after.firms[firm].cash,before.firms[firm].cash+escrow-earned);
 assert.equal(after.people[employee.id].work,null);
 assert.deepEqual(readParticipantEvents(after,employee.id).map(({kind,data})=>[kind,data]),[
  ['job.started',{firm,role:0}],['work.paid',{firm,role:0,amountMinor:earned,settlement:'early'}]
 ]);
 assert.deepEqual(readParticipantEvents(after,owner.id).map(e=>e.kind),['organization.founded']);
 assert.deepEqual(result.employmentHistory,[
  {kind:'work.paid',worldMs,firm,role:0,amountMinor:earned,settlement:'early'},
  {kind:'job.started',worldMs:3600000,firm,role:0}
 ]);
 assert.deepEqual((await ok(owner)).employmentHistory,[]);
});
