import assert from 'node:assert/strict';
import test from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import {world63OwnerEntry} from '../../society/world63-owner-entry.mjs';
import {create} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {readState} from '../../society/storage.mjs';
import {cleanerFirm,cleanerRole,cleanerLobbyRoom,shiftMs} from '../../../site/city2d-jobs.js';
import {createCleanerLobbyShiftEvidence} from '../../../tools/cleaner-lobby-shift-evidence.mjs';
import {cleanerLobbyStain as task} from '../../../tools/cleaner-lobby-work-order-fixture.mjs';

test('real recruitment and lobby shift feed an isolated once-per-shift work-order receipt, without wage commands',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const [worker,visitor]=await Promise.all([guest(env.db,100),guest(env.db,100)]);
 const clock={worldMs:shiftMs*1000+500,motionMs:0,paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(clock.worldMs);
 for(const q of [worker,visitor])state.people[q.id]=newBlankPlayer();
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const api='/api/world/world63/society',host='https://fixture-cleaning.invalid',app=world63OwnerEntry({});
 async function get(actor,path=api,body){
  const res=await app.fetch(new Request(host+path,{method:body?'POST':'GET',
   headers:{Cookie:'__Host-xile_session='+actor.token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
   ...(body?{body:JSON.stringify(body)}:{})}),env);
  return {status:res.status,body:await res.json()};
 }
 const command=(who,type,request,p={})=>get(who,api,{type,request,...p});
 const spot=who=>get(who,api+'/presence',{room:cleanerLobbyRoom,x:task.x,y:task.y,vehicle:false});
 const latest=env.db.prepare(`SELECT request_id,version,world_ms FROM society_receipts
  WHERE actor=? AND delta=0
  AND json_extract(CASE WHEN json_valid(command) THEN command ELSE '{}' END,'$.type')='start'
  ORDER BY version DESC LIMIT 1`);
 const bench=createCleanerLobbyShiftEvidence(async actor=>{
  const receipt=latest.get(actor);
  const {state}=await readState(env.XILE_DB),person=state.people[actor],firm=state.firms[cleanerFirm];
  if(!receipt||!person||!firm.staff.includes(actor))return null;
  return {firm:person.firm,role:person.role,startReceipt:receipt.request_id,startVersion:receipt.version,
   active:!!person.work&&!person.work.done&&person.work.elapsed<shiftMs&&person.work.last>=receipt.world_ms};
 });
 const sample=(person,worldMs,room=cleanerLobbyRoom)=>bench.sample(person.id,{worldMs,room,x:task.x,y:task.y,vehicle:0,paused:false});
 const doTask=(who,op)=>bench.dispatch(who.id,task.id,op);
 const start=await get(worker);
 assert.equal(start.status,200);
 const initialSafe=start.body;
 assert.equal(initialSafe.me.firm,null);assert.equal(initialSafe.firms[cleanerFirm].name,'喜乐城营造社');
 const apply=await command(worker,'apply','cleaner-linked-apply',{firm:cleanerFirm,role:cleanerRole});
 assert.equal(apply.status,200);assert.equal(apply.body.me.role,cleanerRole);
 assert.equal((await command(worker,'start','cleaner-must-enter-lobby')).status,409);
 assert.equal((await doTask(worker,'claim')).code,'no-active-isolated-shift');
 assert.equal((await spot(worker)).status,200);
 const dutyStart=await command(worker,'start','cleaner-linked-start');
 assert.equal(dutyStart.status,200);
 assert.equal(dutyStart.body.account.deposit,initialSafe.account.deposit);
 assert.equal(Boolean(dutyStart.body.account.frozen),Boolean(initialSafe.account.frozen));
 assert.equal((await sample(visitor,clock.worldMs)).code,'no-active-isolated-shift');
 assert.equal((await sample(worker,clock.worldMs,'street')).ok,true);
 assert.equal((await doTask(worker,'claim')).code,'wrong-room-or-target');
 assert.equal((await sample(worker,clock.worldMs+1)).ok,true);
 assert.equal((await doTask(worker,'claim')).replay,false);
 assert.equal((await doTask(worker,'complete')).code,'cleaning-in-progress');
 for(let i=1;i<=4;i++)assert.equal((await sample(worker,clock.worldMs+1+i*5000)).ok,true);
 const done=await doTask(worker,'complete');
 assert.equal(done.replay,false);
 assert.deepEqual(done.receipt,{kind:'isolated.lobby-task-completed',targetId:task.id,shiftReceipt:'cleaner-linked-start',
   shiftVersion:latest.get(worker.id).version,completedAt:clock.worldMs+20001});
 assert.equal((await doTask(worker,'claim')).code,'work-order-closed');
 const replay=await doTask(worker,'complete');
 assert.equal(replay.replay,true);assert.equal(replay.receipt,done.receipt);
 assert.equal(bench.project(cleanerLobbyRoom).phase,'completed');
 const beforeCancel=await get(worker);
 assert.deepEqual(beforeCancel.body.account,initialSafe.account);
 assert.equal(beforeCancel.body.firms[cleanerFirm].cash,initialSafe.firms[cleanerFirm].cash);
 assert.equal(beforeCancel.body.me.work.done,false,'isolated work completion is not an official shift duty or escrow');
 assert.equal(env.db.prepare('SELECT count(*) AS n FROM society_receipts WHERE actor=? AND delta!=0').get(worker.id).n,0);
 assert.equal((await command(worker,'cancel','cleaner-linked-cancel')).status,200);
 assert.equal((await doTask(worker,'complete')).code,'no-active-isolated-shift');
});
