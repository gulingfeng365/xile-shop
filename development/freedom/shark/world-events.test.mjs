import test from 'node:test';
import assert from 'node:assert/strict';
import {appendWorldEvent,readParticipantEvents,recentAppointmentOutcomes} from './world-events.mjs';
import {sandbox,guest} from '../../society/preview.mjs';
import {processWorld} from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';

const item={kind:'item.purchased',actor:'synthetic-person',receipt:'receipt-1',worldMs:5,data:{firm:6,sector:6,amountMinor:18}};
test('causes must point backward to same participant; bounded depth, stable ids and no source replay mutation',()=>{
 const state={};
 const first=appendWorldEvent(state,item);
 assert.equal(first.id,'world-event-1');
 assert.equal(appendWorldEvent(state,item),first);
 assert.throws(()=>appendWorldEvent(state,{...item,worldMs:6}),/source conflict/);
 assert.throws(()=>appendWorldEvent(state,{...item,worldMs:4,receipt:'receipt-2'}),/rollback/);
 assert.throws(()=>appendWorldEvent(state,{...item,actor:'else',receipt:'receipt-2',parentId:first.id}),/parent/);
 let last=first;
 for(let i=2;i<=9;i++) last=appendWorldEvent(state,{...item,receipt:'receipt-'+i,parentId:last.id});
 assert.equal(last.depth,8);
 assert.throws(()=>appendWorldEvent(state,{...item,receipt:'receipt-10',parentId:last.id}),/depth/);
 assert.equal(state.worldEventRelay.events.length,9);
 assert.deepEqual(readParticipantEvents(state,'else'),[]);
 const view=readParticipantEvents(state,item.actor,{after:1,limit:1});
 assert.equal(view[0].id,'world-event-2');
 assert(!JSON.stringify(view).includes(item.actor));
 view[0].data.amountMinor=99;
 assert.equal(state.worldEventRelay.events[1].data.amountMinor,18);
});

test('bounded relay refuses full queue rather than deleting history silently',()=>{
 const state={};
 for(let i=0;i<512;i++) appendWorldEvent(state,{...item,receipt:'receipt-'+i});
 assert.throws(()=>appendWorldEvent(state,{...item,receipt:'excess'}),/archiving/);
 assert.equal(state.worldEventRelay.events.length,512);
});

async function open(t) {
 const env=sandbox();t.after(()=>env.db.close());
 env.SOCIETY_WORLD_EVENTS='isolated';
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:5,rate:50,revision:1});
 const {id}=await guest(env.db);
 return {env,id};
}
const buy={type:'shop',firm:6,price:18,request:'test-event-purchase'};

test('existing purchase route persists an event in the actual receipt transaction and replays once',async t=>{
 const {env,id}=await open(t);
 const first=await processWorld(env,id,buy);
 assert.equal(first.me.bag[6],1);
 assert.equal(first.account.deposit,1982);
 assert.equal(first.worldEventRelay,undefined);
 await processWorld(env,id,{type:'apply',firm:6,role:0,request:'test-event-hire'});
 await processWorld(env,id,{type:'quit',request:'test-event-quit'});
 const again=await processWorld(env,id,buy);
 assert.equal(again.replay,true);
 assert.equal(again.account.deposit,1982);
 const {state}=await readState(env.XILE_DB);
 assert.deepEqual(readParticipantEvents(state,id).map(e=>e.kind),['item.purchased','job.started','job.left']);
 assert.deepEqual(readParticipantEvents(state,'another-synthetic-player'),[]);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(id).n,3);
});

test('failed persistence rolls back event, receipt and purchase balance together',async t=>{
 const {env,id}=await open(t);
 await processWorld(env,id);
 const before=(await readState(env.XILE_DB)).state;
 env.db.exec(`CREATE TEMP TRIGGER fail_event_save BEFORE INSERT ON society_world
  WHEN json_array_length(json_extract(NEW.body,'$.worldEventRelay.events'))=1
  BEGIN SELECT RAISE(ABORT,'isolated-event-failure'); END`);
 await assert.rejects(processWorld(env,id,buy),/isolated-event-failure/);
 assert.equal((await readState(env.XILE_DB)).state.worldEventRelay,before.worldEventRelay);
 assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,2000);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(id).n,0);
});

