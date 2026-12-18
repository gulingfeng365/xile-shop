import assert from 'node:assert/strict';
import test from 'node:test';
import {act,create,view} from './model.mjs';
import {contestAct} from './contests.mjs';
import {applyContestPressure,formalConflictTarget} from './world63-npc-conflicts.mjs';
import {publicCases} from './statutes.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';
import {sport} from '../../site/city2d-sport.js';

const spot={room:'district-0-6:1',x:400,y:260,alias:'fixture-sender-alias'};
const athlete={fitness:95,energy:100,health:100};
const confirmed={enabled:true,epoch:0};
const check=(ok,message)=>assert.ok(ok,message);
function fixture(){
 const s=create(0);
 act(s,'player',{type:'stride',run:false});
 act(s,'observer',{type:'stride',run:false});
 const p=s.people.player;
 Object.assign(p,athlete,{vitals:{natural:0}});
 const npc=s.npcs[30];Object.assign(npc,{fitness:14,energy:70,health:100,vitals:{natural:18}});
 return {s,p,npc,firm:s.firms[6]};
}
const attempt=(f,kind,key='fictional-id-0001',eligible=confirmed)=>contestAct(f.s,f.p,
 {type:'compete',kind,npc:30,request:key},check,(_world,message)=>f.log=message,()=>.99,spot,'player',eligible);

test('formal scene checks use a current known NPC, then absorb on shield and expose only a neutral case cue',()=>{
 const f=fixture();
 assert.ok(formalConflictTarget(f.s,spot,30,0));
 const outcome=attempt(f,'scuffle');
 assert.match(outcome,/街区冲突已记录/);
 assert.equal(f.npc.health,100);assert.equal(f.npc.vitals.natural,0);
 assert.equal(f.p.health,95);
 assert.equal(f.p.contests[0].injury,'minor');
 assert.equal(f.p.contests[0].otherInjury,'none');
 assert.equal(f.s.legalEvents.length,1);assert.equal(f.s.legalEvents[0].law,'streetScuffle');
 const publicScene=publicCases(f.s,{...spot,alias:'fictional-observer'},195);
 assert.equal(publicScene.length,1);assert.equal(publicScene[0].detail,'街区发生肢体冲突');
 for(const key of ['actor','witness','target','npc'])assert.equal(Object.hasOwn(publicScene[0],key),false);
 assert.doesNotMatch(f.log,/player|fict|沈|周|唐/);
 assert.equal(attempt(f,'scuffle'),outcome);
 assert.equal(f.s.legalEvents.length,1);assert.equal(f.p.health,95);
 const reduced=applyContestPressure({health:4,vitals:{natural:0}},18);
 assert.equal(reduced.health,1);assert.equal(reduced.injury,'requires-care');
});
test('an actually present and eligible NPC retail parcel moves one real inventory unit, not money',()=>{
 const f=fixture(),old=f.firm.stock;
 const outcome=attempt(f,'seize');
 assert.match(outcome,/实际库存/);
 assert.equal(f.firm.stock,old-1);assert.equal(f.p.bag[6],1);
 const number=f.p.disputed.number,evidence=f.p.disputed.evidence;
 assert.equal(f.s.legalEvents.length,1);assert.equal(f.s.legalEvents[0].number,evidence);
 assert.equal(attempt(f,'seize'),outcome);
 assert.equal(f.firm.stock,old-1);assert.equal(f.p.bag[6],1);
 contestAct(f.s,f.p,{type:'returnParcel',number},check,()=>{},()=>0,spot,'player',confirmed);
 assert.equal(f.firm.stock,old);assert.equal(f.p.bag[6],0);
 assert.equal(f.s.legalEvents[0].propertyReturnedAt,0);
});
test('failed or missing NPC property and every player-owned company leave balances and inventory alone',()=>{
 for(const patch of [{owner:'observer'},{privateOwner:'observer'},{stock:0}]){
  const f=fixture();Object.assign(f.firm,patch);const stock=f.firm.stock;
  assert.match(attempt(f,'seize'),/未转移/);
  assert.equal(f.firm.stock,stock);assert.equal(f.p.bag[6]??0,0);assert.equal(f.s.legalEvents?.length??0,0);
  assert.equal(f.p.contests[0].noticeOnly,true);
 }
 const f=fixture(),stock=f.firm.stock;
 Object.assign(f.p,{fitness:12,health:45});Object.assign(f.npc,{fitness:95,health:100});
 const result=contestAct(f.s,f.p,{type:'compete',kind:'seize',npc:30},check,()=>{},()=>0,spot,'player',confirmed);
 assert.match(result,/未成功/);assert.equal(f.firm.stock,stock);assert.equal(f.p.bag[6]??0,0);
});
test('the formal command router refuses protected, missing and unverified actors before any state effect',()=>{
 const f=fixture();f.npc.pregnant=true;
 const command={type:'compete',kind:'scuffle',npc:30,request:'fixture-act-aaaa'};
 assert.throws(()=>act(f.s,'player',command,null,spot,[],world63LifePolicy,null,null,true,0),/在场且不受保护/);
 delete f.npc.pregnant;
 assert.throws(()=>act(f.s,'player',command,null,spot,[],world63LifePolicy,null,null,true,null),/在场且不受保护/);
 assert.throws(()=>act(f.s,'player',{...command,npc:179},null,spot,[],world63LifePolicy,null,null,true,0),/在场且不受保护/);
 assert.equal(f.s.legalEvents?.length??0,0);
 assert.equal(f.p.health,100);assert.equal(f.npc.health,100);
 assert.deepEqual(view(f.s,'observer',[0]).legalEvents,[]);
});
test('the existing game action menu hides both conflict actions for protected subjects',()=>{
 const old=globalThis.document;
 globalThis.document={createElement:()=>({}),body:{classList:{add(){},remove(){}}}};
 try{
  const children=[{},{},{buttons:[],replaceChildren(){this.buttons=[]},append(b){this.buttons.push(b)}}];
  const ui=sport({children},()=>{},()=>{}, {formal:true});
  const open=age=>{ui.open({id:'civic-30',name:'街坊',job:'店员',avatar:{age}},'conflict');
   return children[2].buttons.map(b=>b.textContent)};
  assert.deepEqual(open(12),['离开']);assert.deepEqual(open(64),['离开']);
  assert.equal(open(31).length,3);
 } finally {if(old)globalThis.document=old;else delete globalThis.document}
});

