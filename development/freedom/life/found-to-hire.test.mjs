import test from 'node:test';
import assert from 'node:assert/strict';
import {guest,sandbox} from '../../society/preview.mjs';
import {frontage,shiftMs} from '../../../site/city2d-jobs.js';
import worker from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';
import {readParticipantEvents} from '../shark/world-events.mjs';
import {applyIsolatedMarketSignals} from '../shark/market-signal-consumer.mjs';

test('a player funds an actual employer and a second player is hired and paid from its shift escrow',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 env.SOCIETY_WORLD_EVENTS='isolated';
 let paused=false,worldMs=3600000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:paused?0:50,paused});
 const owner=await guest(env.db),applicant=await guest(env.db);
 const request=async(actor,body,path='')=>{
  const res=await worker.fetch(new Request('http://127.0.0.1/api/world/society'+path,{
   ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
   headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+actor.token}
  }),env);return {status:res.status,data:await res.json()};
 };
 const ok=async(actor,body)=>{const res=await request(actor,body);assert.equal(res.status,200,JSON.stringify(res.data));return res.data};
 const saved=async()=>(await readState(env.XILE_DB)).state;
 const cmd={type:'found',city:0,sector:6,name:'河岸面包社',request:'found-riverside'};
 const start=await ok(owner);
 const firm=start.firms.length;
 paused=true;
 assert.equal((await request(owner,cmd)).status,409);
 paused=false;
 env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(owner.id);
 assert.equal((await request(owner,cmd)).status,409);
 env.db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(owner.id);
 env.db.exec(`CREATE TEMP TRIGGER fail_founded BEFORE INSERT ON society_world
   WHEN json_extract(NEW.body,'$.worldEventRelay.events[0].kind')='organization.founded'
   BEGIN SELECT RAISE(ABORT,'isolated-organization-save-failed'); END`);
 assert.equal((await request(owner,cmd)).status,503);
 assert.equal((await ok(owner)).account.deposit,start.account.deposit);
 assert.equal((await saved()).firms.length,firm);
 assert.deepEqual(readParticipantEvents(await saved(),owner.id),[]);
 env.db.exec('DROP TRIGGER fail_founded');
 const first=await ok(owner,{...cmd,capitalMinor:1});
 assert.equal(first.account.deposit,start.account.deposit-500);
 assert.equal(first.firms[firm].cash,500);
 assert.equal(first.firms[firm].mine,true);
 assert.equal(first.firms[firm].name,cmd.name);
 assert.equal((await ok(owner,{...cmd,capitalMinor:1})).replay,true);
 assert.equal((await request(owner,{...cmd,request:'repeat-name'})).status,409);
 assert.equal((await ok(owner)).firms.length,firm+1);
 const preHire=await ok(applicant);
 assert.equal(preHire.firms[firm].mine,false);
 assert.equal(preHire.worldEventRelay,undefined);
 assert.deepEqual(readParticipantEvents(await saved(),applicant.id),[]);
 const hired=await ok(applicant,{type:'apply',firm,role:0,request:'riverside-hire'});
 assert.equal(hired.me.firm,firm);
 assert.equal(hired.me.role,0);
 assert.equal(hired.account.deposit,preHire.account.deposit);
 const state=await saved();
 assert.deepEqual(state.firms[firm].staff,[applicant.id]);
 assert.deepEqual(readParticipantEvents(state,owner.id).map(({kind,data})=>[kind,data]),
  [['organization.founded',{firm,city:0,sector:6,capitalMinor:500}]]);
 assert.deepEqual(readParticipantEvents(state,applicant.id).map(({kind})=>kind),['job.started']);
 const site=frontage(state.firms[firm].city,state.firms[firm].sites[0]);
 const clockIn=()=>request(applicant,{room:site.id+':1',x:166,y:236},'/presence');
 assert.equal((await clockIn()).status,200);
 await ok(applicant,{type:'start',request:'shift-start'});
 const pay={type:'pay',request:'shift-payout',amountMinor:999};
 assert.equal((await request(applicant,pay)).status,409);
 await ok(applicant,{type:'duty',request:'shift-duty'});
 const escrowed=await saved();
 const wage=escrowed.people[applicant.id].work.escrow;
 assert.ok(wage>0&&wage<500);
 assert.equal(escrowed.firms[firm].cash,500-32-wage);
 assert.equal((await ok(applicant)).account.deposit,preHire.account.deposit);
 assert.equal(readParticipantEvents(escrowed,applicant.id).length,1);
 for(let elapsed=0;elapsed<shiftMs;elapsed+=600000){
  worldMs+=600000;
  assert.equal((await clockIn()).status,200);
  await ok(applicant,{type:'pulse',request:'shift-clock-'+elapsed});
 }
 const beforePay=await saved();
 assert.equal(beforePay.people[applicant.id].work.elapsed,shiftMs);
 env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(applicant.id);
 assert.equal((await request(applicant,pay)).status,409);
 env.db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(applicant.id);
 env.db.exec(`CREATE TEMP TRIGGER fail_wage BEFORE INSERT ON society_world WHEN json_extract(NEW.body,'$.worldEventRelay.events[#-1].kind')='work.paid' BEGIN SELECT RAISE(ABORT,'isolated-wage-save-failed'); END`);
 assert.equal((await request(applicant,pay)).status,503);
 assert.equal((await ok(applicant)).account.deposit,preHire.account.deposit);
 assert.equal((await saved()).people[applicant.id].work.escrow,wage);
 assert.equal(readParticipantEvents(await saved(),applicant.id).length,1);
 env.db.exec('DROP TRIGGER fail_wage');
 const paid=await ok(applicant,pay);
 assert.equal(paid.account.deposit,preHire.account.deposit+wage);
 assert.equal((await ok(applicant,pay)).replay,true);
 assert.equal((await request(applicant,{...pay,request:'shift-repeat'})).status,409);
 const afterPay=await saved();
 assert.equal(afterPay.people[applicant.id].work,null);
 assert.equal(afterPay.firms[firm].cash,beforePay.firms[firm].cash);
 assert.deepEqual(readParticipantEvents(afterPay,applicant.id).map(({kind,data})=>[kind,data]),[
  ['job.started',{firm,role:0}],['work.paid',{firm,role:0,amountMinor:wage}]
 ]);
 assert.equal(readParticipantEvents(afterPay,owner.id).length,1);
 assert.equal((await applyIsolatedMarketSignals(env)).processed,3);
 assert.equal((await saved()).marketEventSignalV1.purchases,0);
});
