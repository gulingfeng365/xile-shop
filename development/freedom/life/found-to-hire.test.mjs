import test from 'node:test';
import assert from 'node:assert/strict';
import {guest,sandbox} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';
import {readParticipantEvents} from '../shark/world-events.mjs';
import {applyIsolatedMarketSignals} from '../shark/market-signal-consumer.mjs';

test('a player funds an actual employer and a second player can take a real job there',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 env.SOCIETY_WORLD_EVENTS='isolated';
 let paused=false;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:paused?0:50,paused});
 const owner=await guest(env.db),applicant=await guest(env.db);
 const request=async(actor,body)=>{
  const res=await worker.fetch(new Request('http://127.0.0.1/api/world/society',{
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
 assert.equal((await applyIsolatedMarketSignals(env)).processed,2);
 assert.equal((await saved()).marketEventSignalV1.purchases,0);
});
