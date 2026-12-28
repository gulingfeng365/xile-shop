import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {address} from '../../site/city2d-jobs.js';
import {createSyntheticNpcIdentityPilot} from './world63-occupation-identity-pilot.mjs';
import {dutyD1Scope as scope,openD1DutyPilot} from './world63-occupation-duty-d1.mjs';
import {create,act} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {clinicEvent,policeCaseEvent} from './world63-occupation-service-event.mjs';
const epochId='synthetic.pop.city2.v1',pilotId='trial-city2',map=expand(region(simulate(0)),0,()=>{}),worldMs=Date.UTC(2026,11,25,1),whoIndex=20,district='YD-XL-XLC-YX';
assert.equal(process.env.CITY_NATIONAL,'1');
// D1 prepared/bound asynchronous API over real SQLite. batch rolls back
// on any failed statement; no JavaScript emulation of SQL, no remote D1.
function d1(sqlite,hooks){
 const stmt=(sql,args=[])=>({
  bind:(...v)=>stmt(sql,v),
  first:async()=>{hooks.onStatement?.(sql);return sqlite.prepare(sql).get(...args)??null},
  all:async()=>{hooks.onStatement?.(sql);return {success:true,results:sqlite.prepare(sql).all(...args)}},
  raw:()=>sqlite.prepare(sql).all(...args)
 });
 return {prepare:sql=>stmt(sql),batch:async jobs=>{
  hooks.beforeBatch?.();sqlite.exec('BEGIN IMMEDIATE');
  try{const rows=jobs.map(j=>({success:true,results:j.raw()}));sqlite.exec('COMMIT');return rows}catch(e){sqlite.exec('ROLLBACK');throw e}
 }};
}
function fixture(t,{sector=4}={}){
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());sqlite.exec('PRAGMA foreign_keys=ON; CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL CHECK(mode=\'isolated-nonplayer-v1\'));');
 sqlite.exec(readFileSync(new URL('./world63-occupation-duty-d1.sql',import.meta.url),'utf8'));
 sqlite.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(pilotId,epochId,'isolated-nonplayer-v1');
 const i=sector*5,id='civic-'+i,room=address(0,sector).id+':1',authorization='synthetic-npc-identity-only',civ=createSyntheticNpcIdentityPilot({authorization,epochId,worldVersion:20});
 t.after(()=>civ.close());const common={index:i,id,epochId,kind:'npc'};
 assert.ok(civ.enrollNpc({...common,source:'synthetic-fixture-npc',firmId:sector,sector,city:0,revision:7,workplaceDistrictId:district}).ok);
 assert.ok(civ.recordCivilEvidence({...common,source:'synthetic-independent-civil-register',proofId:'civil-proof',proofRevision:1,npcRevision:7,generation:3,homeDistrictId:district,homeCity:0,residenceSource:'synthetic-residence-register'}).ok);
 const value=civ.activate({authorization,epochId,index:i,proofId:'civil-proof',proofRevision:1,requestId:'activate',expectedVersion:20,expectedNpcRevision:7});
 assert.ok(value.ok,value.code);
 const civil=civ.read(i),h={scope,epochId,worldVersion:21,sceneRevision:9,worldMs,motionMs:1000,paused:false},hold={...h};
 sqlite.prepare('INSERT INTO pop_pilot_duty_head VALUES(?,?,?,?,?,?)').run(epochId,scope,h.worldVersion,h.sceneRevision,h.worldMs,h.motionMs);
 const subject={id,cid:civil.cid,generation:civil.generation},stamp=()=>({...h});
 const e={id:'pilot-firm:'+sector,revision:10,city:0,sector,firmId:sector,reservedSeats:5,roles:['base:0'],open:true,site:{city:0,sector,plotId:address(0,sector).id,floor:1},desk:{source:'mapped-default-service-point',room,position:[420,250]},shifts:[{startMinute:480,durationMinutes:480}]};
 const a={...subject,confirmed:true,active:true,qualificationVerified:true,identityRevision:civil.revision,assignmentId:'assignment:'+i,revision:11,employerId:e.id,employerRevision:e.revision,origin:'reserved-fixed-seat',roleKey:'base:0',city:0,sector,shiftGroup:0};
 const p={...subject,source:'authoritative-scene',city:0,room,position:[420,250]},ev={...subject,source:'protected-pilot-desk',assignmentId:a.assignmentId,assignmentRevision:a.revision,employerId:e.id,employerRevision:e.revision,shiftStart:worldMs-3600000,proofKey:'desk:'+i,city:0,room,position:[420,250]};
 const m={...subject,assignmentId:a.assignmentId,assignmentRevision:a.revision,source:'protected-scene-motion',receiptId:'motion:'+i,noTeleport:true,kind:'verified-interior-entry',city:0,room,position:[420,250]};
 let proof=null,event=null;
 const readers={readClock:async()=>h,readHead:async()=>h,readIdentity:async()=>({...civil,...stamp(),...subject,ok:true,blocked:[],principalKind:'npc'}),readAssignment:async()=>({...a,...stamp()}),readEmployer:async()=>({...e,...stamp()}),readPresence:async()=>({...p,...stamp(),sampleWorldMs:h.worldMs}),readCheckInEvidence:async()=>({...ev,...stamp(),performedAt:h.worldMs,movement:{...m,...stamp()}}),readServiceProof:async()=>proof,readServiceRecord:async()=>({...h,source:'service-owner',event})};
 const hooks={},db=d1(sqlite,hooks),opts={authorization:scope,scope,db,epochId,pilotId,map,readers};
 const adapter=openD1DutyPilot(opts);
 return {sqlite,civ,i,db,opts,adapter,readers,h,hold,a,e,p,ev,m,civil,subject,hooks,setService:(pr,en)=>{proof=pr;event=en}};
}
const count=(f,table)=>f.sqlite.prepare('SELECT count(*) AS n FROM '+table).get().n;

