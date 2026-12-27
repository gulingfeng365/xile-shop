import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createD1OccupationWorkOwner,workD1Scope} from './world63-occupation-work-d1.mjs';
import {createD1OccupationEconomy,initializeD1OccupationPilot} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope as scope,popPilotMode} from './world63-occupation-economy-contract.mjs';
import {payrollEvidenceScope,confirmIsolatedFullShift} from './world63-occupation-payroll-evidence.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {shiftMs,jobAt} from '../../site/city2d-jobs.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const sql=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const plan=occupationCapacityPlan(),city=0,sector=4,districtId=plan.cities[city].occupations[0].districts[0].id;
const base=populationGroup(plan,city,districtId),group=populationGroup(plan,city,districtId,
 {minor:0,retired:0,unemployed:1,otherInactive:0,unclassified:base.counts.unclassified-1});
const pilotId='work-verification',epoch='synthetic.test-work-owner',serverPrincipal='private-test-pilot',
 localId='local-candidate-1',cid='npc-pilot:work-verification:case1',generation=1,assignmentId='assignment-a',
 employerId='pilot:work:clinic',roleKey='base:0',actorIndex=4000,identityRevision=1,assignmentRevision=1,
 employerContractRevision=1,arrivalReceipt='arrived-via-physical-path',checkInReceipt='checked-at-the-physical-desk',
 shiftId='held-one-shift',startMs=Date.UTC(2026,11,25),endMs=startMs+shiftMs;
