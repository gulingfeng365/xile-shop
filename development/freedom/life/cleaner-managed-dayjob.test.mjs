import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {cleanerFirm,cleanerLobbyRoom,shiftMs} from '../../../site/city2d-jobs.js';
import {cleanerDayjobMenu} from '../../../site/city2d-everyday.js';
import {createManagedCleanerDayjob,cleanerDayjobPath} from '../../../tools/managed-cleaner-dayjob.mjs';
import {cleanerLobbyStain as stain} from '../../../tools/cleaner-lobby-work-order-fixture.mjs';

test('City dayjob UI uses the original lobby duty and pays the existing bank receipt only once',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const [actor,other]=await Promise.all([guest(env.db,100),guest(env.db,100)]);
 const clock={worldMs:shiftMs*1000+500,motionMs:0,paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'};
 env.WORLD_CLOCK.fetch=()=>Response.json(clock);
 env.WORLD63_DUAL_PHASE='isolated-v1';
 assert.throws(()=>createManagedCleanerDayjob(env,{database:'real.sqlite',managed:true}),/memory-only/);
 const app=createManagedCleanerDayjob(env,{database:':memory:',managed:true});
 await app.initializeGuest(actor.id);await app.initializeGuest(other.id);
 const source=readFileSync(new URL('../../../site/city2d-everyday.js',import.meta.url),'utf8');
 assert.match(source,/section==='job'[\s\S]+data-cleaner-dayjob-memory-preview[\s\S]+保洁员 · 门厅清理（隔离）/);
 const host='https://preview-cleaner-test.invalid';
 const req=(who,path,body)=>new Request(host+path,{method:body?'POST':'GET',
  headers:{origin:host,'content-type':'application/json',cookie:'trial_id='+who.token},
  ...(body?{body:JSON.stringify(body)}:{})});
 const action=(who,op)=>app.fetch(req(who,cleanerDayjobPath,op?{op}:null));
 const place=async(who,room)=>{
  const r=await worker.fetch(req(who,'/api/world/society/presence',{room,x:stain.x,y:stain.y,vehicle:false}),env);
  assert.equal(r.status,200,await r.text())
 };
 const body={},modal={open:true};
 const choices={children:[],append(b){this.children.push(b)},contains(b){return this.children.includes(b)}};
 const menu=(_title,info)=>{body.textContent=info;choices.children=[];modal.open=true};
 const button=(label,click)=>({label,click});
 const find=text=>choices.children.find(b=>b.label===text);
 const show=()=>cleanerDayjobMenu({menu,choices,body,modal,button,back(){},findCleaner(){},request:x=>action(actor,x)});
 const paid=()=>env.db.prepare("SELECT deposit FROM bank_accounts WHERE user_id=?").get(actor.id).deposit;
 assert.equal((await action(other,'pay')).status,409);
 await show();await find('应聘保洁员').click();
 assert.ok(find('在找地点中查看营造社'));
 assert.equal((await action(actor,'start')).status,409);
 await place(actor,cleanerLobbyRoom);
 await show();await find('在门厅接班').click();
 assert.equal((await app.fetch(req(actor,cleanerDayjobPath,{op:'complete',room:'fake'}))).status,400);
 assert.equal((await action(other,'claim')).status,409);
 await find('领取污渍清理').click();
 assert.equal((await action(actor,'complete')).status,409);
 for(let i=1;i<=4;i++){
  clock.worldMs+=5000;clock.motionMs+=3334;
  await place(actor,cleanerLobbyRoom);
  assert.equal((await action(actor,'pulse')).status,200);
 }
 await find('确认清除污渍').click();
 assert.match(body.textContent,/门厅已清理.*单位已留存工资/);
 assert.equal(paid(),100,'task completion reserves existing firm escrow, not pay');
 assert.equal((await action(actor,'pay')).status,409);
 assert.equal((await action(actor,'complete')).status,409);
 assert.equal((await (await action(actor)).json()).marker.visible,false);
 // Test-only clock, normal original pulse receipts, no modification to
 // payroll records or elapsed counters.
 for(let i=0;i<30;i++){
  clock.worldMs+=500000;clock.motionMs+=333334;
  await place(actor,cleanerLobbyRoom);
  const p=await action(actor,'pulse');assert.equal(p.status,200,await p.text());
 }
 await show();
 const pay=find('结算本班工资');assert.ok(pay);
 await pay.click();
 assert.match(body.textContent,/本班工资已入账：\d+ 联邦币/);
 const latest=await (await action(actor)).json();
 assert.equal(latest.phase,'paid');assert.equal(paid(),100+latest.paid);
 assert.equal((await action(actor,'pay')).status,200);
 assert.equal(paid(),100+latest.paid);
 assert.deepEqual(env.db.prepare("SELECT delta FROM society_receipts WHERE actor=? AND delta>0").all(actor.id).map(r=>r.delta),[latest.paid]);
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='duty'").get(actor.id).n,1);
 env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',2) WHERE kind='people' AND entity_id=?").run(actor.id);
 const nextLife=await (await action(actor)).json();
 assert.notEqual(nextLife.phase,'paid');assert.equal(nextLife.paid,undefined);
 assert.equal((await action(actor,'pay')).status,409);
 assert.equal(paid(),100+latest.paid);
});