test('flag is disabled outside sandbox, even when configured by mistake',async t=>{
 const {env,id}=await open(t);
 env.SOCIETY='enabled';
 await processWorld(env,id,buy);
 assert.equal((await readState(env.XILE_DB)).state.worldEventRelay,undefined);
});

test('existing authenticated HTTP purchase endpoint posts a private event without changing response',async t=>{
 const {env}=await open(t);
 const {id,token}=await guest(env.db);
 const {default:worker}=await import('../../society/worker.mjs');
 const url='http://127.0.0.1/api/world/society';
 const request=()=>new Request(url,{method:'POST',headers:{
  origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+token
 },body:JSON.stringify(buy)});
 const response=await worker.fetch(request(),env);
 assert.equal(response.status,200);
 const result=await response.json();
 assert.equal(result.me.bag[6],1);
 assert.equal(result.worldEventRelay,undefined);
 assert.equal(readParticipantEvents((await readState(env.XILE_DB)).state,id).length,1);
 assert.equal((await (await worker.fetch(request(),env)).json()).replay,true);
});

test('confirmed neighbor help changes their directional trust once and stays private',async t=>{
 const {env,id}=await open(t);
 await processWorld(env,id,{type:'introduce',resident:0,request:'test-neighbor-intro'});
 const initial=await processWorld(env,id);
 const contact=initial.contacts.find(c=>c.index===0);
 assert.ok(contact&&!contact.done);
 const help={type:'helpNeighbor',resident:0,day:contact.day,kind:contact.kind,request:'test-neighbor-help'};
 await assert.rejects(processWorld(env,id,{...help,day:contact.day+1,request:'test-neighbor-stale'}),/需求发生变化/);
 assert.equal((await readState(env.XILE_DB)).state.people[id].verifiedNeighborRelationships,undefined);
 env.db.exec(`CREATE TEMP TRIGGER fail_neighbor_help BEFORE INSERT ON society_world
   WHEN json_extract(NEW.body,'$.worldEventRelay.events[0].kind')='neighbor.helped'
   BEGIN SELECT RAISE(ABORT,'neighbor-save-failed'); END`);
 await assert.rejects(processWorld(env,id,help),/neighbor-save-failed/);
 assert.equal((await processWorld(env,id)).contacts.find(c=>c.index===0).done,false);
 env.db.exec('DROP TRIGGER fail_neighbor_help');
 const result=await processWorld(env,id,help);
 assert.equal(result.contacts.find(c=>c.index===0).done,true);
 assert.equal(result.me.verifiedNeighborRelationships,undefined);
 assert.equal((await processWorld(env,id,help)).replay,true);
 const {state}=await readState(env.XILE_DB);
 const [event]=readParticipantEvents(state,id);
 assert.equal(event.kind,'neighbor.helped');
 assert.equal(readParticipantEvents(state,id).length,1);
 const projected=state.people[id].verifiedNeighborRelationships['civic-0'];
 assert.deepEqual(projected.dimensions,{familiarity:1,affinity:2,trust:2,respect:0,reliability:0});
 assert.equal(projected.from,'civic-0');
 assert.equal(projected.to,id);
 const other=await guest(env.db);
 assert.equal((await processWorld(env,other.id)).me.verifiedNeighborRelationships,undefined);
 assert.deepEqual(readParticipantEvents(state,other.id),[]);
});

