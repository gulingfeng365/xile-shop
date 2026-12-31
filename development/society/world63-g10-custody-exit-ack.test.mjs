// Actual owner entry + signed test session + in-memory SQLite. No real account,
// production endpoint, schedule or data is used.
import test from 'node:test';
import assert from 'node:assert/strict';
import {create,act} from './model.mjs';
import {freshArmory} from './armory-law.mjs';
import {sandbox,guest} from './preview.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {address} from '../../site/city2d-jobs.js';

const init=1700000000000,until=init+120,origin='https://law-exit-fixture.invalid';
const op=(id='custody-exit-0001')=>({type:'armory',op:'release',request:id});

async function fixture(t,stage='custody',history=null){
 const env=sandbox();t.after(()=>env.db.close());
 const clock={worldMs:init,motionMs:1000,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',revision:3};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const s=create(init),actor=await guest(env.db),stranger=await guest(env.db);
 for(const {id} of [actor,stranger])act(s,id,{type:'shop',firm:6,price:18});
 const p=s.people[actor.id];
 p.cid='fixture-registered-cid-0001';p.generation=1;
 p.armory=freshArmory();
 p.armory.confiscated=['never-return-this'];
 p.armory.records=history??[{at:init-1,label:'保留原行政处置',classification:'行政处置'}];
 if(stage!==null)p.armory.case={stage,until,city:0,level:1,criminal:stage==='sentence',
  station:address(0,1),...(stage==='criminalHold'?{hearing:until+6000,legalStatement:false}:{})};
 if(stage==='sentence'){
  const judgment={at:init-30,term:10,reviewSeconds:2,factors:[['正式旧结论模拟',10]]};
  p.armory.case.judgment=structuredClone(judgment);
  p.armory.records.unshift({at:judgment.at,label:'保留法院旧判决及复核',classification:'刑事判决',judgment});
 }
 await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
 const runtime=world63OwnerEntry({});
 const read=()=>JSON.parse(env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(actor.id).body);
 const now=n=>{clock.worldMs=n;clock.motionMs+=100};
 const post=(command,who=actor,originHeader=origin)=>runtime.fetch(new Request(origin+'/api/world/world63/society',{
  method:'POST',headers:{Origin:originHeader,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',...(who?{Cookie:'__Host-xile_session='+who.token}:{})},body:JSON.stringify(command)
 }),env);
 const present=()=>runtime.fetch(new Request(origin+'/api/world/world63/society/presence',{
  method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+actor.token},body:JSON.stringify({room:'detention-0:1',x:420,y:330,vehicle:false})
 }),env);
 const receipt=(command,who=actor)=>env.db.prepare('SELECT delta,version FROM society_receipts WHERE actor=? AND request_id=?').get(who.id,command.request);
 const balance=who=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(who.id).deposit;
 const version=()=>env.db.prepare('SELECT version FROM society_world WHERE singleton=1').get().version;
 return {clock,actor,stranger,read,now,post,present,receipt,balance,version};
}

test('a signed exit at the exact detention deadline does not lose the real auto-discharge or create a second one',async t=>{
 const f=await fixture(t);
 const before=f.read(),funds=f.balance(f.actor);
 f.now(until-1);
 const walking=await f.present();assert.equal(walking.status,200,await walking.text());
 const early=await f.post(op('too-early-001'));
 assert.equal(early.status,409,await early.text());
 assert.equal(f.read().armory.case.stage,'custody');
 assert.equal(f.receipt(op('too-early-001')),undefined);
 f.now(until);
 const first=await f.post(op()),reply=await first.json();
 assert.equal(first.status,200,JSON.stringify({reply,caseStillPersisted:!!f.read().armory.case,version:f.version()}));
 const ended=f.read(),r=f.receipt(op());
 assert.equal(ended.armory.case,undefined);assert.equal(ended.armory.records[0].at,until);
 assert.deepEqual(ended.armory.records.slice(1),before.armory.records);
 assert.match(ended.armory.records[0].label,/期满，自动离所/);
 assert.equal(r.delta,0);assert.equal(f.balance(f.actor),funds);
 assert.deepEqual(ended.armory.confiscated,before.armory.confiscated);assert.deepEqual(ended.bag,before.bag);
 assert.equal(ended.cid,before.cid);assert.equal(ended.generation,before.generation);
 const v=f.version();
 f.now(until+100);
 const replay=await f.post(op());
 assert.equal(replay.status,200,await replay.text());assert.deepEqual(f.receipt(op()),r);
 assert.equal(f.version(),v);assert.deepEqual(f.read(),ended);
});

test('sentence exit acknowledges automatic completion and preserves the original reviewed verdict and property',async t=>{
 const f=await fixture(t,'sentence'),before=f.read(),funds=f.balance(f.actor);
 f.now(until-1);
 const walking=await f.present();assert.equal(walking.status,200,await walking.text());
 f.now(until);
 const res=await f.post(op('sentence-exit-001'));
 assert.equal(res.status,200,await res.text());
 const ended=f.read();
 assert.equal(ended.armory.case,undefined);assert.equal(ended.armory.records[0].label,'刑期届满，自动离所');
 assert.deepEqual(ended.armory.records.slice(1),before.armory.records);
 assert.equal(ended.armory.records[1].judgment.reviewSeconds,2);
 assert.deepEqual(ended.armory.returnStation,before.armory.case.station);
 assert.deepEqual(ended.armory.confiscated,before.armory.confiscated);
 assert.equal(f.balance(f.actor),funds);
});

test('no unauthorized actor, cross-origin command, active hearing or unproved departure can be acknowledged',async t=>{
 const f=await fixture(t,'criminalHold'),initial=f.read(),v=f.version();
 f.now(until);
 assert.equal((await f.post(op('unsigned-exit'),null)).status,401);
 assert.equal((await f.post(op('other-origin'),f.actor,'https://other-fixture.invalid')).status,403);
 const p=await f.post(op('other-player-01'),f.stranger);
 assert.equal(p.status,409,await p.text());
 assert.equal(f.receipt(op('other-player-01'),f.stranger),undefined);
 const own=await f.post(op('await-hearing-1'));
 assert.equal(own.status,409,await own.text());
 assert.deepEqual(f.read(),initial);assert.equal(f.version(),v);
});

test('there is no affirmative exit response for a role without a case or same-advance proof',async t=>{
 const f=await fixture(t,null,[{at:init-1,label:'行政拘留期满，自动离所',classification:'行政处置'}]),initial=f.read(),v=f.version();
 f.now(until);
 const res=await f.post({...op('no-old-case-01'),at:until,finished:true});
 assert.equal(res.status,409,await res.text());
 assert.equal(f.receipt(op('no-old-case-01')),undefined);
 assert.deepEqual(f.read(),initial);assert.equal(f.version(),v);
});