test('formal Worker commits and reloads one encounter, one neutral report, no debit, and replays both requests',async()=>{
 const {guest,sandbox}=await import('./preview.mjs');
 const {readState,writeState}=await import('./storage.mjs');
 const {world63OwnerEntry}=await import('./world63-owner-entry.mjs');
 const local=sandbox(),clock={worldMs:0,motionMs:0,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',revision:1};
 Object.assign(local,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:async()=>Response.json(clock)}});
 try{
  const [actor,witness]=await Promise.all([guest(local.db),guest(local.db)]);
  const {s}=fixture();s.people[actor.id]=s.people.player;s.people[witness.id]=s.people.observer;
  delete s.people.player;delete s.people.observer;
  await local.XILE_DB.batch([local.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
   .bind('','national-initial-world.formal.v1','initial-national-world',0,1,0),...writeState(local.XILE_DB,s,1)]);
  const route=world63OwnerEntry({}),origin='https://virtual-world-fixture.invalid',url='/api/world/world63/society';
  const send=(person,path,body)=>route.fetch(new Request(origin+path,{method:body?'POST':'GET',headers:{
    Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',
    ...(person?{Cookie:'__Host-xile_session='+person.token}:{})},...(body?{body:JSON.stringify(body)}:{})}),local);
  for(const p of [actor,witness])assert.equal((await send(p,url+'/presence',spot)).status,200);
  const issue={type:'compete',kind:'scuffle',npc:30,request:'fixture-conflict-0001'};
  assert.equal((await send(null,url,issue)).status,401);
  const first=await send(actor,url,issue);
  assert.equal(first.status,200,first.ok?'':JSON.stringify(await first.json()));
  const firstState=await readState(local.XILE_DB);
  assert.equal(firstState.state.legalEvents.length,1);
  assert.equal(firstState.state.people[actor.id].contests[0].npc,30);
  assert.equal((await (await send(actor,url,issue)).json()).replay,true);
  const afterRetry=await readState(local.XILE_DB);
  assert.equal(afterRetry.version,firstState.version);
  assert.equal(afterRetry.state.legalEvents.length,1);
  const list=await (await send(witness,url+'?feed=police')).json();
  const number=firstState.state.legalEvents[0].number;
  assert.deepEqual(list.reports.map(x=>x.number),[number]);
  assert.equal(Object.hasOwn(list.reports[0],'actor'),false);
  const report={type:'legal',op:'report',number,request:'fixture-observation-0001'};
  assert.equal((await send(witness,url,report)).status,200);
  assert.equal((await (await send(witness,url,report)).json()).replay,true);
  const saved=await readState(local.XILE_DB);
  assert.equal(saved.state.people[actor.id].armory.case.offences.length,1);
  for(const [p,id] of [[actor,issue.request],[witness,report.request]]) {
   const receipt=local.db.prepare('SELECT delta FROM society_receipts WHERE actor=? AND request_id=?').get(p.id,id);
   assert.equal(receipt.delta,0);
  }
 }finally{local.db.close()}
});