const desk={source:'mapped-default-service-point',room:'district-0-4:1',position:[420,250]};
const tag={scope,formal:false},wage=jobAt({sector},0).pay,options={requestedScope:scope,pilotId,epoch,serverPrincipal,plan};
function adapter(db){
 const prep=(sql,args=[])=>({
  bind(...a){return prep(sql,a)},
  async first(){return db.prepare(sql).get(...args)??null},
  async all(){return {results:db.prepare(sql).all(...args)}},
  _run(){return {success:true,meta:{changes:db.prepare(sql).run(...args).changes}}},
  async run(){return this._run()}
 });
 return {prepare:prep,batch:async stmts=>{
  db.exec('BEGIN IMMEDIATE');try{const out=stmts.map(q=>q._run());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}
 }};
}
const n=(db,table)=>db.prepare('SELECT count(*) n FROM '+table).get().n;
async function fixture(t,{beforePermit}={}){
 const sqlite=new DatabaseSync(':memory:'),d1=adapter(sqlite),funding={kind:'appropriation',approved:true,isolated:true,
  sourceRef:'test-only-clinic-budget',amount:50};
 t.after(()=>sqlite.close());
 // Controlled counterparts of the published identity, owner and duty tables.
 // The economy and work table/query/trigger code under test are unmodified.
 sqlite.exec(`CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL);
 CREATE TABLE pop_pilot_identity_employable(pilot_id TEXT,epoch TEXT,local_id TEXT,actor_index INTEGER,
  cid TEXT,generation INTEGER,revision INTEGER,city INTEGER,district_id TEXT,active INTEGER,formal INTEGER);
 CREATE TABLE pop_pilot_scene_state(pilot_id TEXT,epoch TEXT,local_id TEXT,actor_index INTEGER,cid TEXT,generation INTEGER,
  seq INTEGER,body TEXT);
 CREATE TABLE pop_pilot_scene_receipts(pilot_id TEXT,epoch TEXT,request_id TEXT,local_id TEXT,actor_index INTEGER,cid TEXT,
  generation INTEGER,identity_rev INTEGER,expected_seq INTEGER,op TEXT,body TEXT,expected_ms INTEGER,next_ms INTEGER,next_motion INTEGER);
 CREATE TABLE pop_pilot_duty_head(epoch_id TEXT PRIMARY KEY,scope TEXT,world_version INTEGER,scene_rev INTEGER,world_ms INTEGER,motion_ms INTEGER);
 CREATE TABLE pop_pilot_duty_binding(epoch_id TEXT,actor_index INTEGER,cid TEXT,generation INTEGER,identity_rev INTEGER,
  assignment_id TEXT,assignment_rev INTEGER,employer_id TEXT,employer_rev INTEGER,role_key TEXT,origin TEXT,shift_group INTEGER);
 CREATE TABLE pop_pilot_duty_receipt(epoch_id TEXT,request_id TEXT,actor_index INTEGER,cid TEXT,generation INTEGER,assignment_id TEXT,
  assignment_rev INTEGER,employer_id TEXT,employer_rev INTEGER,role_key TEXT,shift_start INTEGER,
  kind TEXT,reference_key TEXT,proof_key TEXT,performed_at INTEGER);`);
 sqlite.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(pilotId,epoch,popPilotMode);
 sqlite.prepare('INSERT INTO pop_pilot_identity_employable VALUES(?,?,?,?,?,?,?,?,?,1,0)')
  .run(pilotId,epoch,localId,actorIndex,cid,generation,identityRevision,city,districtId);
 sqlite.prepare('INSERT INTO pop_pilot_duty_head VALUES(?,?,?,?,?,?)')
  .run(epoch,'private-pop-duty-d1-v1',10,20,startMs,400);
 sqlite.exec(sql('./world63-occupation-economy-pilot.sql'));
 sqlite.exec(sql('./world63-occupation-work-pilot.sql'));
 const seed={...tag,epoch,groups:[group],
  employers:[{...tag,existing:true,id:employerId,city,districtId,sector,revision:1,open:true,hiring:true,capacity:1,
   institution:'public',funding,roles:[{key:roleKey,capacity:1,verifiedIncumbents:0,wagePerShift:wage,currency:'联邦币',
    requiredService:'clinic'}],shifts:[{startMinute:480,durationMinutes:shiftMs/60000}],desk,
   worksite:{city,sector,plotId:'district-0-4',floor:1}}],
  members:[{...tag,localId,cid,generation,identityRevision,wallet:'synthetic-payee'}],
  wallets:[{...tag,id:'synthetic-payee',balance:0}]};
 assert.ok((await initializeD1OccupationPilot(d1,{...options,seed})).ok);
 const approvals=new Map(),clock=()=>sqlite.prepare('SELECT * FROM pop_pilot_duty_head').get();
 const economy=createD1OccupationEconomy(d1,{...options,readAuthority:k=>approvals.get(k),readClock:()=>({
  scope,epoch,paused:false,worldMs:clock().world_ms})});
 const approve=(kind,label,intent,p={})=>{
  const authorityId='permit:'+label, requestId='req:'+label,q={principal:serverPrincipal,...intent};
  approvals.set(authorityId,{scope,epoch,kind,id:authorityId,approved:true,intent:q,...p});
  return {...q,authorityId,requestId};
 };
 const hire=approve('transition','hire',{city,districtId,expectedGroupRevision:0,from:'unemployed',to:'employed:4',count:1,
   source:null,target:{employerId,roleKey,expectedRevision:1},
   named:{localId,cid,generation,expectedIdentityRevision:identityRevision,assignmentId}},
  {eligibilityVerified:true,qualificationVerified:true,materializedInSource:0,assignmentAuthorized:true});
 assert.ok((await economy.applyTransition(hire)).ok);
 const h={epoch,shiftId,assignmentId,cid,generation,employerId,employerContractRevision,roleKey,startMs,endMs};
 const start=approve('reserve','start',{assignmentId,shiftId,startMs,endMs,expectedEmployerRevision:2},{
  attendance:{...h,scope:payrollEvidenceScope,source:'isolated-employer-attendance',kind:'confirmed-shift-start',
   checkedInAt:startMs,confirmedOnDuty:true,scheduledOnly:false}});
 assert.equal((await economy.reserveShift(start)).held,wage);
 const scene={phase:'arrived',seq:9,identityRevision,assignmentId,assignmentRevision,employerId,employerRevision:1,
  roleKey,room:desk.room,position:desk.position,walked:1900,crossedDoors:2,lastReceipt:arrivalReceipt};
 sqlite.prepare('INSERT INTO pop_pilot_scene_state VALUES(?,?,?,?,?,?,?,?)')
  .run(pilotId,epoch,localId,actorIndex,cid,generation,scene.seq,JSON.stringify(scene));
 sqlite.prepare('INSERT INTO pop_pilot_scene_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(pilotId,epoch,arrivalReceipt,localId,actorIndex,cid,generation,identityRevision,scene.seq-1,'advance-commute',
    JSON.stringify(scene),startMs-16000,startMs-8000,400);
 sqlite.prepare('INSERT INTO pop_pilot_duty_binding VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(epoch,actorIndex,cid,generation,identityRevision,assignmentId,assignmentRevision,employerId,1,roleKey,'authorized-local-placement',0);
 function recordService(kind,req,pos='clinic:example',who=cid){
  sqlite.prepare('INSERT INTO pop_pilot_duty_receipt VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epoch,req,actorIndex,
   who,generation,assignmentId,assignmentRevision,employerId,1,roleKey,startMs,kind,pos,'proof:'+req,clock().world_ms);
 }
 recordService('checkin',checkInReceipt,'desk');
 const optionsWork={requestedScope:workD1Scope,pilotId,epoch,serverPrincipal,
   clockMode:'approved-isolated-test-clock',readStepPermit:async(id,intent)=>{
   await beforePermit?.(sqlite);
   return {scope:workD1Scope,id,approved:true,clockMode:'approved-isolated-test-clock',intent};
 }};
 const work=createD1OccupationWorkOwner(d1,optionsWork);
 const request=i=>({localId,shiftId,principal:serverPrincipal,authorityId:'work-permit:'+i,requestId:'work:'+i});
 const read=()=>work.readCompletedWork({principal:serverPrincipal,localId,shiftId});
 const body=()=>JSON.parse(sqlite.prepare('SELECT body FROM pop_pilot_economy_head').get().body);
 return {sqlite,d1,economy,work,request,read,body,recordService,clock,approve,optionsWork};
}

test('D1 needs mapped durable movement + actual check-in + authorized clock; browser arguments and replay cannot add time or wages',async t=>{
 const f=await fixture(t);
 const c=f.request(1),first=f.clock();
 const noPermit=createD1OccupationWorkOwner(f.d1,{...f.optionsWork,readStepPermit:()=>null});
 assert.equal((await noPermit.advanceWork(c)).reason,'work-step-not-authorized');
 assert.equal((await f.work.advanceWork({...c,principal:'client'})).reason,'invalid-server-work-command');
 f.sqlite.prepare('UPDATE pop_pilot_scene_receipts SET body=json_set(body,?,?)').run('$.phase','travelling');
 assert.equal((await f.work.advanceWork(c)).reason,'protected-desk-or-hold-unavailable');
 f.sqlite.prepare('UPDATE pop_pilot_scene_receipts SET body=json_set(body,?,?)').run('$.phase','arrived');
 f.sqlite.prepare("UPDATE pop_pilot_duty_receipt SET shift_start=shift_start+1 WHERE kind='checkin'").run();
 assert.equal((await f.work.advanceWork(c)).reason,'protected-desk-or-hold-unavailable');
 f.sqlite.prepare("UPDATE pop_pilot_duty_receipt SET shift_start=shift_start-1 WHERE kind='checkin'").run();
 f.sqlite.prepare('UPDATE pop_pilot_scene_receipts SET next_ms=?').run(startMs+1);
 assert.equal((await f.work.advanceWork(c)).reason,'protected-desk-or-hold-unavailable');
 f.sqlite.prepare('UPDATE pop_pilot_scene_receipts SET next_ms=?').run(startMs-8000);
 const one=await f.work.advanceWork({...c,fromWorldMs:startMs,toWorldMs:endMs});
 assert.ok(one.ok,one.reason);assert.equal(one.steppedMs,600000);assert.equal(one.payable,false);assert.equal(one.naturalElapsed,false);
 assert.equal(f.clock().world_ms,first.world_ms+600000);assert.equal(f.clock().motion_ms,first.motion_ms);
 assert.equal((await f.work.advanceWork(c)).replayed,true);assert.equal(n(f.sqlite,'pop_pilot_work_interval'),1);
 assert.equal((await f.work.advanceWork({...c,localId:'other'})).reason,'work-request-conflict');
 assert.equal((await f.read()).reason,'shift-not-complete-yet');
 assert.equal(f.body().wallets[0].balance,0);assert.equal(f.body().employers[0].balance,50);
 assert.throws(()=>f.sqlite.exec('UPDATE pop_pilot_work_interval SET end_ms=end_ms+1'),/immutable/);
});

test('D1 one-epoch durable work clock covers every one of 24 steps; committed actual service is distinct and wages sum exactly once',async t=>{
 const f=await fixture(t);
 for(let i=0;i<24;i++){
  const before=f.clock().world_ms,p=await f.work.advanceWork(f.request(i));
  assert.ok(p.ok,p.reason);assert.equal(p.payable,false);assert.equal(f.clock().world_ms-before,600000);
  assert.equal(p.entireDurationRecorded,i===23);
  if(i===2)f.recordService('service','clinic-service-wrong-person','clinic:bad','npc-pilot:other');
  if(i===3)f.recordService('service','clinic-service-authoritative');
 }
 assert.equal(f.clock().world_ms,endMs);assert.equal((await f.work.advanceWork(f.request(24))).reason,'shift-outside-window');
 const r=await f.read();assert.ok(r.ok,r.reason);assert.equal(r.intervals,24);assert.equal(r.naturalElapsed,false);
 assert.equal(r.serviceRecord.receiptId,'proof:clinic-service-authoritative');
 const h={...r.attendanceRecord,requiredService:'clinic'},native={record:r.attendanceRecord,service:r.serviceRecord,now:endMs};
 const previous=employerContractRevision+1;
 assert.equal(confirmIsolatedFullShift(h,{...native,record:{...native.record,employerContractRevision:previous}}).reason,
  'shift-completion-not-confirmed');
 assert.equal(confirmIsolatedFullShift(h,{...native,record:{...native.record,intervals:[
  {...native.record.intervals[0],employerContractRevision:previous},...native.record.intervals.slice(1)]}}).reason,
  'attendance-gap-or-unverified-interval');
 assert.equal(confirmIsolatedFullShift(h,{...native,service:{...native.service,employerContractRevision:previous}}).reason,
  'required-service-event-not-verified');

 const settled=f.approve('settle','pay',{shiftId,expectedEmployerRevision:3},
  {attendanceRecord:r.attendanceRecord,serviceRecord:r.serviceRecord});
 const paid=await f.economy.settleShift(settled);assert.ok(paid.ok,paid.reason);
 assert.equal(paid.paid,wage);assert.equal((await f.economy.settleShift(settled)).replayed,true);
 assert.equal(f.body().wallets[0].balance,wage);assert.equal(f.body().employers[0].balance,50-wage);
 assert.equal((await f.read()).reason,'payroll-hold-unavailable');
 assert.equal(n(f.sqlite,'pop_pilot_work_interval'),24);assert.equal(n(f.sqlite,'pop_pilot_economy_receipts'),3);
});

test('D1 no work/coasting without identical physical authority; moved clock and scene races cannot generate or close a span',async t=>{
 let invalidate=true;
 const f=await fixture(t,{beforePermit:async sqlite=>{
  if(invalidate){invalidate=false;sqlite.exec("UPDATE pop_pilot_scene_state SET body=json_set(body,'$.room','street')")}
 }});
 assert.equal((await f.work.advanceWork(f.request(0))).reason,'stale-stationary-source');
 assert.equal(n(f.sqlite,'pop_pilot_work_interval'),0);assert.equal(f.clock().world_ms,startMs);
 f.sqlite.prepare("UPDATE pop_pilot_scene_state SET body=json_set(body,'$.room',?)").run(desk.room);
 f.sqlite.exec("CREATE TRIGGER fail_head BEFORE UPDATE ON pop_pilot_duty_head BEGIN SELECT RAISE(IGNORE); END");
 assert.equal((await f.work.advanceWork(f.request(0))).reason,'work-step-unavailable');
 assert.equal(n(f.sqlite,'pop_pilot_work_interval'),0);
 f.sqlite.exec('DROP TRIGGER fail_head');
 assert.ok((await f.work.advanceWork(f.request(0))).ok);
 f.sqlite.exec('UPDATE pop_pilot_duty_head SET world_ms=world_ms+1');
 assert.equal((await f.work.advanceWork(f.request(1))).reason,'uncovered-shift-time');
 assert.equal(n(f.sqlite,'pop_pilot_work_interval'),1);
 f.sqlite.exec('CREATE TABLE SeSsIoNs(id TEXT)');
 assert.equal((await f.work.advanceWork(f.request(0))).ok,false);
 assert.equal((await f.read()).ok,false);assert.equal(f.body().wallets[0].balance,0);
});

test('D1 confirmed arrival survives real no-work wait revisions; omitted or wrong-kind movement receipts cannot be ignored',async t=>{
 const f=await fixture(t),c=f.request(0);
 f.sqlite.exec("UPDATE pop_pilot_scene_state SET seq=10,body=json_set(body,'$.seq',10)");
 assert.equal((await f.work.advanceWork(c)).reason,'protected-desk-or-hold-unavailable');
 const v=f.sqlite.prepare('SELECT body FROM pop_pilot_scene_state').get();
 f.sqlite.prepare('INSERT INTO pop_pilot_scene_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
  pilotId,epoch,'approved-wait-not-work',localId,actorIndex,cid,generation,identityRevision,9,'advance-commute',
  v.body,startMs-8000,startMs,8400);
 f.sqlite.exec('UPDATE pop_pilot_duty_head SET motion_ms=8400');
 assert.equal((await f.work.advanceWork(c)).reason,'protected-desk-or-hold-unavailable');
 f.sqlite.prepare("UPDATE pop_pilot_scene_receipts SET op='wait-for-shift' WHERE request_id=?").run('approved-wait-not-work');
 const after=await f.work.advanceWork(c);
 assert.ok(after.ok,after.reason);assert.equal(after.totalVerifiedMs,600000);assert.equal(f.clock().motion_ms,8400);
 assert.equal(n(f.sqlite,'pop_pilot_work_interval'),1);assert.equal(f.body().wallets[0].balance,0);
});
