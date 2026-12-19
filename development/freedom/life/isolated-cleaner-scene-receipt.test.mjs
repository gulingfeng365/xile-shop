import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import {world63OwnerEntry} from '../../society/world63-owner-entry.mjs';
import {create} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {cleanerFirm,cleanerRole,cleanerLobbyRoom,shiftMs} from '../../../site/city2d-jobs.js';
import {cleanerLobbyStain as marker} from '../../../tools/cleaner-lobby-work-order-fixture.mjs';
import {isolatedCleanerSceneReceipt} from '../../../tools/cleaner-scene-receipt.mjs';

import {createManagedCleanerDayjob,cleanerDayjobPath} from '../../../tools/managed-cleaner-dayjob.mjs';
import {cleanerDayjobMenu} from '../../../site/city2d-everyday.js';

test('recover only the authentic same-subject cleaner scene receipt, never a paid or completed official work shift',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const [janitor,visitor]=await Promise.all([guest(env.db,100),guest(env.db,90)]);
 const c={worldMs:shiftMs*1000+500,motionMs:0,paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'};
 env.WORLD_CLOCK.fetch=()=>Response.json(c);
 const mem={...env,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1'};
 const initial=create(c.worldMs);
 initial.people[janitor.id]={...newBlankPlayer(),generation:2};
 initial.people[visitor.id]=newBlankPlayer();
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(c.worldMs);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(initial));
 const origin='https://isolated-cleaner-proof.invalid', app=world63OwnerEntry({});
 async function send(who,body,suffix=''){
  const r=await app.fetch(new Request(origin+'/api/world/world63/society'+suffix,{
   ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
   headers:{origin,'content-type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+who.token}
  }),mem);return {status:r.status,data:await r.json()}
 }
 async function ok(...x){const q=await send(...x);assert.equal(q.status,200,JSON.stringify(q.data));return q.data}
 const position=(who,room=cleanerLobbyRoom)=>ok(who,{room,x:marker.x,y:marker.y,vehicle:false},'/presence');
 const key='isolated-link-original-start';
 const proof=()=>isolatedCleanerSceneReceipt(env,{actor:janitor.id,managed:true});
 assert.throws(()=>isolatedCleanerSceneReceipt({...env,SOCIETY:'enabled'},{actor:janitor.id,managed:true}),/Managed in-memory/);
 const before=await ok(janitor),door=proof();
 const review=createManagedCleanerDayjob(env,{database:':memory:',managed:true,receiptReview:true});
 const defaultOff=createManagedCleanerDayjob(env,{database:':memory:',managed:true});
 const get=(who,adapter=review,suffix='')=>adapter.fetch(new Request(origin+cleanerDayjobPath+suffix,{
  headers:who?{Cookie:'trial_id='+who.token}:{}
 }));
 const total=()=>env.db.prepare('SELECT total_changes() n').get().n;
 const priorGet=total();
 assert.equal((await (await get(janitor)).json()).sceneCompletion,undefined);
 assert.equal(total(),priorGet);
 assert.equal(env.db.prepare("SELECT 1 FROM sqlite_master WHERE name='isolated_cleaner_scene_receipt'").get(),undefined);
 assert.equal((await door.step('complete')).code,'no-certified-active-shift');
 await ok(janitor,{type:'apply',firm:cleanerFirm,role:cleanerRole,request:'isolated-link-original-apply'});
 assert.equal((await send(janitor,{type:'start',request:'isolated-start-too-far'})).status,409);
 await position(janitor);
 await ok(janitor,{type:'start',request:key});
 const started=env.db.prepare('SELECT version,world_ms,delta FROM society_receipts WHERE actor=? AND request_id=?').get(janitor.id,key);
 assert.equal(started.delta,0);
 await position(visitor);
 const visitorGate=isolatedCleanerSceneReceipt(env,{actor:visitor.id,managed:true});
 assert.equal((await visitorGate.sample()).code,'no-certified-active-shift');
 await position(janitor,'street');
 assert.equal((await door.step('claim')).code,'scene-not-current');
 await position(janitor);
 assert.equal((await door.sample()).ok,true);
 assert.equal((await door.step('claim')).ok,true);
 assert.equal((await door.step('complete')).code,'cleaning-in-progress');
 for(let i=0;i<4;i++){c.worldMs+=5000;c.motionMs+=3333;await position(janitor);assert.equal((await door.sample()).ok,true)}
 const done=await door.step('complete');
 assert.equal(done.ok,true,JSON.stringify(done));assert.equal(done.replay,false);
 assert.deepEqual([done.receipt.subject,done.receipt.generation,done.receipt.firm,done.receipt.role,done.receipt.room,
  done.receipt.target,done.receipt.startRequest,done.receipt.startVersion,done.receipt.completedAt],
 [janitor.id,2,cleanerFirm,cleanerRole,cleanerLobbyRoom,marker.id,key,started.version,c.worldMs]);
 const prior=total(),reply=await get(janitor);
 assert.equal(reply.status,200);assert.equal(reply.headers.get('cache-control'),'no-store');
 const projected=await reply.json();
 assert.deepEqual(projected.sceneCompletion,{status:'complete',completedAt:c.worldMs});
 assert.equal(projected.phase,'on-shift');assert.equal(projected.paid,undefined);
 assert.equal((await (await get(visitor)).json()).sceneCompletion,undefined);
 assert.equal((await (await get(janitor,defaultOff)).json()).sceneCompletion,undefined);
 assert.equal((await get(undefined)).status,401);
 assert.equal((await get(visitor,review,'?subject='+janitor.id)).status,404);
 assert.equal(total(),prior);
 const screen=async who=>{
  const lines=[],buttons=[],choices={contains(b){return buttons.includes(b)},append(...b){buttons.push(...b)}};
  await cleanerDayjobMenu({menu(title,note){lines.push(note);buttons.length=0},choices,body:{},modal:{open:true},
   button(label,onClick){return {label,onClick}},back(){},request:()=>get(who)});
  return {lines,buttons};
 };
 const own=await screen(janitor),other=await screen(visitor);
 assert.match(own.lines.at(-1),/本班门厅清理已核实.*不代表工资已发/);
 assert.deepEqual(own.buttons.map(b=>b.label),['返回城市兼职']);
 assert.doesNotMatch(other.lines.at(-1),/本班门厅清理已核实/);
 assert.equal(total(),prior);
 const reopened=await proof().step('complete');
 assert.equal(reopened.replay,true);
 assert.deepEqual(reopened.receipt,done.receipt);
 assert.equal((await visitorGate.step('complete')).ok,false);
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM isolated_cleaner_scene_receipt').get().n,1);
 const after=await ok(janitor);
 assert.equal(after.me.work.done,false);assert.equal(after.me.work.escrow,undefined);
 assert.equal(after.account.deposit,before.account.deposit);
 assert.equal(after.firms[cleanerFirm].cash,before.firms[cleanerFirm].cash);
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND delta<>0').get(janitor.id).n,0);
 await ok(janitor,{type:'cancel',request:'isolated-link-original-cancel'});
 assert.equal((await (await get(janitor)).json()).sceneCompletion,undefined);
 assert.equal((await proof().step('complete')).code,'no-certified-active-shift');
});