test('a neighbor remembers a real favor but can reciprocate only under normal conditions',async t=>{
 const {env,id}=await open(t);
 const post=(type,request,extra)=>processWorld(env,id,{type,resident:0,request,...extra});
 let status=await post('introduce','reciprocity-intro');
 let contact=status.contacts.find(c=>c.index===0);
 assert.equal(contact.mealFavorAvailable,false);
 await assert.rejects(post('askFavor','reciprocity-before'),/交情不足/);
 status=await post('helpNeighbor','reciprocity-help',{day:contact.day,kind:contact.kind});
 contact=status.contacts.find(c=>c.index===0);
 assert.equal(contact.trust,1);
 assert.equal(contact.mealFavorAvailable,true);
 const energy=env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.energy',?) WHERE kind='npcs' AND entity_id='0'");
 energy.run(0);
 await assert.rejects(post('askFavor','reciprocity-rest'),/需要休息/);
 // Legacy snapshots may have no energy field. They should use the same
 // initial 75 as the active workforce rather than refuse until a world tick.
 env.db.prepare("UPDATE society_entities SET body=json_remove(body,'$.energy') WHERE kind='npcs' AND entity_id='0'").run();
 assert.equal((await processWorld(env,id)).contacts.find(c=>c.index===0).energyLeft,75);
 const before=(await readState(env.XILE_DB)).state.npcs[0].funds;
 status=await post('askFavor','reciprocity-meal');
 assert.match(status.me.letters[0],/还记得上次你帮我/);
 assert.equal(status.contacts.find(c=>c.index===0).mealFavorAvailable,false);
 assert.equal((await readState(env.XILE_DB)).state.npcs[0].funds,before-18);
 assert.equal((await readState(env.XILE_DB)).state.npcs[0].energy,65);
 assert.equal((await post('askFavor','reciprocity-meal')).replay,true);
 await assert.rejects(post('askFavor','reciprocity-again'),/交情不足/);
 assert.equal((await readState(env.XILE_DB)).state.npcs[0].funds,before-18);
});


test('a shared meal consumes one meal and records a private act, not a favor debt',async t=>{
 const {env,id}=await open(t);
 const meal={type:'shareMeal',resident:0,request:'shared-neighbor-meal'};
 await assert.rejects(processWorld(env,id,meal));
 await processWorld(env,id,buy);
 env.db.exec(`CREATE TEMP TRIGGER fail_shared_meal BEFORE INSERT ON society_world
   WHEN json_extract(NEW.body,'$.worldEventRelay.events[1].kind')='neighbor.mealShared'
   BEGIN SELECT RAISE(ABORT,'share-meal-save-failed'); END`);
 await assert.rejects(processWorld(env,id,meal),/share-meal-save-failed/);
 assert.equal((await processWorld(env,id)).me.bag[6],1);
 env.db.exec('DROP TRIGGER fail_shared_meal');
 const result=await processWorld(env,id,meal);
 assert.equal(result.me.bag[6],0);
 assert.equal(result.contacts.find(c=>c.index===0).mealFavorAvailable,false);
 assert.equal((await processWorld(env,id,meal)).replay,true);
 const {state}=await readState(env.XILE_DB);
 assert.equal(state.people[id].verifiedNeighborRelationships,undefined);
 const events=readParticipantEvents(state,id);
 assert.deepEqual(events.map(e=>e.kind),['item.purchased','neighbor.mealShared']);
 assert.deepEqual(events[1].data,{resident:0});
 assert.deepEqual(readParticipantEvents(state,'someone-else'),[]);
});

test('recent appointment outcomes are capped, newest first and only for the authenticated participant',()=>{
 const a='synthetic-a',b='synthetic-b';
 const state={people:{[a]:{streetBonds:{'ginkgo-0':{name:'街坊甲'}}},[b]:{streetBonds:{'ginkgo-0':{name:'街坊甲'}}}}};
 for(let i=1;i<=8;i++)appendWorldEvent(state,{
  kind:i===7?'appointment.scheduled':i%2?'appointment.kept':'appointment.cancelled',
  actor:i===8?b:a,receipt:'reunion-'+i,worldMs:i,data:{resident:'ginkgo-0',at:10+i},
 });
 const got=recentAppointmentOutcomes(state,a);
 assert.deepEqual(got.map(e=>e.at),[16,15,14,13,12]);
 assert.deepEqual(got[0],{name:'街坊甲',at:16,status:'cancelled'});
 assert.deepEqual(recentAppointmentOutcomes(state,b),[{name:'街坊甲',at:18,status:'cancelled'}]);
 assert.deepEqual(recentAppointmentOutcomes(state,'other'),[]);
});