test('real SQLite D1 API: four fixed duties require durable independent desk movement; immutable check-in survives restart',async t=>{
 for(const sector of [1,4,5,8]){
  const f=fixture(t,{sector}),{adapter,i,p,m,civil}=f;
  assert.equal((await adapter.view(i)).ok,false);
  assert.ok((await adapter.bind(i)).ok);assert.equal((await adapter.bind(i)).replayed,true);
  assert.equal((await adapter.view(i)).state,'arrived-not-checked-in');
  p.room='street';assert.equal((await adapter.checkIn(i,'check')).ok,false);p.room=f.ev.room;
  m.noTeleport=false;assert.equal((await adapter.checkIn(i,'check')).code,'actual-desk-motion-unverified');m.noTeleport=true;
  const first=await adapter.checkIn(i,'check');assert.ok(first.ok,first.code);
  const restarted=openD1DutyPilot(f.opts),r=await restarted.view(i);assert.equal(r.state,'working');assert.equal(r.cid,civil.cid);assert.equal(r.generation,3);
  assert.equal((await restarted.checkIn(i,'check')).replayed,true);assert.equal((await restarted.checkIn(i,'duplicate-new-key')).ok,false);
  assert.equal(count(f,'pop_pilot_duty_binding'),1);assert.equal(count(f,'pop_pilot_duty_receipt'),1);
  const obs=await restarted.observations(i);assert.equal(obs.length,1);assert.equal(obs[0].completedShift,false);assert.equal(obs[0].payable,false);assert.equal(obs[0].confirmedOnDuty,false);assert.equal(obs[0].confirmedOnDutyAtCheckIn,true);
 }
});
test('D1 mode, authoritative generation, seat, scope and snapshot guards; stale and cross-pilot requests cannot write',async t=>{
 const f=fixture(t),{adapter,i,a,e,m,h,sqlite,opts}=f;
 assert.equal((await openD1DutyPilot({...opts,pilotId:'foreign'}).bind(i)).ok,false);
 assert.equal((await openD1DutyPilot({...opts,epochId:'synthetic.foreign'}).bind(i)).ok,false);
 for(const [obj,key,value] of [[a,'qualificationVerified',false],[a,'generation',2],[a,'roleKey','base:4'],[e,'reservedSeats',6],[e,'open',false]]){const old=obj[key];obj[key]=value;assert.equal((await adapter.bind(i)).ok,false);obj[key]=old;}
 assert.ok((await adapter.bind(i)).ok);
 const old=sqlite.prepare('SELECT world_version FROM pop_pilot_duty_head').get().world_version;
 f.hooks.beforeBatch=()=>sqlite.prepare('UPDATE pop_pilot_duty_head SET world_version=world_version+1').run();
 assert.equal((await adapter.checkIn(i,'raced')).ok,false);assert.equal(count(f,'pop_pilot_duty_receipt'),0);delete f.hooks.beforeBatch;
 assert.equal((await adapter.advanceHead()).ok,false);
 h.worldVersion=old+1;h.sceneRevision++;h.worldMs+=10;h.motionMs+=10;assert.ok((await adapter.advanceHead()).ok);
 assert.ok((await adapter.checkIn(i,'fresh')).ok);
 h.worldMs+=9*3600000;h.motionMs++;h.sceneRevision++;assert.ok((await adapter.advanceHead()).ok);
 assert.equal((await adapter.view(i)).state,'leaving-work');assert.equal((await adapter.checkIn(i,'fresh')).replayed,true);
 assert.equal((await adapter.checkIn(i,'new-shift-proof')).ok,false);sqlite.exec("UPDATE pop_pilot_meta SET pilot_id='other'");
 assert.equal((await adapter.view(i)).ok,false);assert.deepEqual(await adapter.observations(i),[]);
});
test('actual game clinic service + provider after check-in; dedupe service receipt, never imply pay or formal dispatch',async t=>{
 const f=fixture(t),{adapter,i,h,e,a,subject}=f;assert.ok((await adapter.bind(i)).ok);
 const s=create(h.worldMs),patient='isolated-patient',cmd={type:'clinic',firm:e.firmId,request:'clinical'};s.people[patient]={...newBlankPlayer(),health:50};s.firms[e.firmId].stock=3;
 const delta=act(s,patient,cmd,null,null);assert.equal(delta,-12);
 const ev=clinicEvent({command:JSON.stringify(cmd),request_id:cmd.request,world_ms:h.worldMs,version:h.worldVersion,delta,actor:patient},{id:e.id,city:0,sector:4,firmIndex:e.firmId,confirmed:true,receiptId:cmd.request,room:f.p.room});
 const proof={...h,...subject,source:'service-owner',principalKind:'npc',kind:'clinic',participation:'clinician',receiptId:'service:clinic:1',employerId:e.id,roleKey:a.roleKey,assignmentRevision:a.revision,employerRevision:e.revision,shiftStart:h.worldMs-3600000,reference:cmd.request,performedAt:h.worldMs};
 f.setService(proof,ev);assert.equal((await adapter.service(i,'clinic','receipt')).ok,false);
 assert.ok((await adapter.checkIn(i,'attendance')).ok);
 proof.generation--;assert.equal((await adapter.service(i,'clinic','receipt')).ok,false);proof.generation++;
 assert.ok((await adapter.service(i,'clinic','receipt')).ok);assert.equal((await adapter.service(i,'clinic','receipt')).replayed,true);
 assert.equal((await adapter.service(i,'clinic','another')).ok,false);assert.equal((await adapter.service(i,'clinic','attendance')).ok,false);
 assert.equal(count(f,'pop_pilot_duty_receipt'),2);const rows=await adapter.observations(i);assert.equal(rows.filter(x=>x.kind==='service').length,1);assert.ok(rows.every(x=>x.payable===false&&x.completedShift===false));
});
test('absence of private meta tables or no protected owner is not a fallback to official database',async t=>{
 const f=fixture(t),empty=new DatabaseSync(':memory:');t.after(()=>empty.close());
 assert.equal((await openD1DutyPilot({...f.opts,db:d1(empty,{})}).bind(f.i)).ok,false);
 assert.throws(()=>openD1DutyPilot({...f.opts,epochId:'formal'}));
 assert.throws(()=>openD1DutyPilot({...f.opts,readers:{}}));
});
test('actual field response after same-shift check-in: departure does not falsely mark NPC at the desk; old player key cannot become an NPC',async t=>{
 const f=fixture(t,{sector:1}),{adapter,i,subject,h,e,a,p}=f;
 assert.ok((await adapter.bind(i)).ok);
 const dispatchAt=h.worldMs+10,arrivedAt=h.worldMs+800;
 const call={number:17,at:dispatchAt-10,location:{room:'street',x:7891266,y:8347894},dispatch:{actor:subject.id,actorScope:[subject.generation,subject.cid],principalKind:'npc',dispatchAt,departedAt:dispatchAt+10,arrivedAt,until:arrivedAt+10000}};
 assert.ok((await adapter.checkIn(i,'start')).ok);
 h.worldMs=arrivedAt;h.motionMs+=800;h.sceneRevision++;p.room='street';p.position=[call.location.x,call.location.y];assert.ok((await adapter.advanceHead()).ok);assert.equal((await adapter.view(i)).confirmedOnDuty,false);
 const proof={...h,...subject,source:'service-owner',principalKind:'npc',kind:'police-case',participation:'responder',receiptId:'field:1',employerId:e.id,roleKey:a.roleKey,assignmentRevision:a.revision,employerRevision:e.revision,shiftStart:Date.UTC(2026,11,25,0),reference:'case:0:17:'+call.at,performedAt:arrivedAt,reachedAt:arrivedAt,verifiedAtScene:true};
 const real=policeCaseEvent(call,e,h.worldMs);assert.ok(real);
 f.setService(proof,policeCaseEvent({...call,dispatch:{...call.dispatch,principalKind:undefined}},e,h.worldMs));assert.equal((await adapter.service(i,'police-case','respond')).ok,false);
 f.setService(proof,real);assert.ok((await adapter.service(i,'police-case','respond')).ok);
 assert.equal(count(f,'pop_pilot_duty_receipt'),2);assert.equal((await adapter.view(i)).confirmedOnDuty,false);assert.ok((await adapter.observations(i)).every(r=>r.payable===false));
});
test('mixed official and pilot marker tables are refused even with the correct private marker',async t=>{
 const f=fixture(t);for(const name of ['society_world','society_entities','society_receipts','Users','bank_accounts','Sessions']){
  f.sqlite.exec('CREATE TABLE '+name+'(id TEXT)');
  assert.equal((await f.adapter.bind(f.i)).ok,false);assert.equal((await f.adapter.advanceHead()).ok,false);
  f.sqlite.exec('DROP TABLE '+name);
 }
 assert.ok((await f.adapter.bind(f.i)).ok);
 f.hooks.beforeBatch=()=>f.sqlite.exec('CREATE TABLE society_world(id TEXT)');
 assert.equal((await f.adapter.checkIn(f.i,'mixed-race')).ok,false);assert.equal(count(f,'pop_pilot_duty_receipt'),0);
});
// Both protected readers may issue the same live JavaScript object. A second
// source update must not rewrite the first observed frame by reference.
test('mutable clock and independent scene head must agree before advancing a private fixed-seat frame',async t=>{
 for(const field of ['worldVersion','sceneRevision','worldMs','motionMs']){
  const f=fixture(t),{i,h,opts,sqlite}=f;
  const head=()=>sqlite.prepare('SELECT * FROM pop_pilot_duty_head').get();
  const previous=head();let race=true;
  const readers={...opts.readers,readClock:async()=>h,readHead:async()=>{
   if(race){race=false;h[field]++;}return h;
  }};
  const adapter=openD1DutyPilot({...opts,readers});
  const rejected=await adapter.advanceHead();
  assert.equal(rejected.ok,false,'mutated '+field+' cannot mint a mixed head');
  assert.equal(rejected.code,'clock-or-scene-unverified');
  assert.deepEqual(head(),previous,'rejection retains the exact persisted frame');
  assert.equal(count(f,'pop_pilot_duty_binding'),0);assert.equal(count(f,'pop_pilot_duty_receipt'),0);
  // A new independent observation of the now stable frame remains legitimate.
  assert.ok((await adapter.advanceHead()).ok);
  assert.ok((await adapter.bind(i)).ok);
  assert.ok((await adapter.checkIn(i,'stable-'+field)).ok);
  assert.equal((await adapter.checkIn(i,'stable-'+field)).replayed,true);
  assert.equal(count(f,'pop_pilot_duty_binding'),1);assert.equal(count(f,'pop_pilot_duty_receipt'),1);
  const view=await adapter.view(i);assert.equal(view.formal,false);
  assert.equal(view.payable,false);assert.equal(view.dispatchEligible,false);
 }
});
