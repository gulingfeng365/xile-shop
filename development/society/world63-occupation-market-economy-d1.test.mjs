import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createD1OccupationEconomy,initializeD1OccupationPilot,namedMarketLifecycleScope} from './world63-occupation-market-economy-d1.mjs';
import {occupationEconomyScope as scope,occupationCurrency as currency,popPilotMode}
 from './world63-occupation-economy-contract.mjs';
import {payrollEvidenceScope,payrollStartFromD1Observation} from './world63-occupation-payroll-evidence.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const sql=readFileSync(new URL('./world63-occupation-economy-pilot.sql',import.meta.url),'utf8');
const plan=occupationCapacityPlan(),city=0,districtId=plan.cities[city].occupations[0].districts[0].id;
const base=populationGroup(plan,city,districtId);
const g=populationGroup(plan,city,districtId,{minor:0,retired:0,unemployed:3,otherInactive:0,
 unclassified:base.counts.unclassified-3});
g.pinned={...g.counts,unemployed:1};
const pilotId='qa-workforce',epoch='synthetic.workforce-qa',serverPrincipal='server-test-pilot';
const application={requestedScope:scope,pilotId,epoch,plan,serverPrincipal};
const tag={scope,formal:false};
const employerId='pilot:qa:clinic',roleKey='base:0',wage=12;
const person=(localId,rev=2)=>({localId,cid:'npc-pilot:'+pilotId+':'+localId,generation:1,
 identityRevision:rev,wallet:'pilot-wallet:'+localId});
const memberA=person('staff-a'),memberB=person('staff-b');
const worksite={city,sector:4,plotId:'district-0-4',floor:1};
const desk={source:'mapped-default-service-point',room:worksite.plotId+':1',position:[420,250]};
const finance=(amount=24)=>({kind:'appropriation',sourceRef:'sandbox-clinic-grant',amount,isolated:true,approved:true});
const roles=[{key:roleKey,capacity:2,verifiedIncumbents:0,wagePerShift:wage,currency,requiredService:'clinic'}];
const knownEmployer={...tag,id:employerId,city,districtId,sector:4,revision:1,capacity:2,open:true,hiring:true,
 institution:'public',existing:true,funding:finance(),roles};
function seeded(overrides={}){
 return {...tag,epoch,groups:[g],employers:[{...knownEmployer,...overrides}],
  wallets:[memberA,memberB].map(m=>({...tag,id:m.wallet,balance:0})),
  members:[memberA,memberB].map(m=>({...tag,...m}))};
}
function marker(db){
 db.exec("CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)");
 db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(pilotId,epoch,popPilotMode);
}
function localSchema(db){
 marker(db);db.exec(sql);
 // Exact public adapter view shape from the actual identity PR; these local
 // test rows substitute the independent civil writer, never the economy SQL.
 db.exec(`CREATE TABLE synthetic_people(pilot_id TEXT,epoch TEXT,local_id TEXT,cid TEXT,generation INTEGER,
  revision INTEGER,city INTEGER,district_id TEXT,active INTEGER,formal INTEGER);
  CREATE VIEW pop_pilot_identity_employable AS SELECT * FROM synthetic_people WHERE active=1 AND formal=0;`);
 for(const m of [memberA,memberB]){
  db.prepare('INSERT INTO synthetic_people VALUES(?,?,?,?,?,?,?,?,1,0)').run(
   pilotId,epoch,m.localId,m.cid,m.generation,m.identityRevision,city,districtId);
 }
}
function sqliteD1(db,{afterBatch=()=>{},reportChanges=n=>n}={}){
 const build=(sql,args=[])=>({
  bind(...values){return build(sql,values)},
  async first(){return db.prepare(sql).get(...args)??null},
  async all(){return {results:db.prepare(sql).all(...args)}},
  _do(){return {success:true,meta:{changes:reportChanges(db.prepare(sql).run(...args).changes)}}},
  async run(){return this._do()}
 });
 return {prepare:build,async batch(stmts){
  db.exec('BEGIN IMMEDIATE');let out;
  try{out=stmts.map(s=>s._do());db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
  await afterBatch(out);return out;
 }};
}
async function fixture(t,{db=new DatabaseSync(':memory:'),close=true,budget=24,employerOverrides={},hook,afterBatch,reportChanges,namedMarketMode}={}){
 localSchema(db);if(close)t.after(()=>db.close());
 const clock={worldMs:0,paused:false},auth=new Map(),d1=sqliteD1(db,{afterBatch,reportChanges});
 const opts={...application,namedMarketMode,readAuthority:async(k,kind)=>{await hook?.(k,kind);return auth.get(k)},
  readClock:()=>({scope,epoch,...clock})};
 const init=await initializeD1OccupationPilot(d1,{...opts,seed:seeded({funding:finance(budget),...employerOverrides})});
 assert.ok(init.ok,init.reason);
 const economy=createD1OccupationEconomy(d1,opts);
 const table=()=>JSON.parse(db.prepare('SELECT body FROM pop_pilot_economy_head').get().body);
 return {db,d1,opts,clock,economy,auth,table};
}
function action(x,kind,key,details,proof={}){
 const intent={principal:serverPrincipal,...details},authorityId='permit:'+key,requestId='request:'+key;
 x.auth.set(authorityId,{id:authorityId,scope,epoch,kind,approved:true,intent,...proof});
 return {...intent,authorityId,requestId};
}
function hire(x,{who=memberA,key='hire-a',groupRev=0,employerRev=1,approval={}}={}){
 return action(x,'transition',key,{
  city,districtId,expectedGroupRevision:groupRev,from:'unemployed',to:'employed:4',count:1,source:null,
  target:{employerId,roleKey,expectedRevision:employerRev},
  named:{localId:who.localId,cid:who.cid,generation:who.generation,expectedIdentityRevision:who.identityRevision,
   assignmentId:'employment:'+who.localId}
 },{eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0,...approval});
}
function shift(x,{key='start-a',startMs=10000,expectedEmployerRevision=2,who=memberA,proved=true}={}){
 const endMs=startMs+shiftMs,assignmentId='employment:'+who.localId,shiftId='shift:'+key;
 const h={epoch,shiftId,assignmentId,cid:who.cid,generation:who.generation,employerId,roleKey,employerContractRevision:1,startMs,endMs};
 x.clock.worldMs=startMs;
 const request=action(x,'reserve',key,{assignmentId,shiftId,startMs,endMs,expectedEmployerRevision},{
  attendance:{...h,scope:payrollEvidenceScope,source:'isolated-employer-attendance',kind:'confirmed-shift-start',
   checkedInAt:startMs,confirmedOnDuty:proved,scheduledOnly:!proved}});
 return {h,request};
}
function workRecord(h,{receiptId='sealed-actual-1'}={}){
 const intervals=[];
 for(let start=h.startMs;start<h.endMs;start+=600000){
  const end=start+600000;
  intervals.push({...h,start,end,receiptId:'sample:'+start,observedAt:end,
   worldVersion:1+intervals.length,clockRevision:2,paused:false,fullCoverage:true,status:'confirmed-work'});
 }
 return {...h,scope:payrollEvidenceScope,source:'isolated-attendance-owner',kind:'sealed-work-intervals',
  formal:false,immutable:true,receiptId,sealedAt:h.endMs,intervals};
}
const service=h=>({...h,scope:payrollEvidenceScope,source:'isolated-service-owner',formal:false,receiptId:'clinic-visit',
 verifiedEvent:{ok:true,service:'clinic',performedAt:h.startMs+60000,completedShift:false,payable:false}});
const wallet=(s,k)=>s.wallets.find(w=>w.id===k).balance;
const nReceipts=db=>db.prepare('SELECT count(*) AS n FROM pop_pilot_economy_receipts').get().n;

test('D1 explicit marker and non-player prerequisites reject wrong realm, mixed schema and repeat initialization',async t=>{
 const db=new DatabaseSync(':memory:'),d1=sqliteD1(db);t.after(()=>db.close());
 assert.equal((await initializeD1OccupationPilot(d1,{...application,seed:seeded()})).reason,'pilot-not-admitted');
 localSchema(db);
 assert.throws(()=>createD1OccupationEconomy(d1,{...application,epoch:'production-epoch'}),/dedicated/);
 assert.throws(()=>createD1OccupationEconomy(d1,{...application,serverPrincipal:null}),/server-owned/);
 const second=db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)');
 second.run('extra',epoch,popPilotMode);
 assert.equal((await initializeD1OccupationPilot(d1,{...application,seed:seeded()})).reason,'pilot-not-admitted');
 db.exec("DELETE FROM pop_pilot_meta WHERE pilot_id='extra';CREATE TABLE society_world(body)");
 assert.equal((await initializeD1OccupationPilot(d1,{...application,seed:seeded()})).reason,'pilot-not-admitted');
 db.exec('DROP TABLE society_world');
 await assert.rejects(initializeD1OccupationPilot(d1,{...application,seed:seeded({funding:finance(-1)})}),/invalid-pilot-employer/);
 assert.equal(db.prepare('SELECT count(*) n FROM pop_pilot_economy_head').get().n,0);
});
test('D1 read, atomically bind exactly one existing local subject, invalidate stale quote, preserve the original population and replays',async t=>{
 const x=await fixture(t),{economy:e}=x;
 assert.equal((await initializeD1OccupationPilot(x.d1,{...x.opts,seed:seeded()})).reason,'pilot-already-initialized-or-gate-closed');
 const old=await e.careerSnapshot();
 assert.equal(old.population(city,districtId).counts.unemployed,3);
 assert.equal(old.quote(employerId,roleKey).vacancies,2);assert.equal(old.quote(employerId,roleKey).affordableShifts,2);
 const c=hire(x);
 assert.equal((await e.applyTransition({...c,principal:'browser-claimed'})).reason,'invalid-server-command');
 assert.equal((await e.applyTransition({...c,named:{...c.named,generation:2}})).reason,'authority-mismatch');
 const won=await e.applyTransition(c);assert.ok(won.ok,won.reason);
 assert.equal(won.count,1);assert.equal(won.assignmentId,c.named.assignmentId);assert.equal(won.moneyMoved,0);
 assert.equal((await e.applyTransition(c)).replayed,true);
 assert.equal((await e.applyTransition({...c,count:2})).reason,'request-conflict');
 assert.equal((await e.applyTransition({...c,requestId:'reborrow'})).reason,'authority-already-used');
 const first=await e.readActionReceipt(c.requestId);assert.equal(first.kind,'transition');assert.deepEqual(first.result,won);
 assert.equal(old.population(city,districtId).counts.unemployed,3,'same quote snapshot is unaffected');
 const current=await e.careerSnapshot();
 assert.equal(current.population(city,districtId).counts.unemployed,2);
 assert.equal(current.quote(employerId,roleKey).vacancies,1);
 assert.equal(current.quote(employerId,roleKey).namedRehearsalAssignments,1);
 assert.equal(current.quote(employerId,roleKey).affordableShifts,1);
 const a=await e.readAssignmentForPilot(c.named.assignmentId);assert.ok(a);
 assert.equal(a.identityRevision,memberA.identityRevision);assert.equal(a.assignmentRevision,1);
 assert.equal(a.employerRevision,2);assert.equal(a.populationRevision,1);
 assert.equal(Object.hasOwn(a,'wallet'),false);assert.equal((await e.readTrial()).wagesPaid,0);
 x.db.prepare('UPDATE synthetic_people SET revision=revision+1 WHERE local_id=?').run(memberA.localId);
 assert.equal(await e.readAssignmentForPilot(c.named.assignmentId),null);
});
test('D1 identity view changes after authorization, but before batch, prevent both appointment and group mutation',async t=>{
 let target=null;
 const x=await fixture(t,{hook:async()=>{if(target){target();target=null}}});
 const c=hire(x);
 target=()=>x.db.prepare('UPDATE synthetic_people SET revision=revision+1 WHERE local_id=?').run(memberA.localId);
 assert.equal((await x.economy.applyTransition(c)).reason,'stale-identity-authority');
 assert.equal((await x.economy.readTrial()).populationRevision,0);
 assert.equal((await x.economy.quote(employerId,roleKey)).vacancies,2);
 assert.equal(nReceipts(x.db),0);assert.equal(x.table().assignments.length,0);
 x.db.prepare('UPDATE synthetic_people SET revision=revision-1 WHERE local_id=?').run(memberA.localId);
 assert.ok((await x.economy.applyTransition(c)).ok);
});
test('D1 parallel writers on two SQLite connections race one POP/firm version and exactly one transaction commits',async t=>{
 const tmp=mkdtempSync(join(tmpdir(),'d1-pop-economic-cas-')),file=join(tmp,'test.sqlite');
 const db=new DatabaseSync(file),other=new DatabaseSync(file);
 t.after(()=>{db.close();other.close();rmSync(tmp,{recursive:true,force:true})});
 let n=0,go;
 const wait=new Promise(r=>go=r);
 const x=await fixture(t,{db,close:false,hook:async()=>{if(++n===2)go();await wait}});
 const a=x.economy,b=createD1OccupationEconomy(sqliteD1(other),x.opts);
 const p=hire(x),q=hire(x,{key:'hire-b',who:memberB});
 const result=await Promise.all([a.applyTransition(p),b.applyTransition(q)]);
 assert.equal(result.filter(r=>r.ok).length,1);
 assert.equal(result.find(r=>!r.ok).reason,'stale-transaction');
 const v=await a.readTrial();
 assert.equal(v.placements,1);assert.equal(v.assigned,1);assert.equal(v.revision,2);
 assert.equal(v.populationRevision,1);assert.equal(nReceipts(db),1);
 const second=hire(x,{key:'hire-retry-other',who:result[0].ok?memberB:memberA,groupRev:1,employerRev:2});
 assert.equal((await b.applyTransition(second)).ok,true);
 assert.equal((await a.careerSnapshot()).population(city,districtId).counts.unemployed,1,'pinned population still untouched');
});
test('D1 partial/invalid attendance never pays; separate matching actual service and full shift debit and credit together once',async t=>{
 const x=await fixture(t),e=x.economy,hired=await e.applyTransition(hire(x));assert.ok(hired.ok);
 const tested=shift(x,{proved:false});
 assert.equal((await e.reserveShift(tested.request)).reason,'shift-start-not-confirmed');
 const good=shift(x),start=await e.reserveShift(good.request);
 assert.ok(start.ok,start.reason);assert.equal(start.held,wage);assert.equal(start.moneyMoved,0);
 assert.equal(x.table().employers[0].balance,24);assert.equal(wallet(x.table(),memberA.wallet),0);
 const q=action(x,'settle','pay-one',{shiftId:good.h.shiftId,expectedEmployerRevision:3},{serviceRecord:service(good.h)});
 assert.equal((await e.settleShift(q)).reason,'shift-not-complete-yet');
 x.clock.worldMs=good.h.endMs;
 assert.equal((await e.settleShift(q)).reason,'shift-completion-not-confirmed');
 const proof=x.auth.get(q.authorityId),record=workRecord(good.h);
 proof.attendanceRecord={...record,intervals:[record.intervals[0],record.intervals.at(-1)]};
 assert.equal((await e.settleShift(q)).reason,'attendance-gap-or-unverified-interval');
 proof.attendanceRecord=record;proof.serviceRecord={...proof.serviceRecord,generation:13};
 assert.equal((await e.settleShift(q)).reason,'required-service-event-not-verified');
 proof.serviceRecord=service(good.h);
 assert.equal(wallet(x.table(),memberA.wallet),0);
 const paid=await e.settleShift({...q,balance:10000,identity:memberB.cid});
 assert.equal(paid.paid,wage);assert.equal(paid.status,'paid');
 assert.equal((await e.settleShift(q)).replayed,true);
 assert.equal(x.table().employers[0].balance,12);assert.equal(wallet(x.table(),memberA.wallet),12);
 assert.equal(wallet(x.table(),memberB.wallet),0);assert.equal(nReceipts(x.db),3);
 assert.equal((await e.readTrial()).wagesPaid,12);
});
test('D1 money CAS and receipt roll back on update failure; lost response replays committed result, never credits twice',async t=>{
 let drop=false;
 const x=await fixture(t,{afterBatch:()=>{if(drop){drop=false;throw new Error('test lost result')}}}),e=x.economy;
 assert.ok((await e.applyTransition(hire(x))).ok);
 const good=shift(x);assert.ok((await e.reserveShift(good.request)).ok);
 x.clock.worldMs=good.h.endMs;
 const q=action(x,'settle','pay-lost',{shiftId:good.h.shiftId,expectedEmployerRevision:3},{
  attendanceRecord:workRecord(good.h),serviceRecord:service(good.h)});
 x.db.exec("CREATE TRIGGER test_reject_pay BEFORE UPDATE ON pop_pilot_economy_head BEGIN SELECT RAISE(ABORT,'test head block'); END");
 assert.equal((await e.settleShift(q)).reason,'pilot-repository-unavailable');
 assert.equal(nReceipts(x.db),2);assert.equal(x.table().employers[0].balance,24);assert.equal(wallet(x.table(),memberA.wallet),0);
 x.db.exec('DROP TRIGGER test_reject_pay');
 drop=true;
 assert.equal((await e.settleShift(q)).replayed,true);
 assert.equal(nReceipts(x.db),3);assert.equal(x.table().employers[0].balance,12);assert.equal(wallet(x.table(),memberA.wallet),12);
 assert.equal((await e.settleShift(q)).replayed,true);assert.equal(nReceipts(x.db),3);
});

test('D1 scene owner receives approved site, desk, shifts and both economy/identity revisions; old check-in is only start evidence',async t=>{
 const shifts=[{startMinute:480,durationMinutes:shiftMs/60000}];
 const x=await fixture(t,{employerOverrides:{worksite,desk,shifts}}),e=x.economy;
 const c=hire(x);assert.ok((await e.applyTransition(c)).ok);
 const subject={localId:memberA.localId,cid:memberA.cid,generation:1,identityRevision:2};
 const a=await e.readAssignmentForSubject(subject);
 assert.ok(a);assert.deepEqual(a.site,worksite);assert.deepEqual(a.desk,desk);assert.deepEqual(a.shifts,shifts);
 assert.equal(a.shiftGroup,0);assert.equal(a.economyRevision,2);assert.equal(a.employerRevision,2);
 assert.equal(await e.readAssignmentForSubject({...subject,identityRevision:3}),null);
 const start=Date.UTC(2026,11,25), f=shift(x,{startMs:start});
 const checked={epoch,scope:'private-pop-duty-d1-v1',formal:false,kind:'checkin',proofKey:'desk-arrival',
  cid:a.cid,generation:a.generation,assignmentId:a.assignmentId,assignmentRevision:a.assignmentRevision,
  employerId:a.employerId,employerRevision:a.employerContractRevision,roleKey:a.roleKey,shiftStart:start,
  performedAt:start,checkedInAt:start,confirmedOnDutyAtCheckIn:true,confirmedOnDuty:false,
  scheduledOnly:false,completedShift:false,payable:false};
 const h=f.h;
 assert.equal(payrollStartFromD1Observation(a,{...checked,kind:'service'},h),null);
 assert.equal(payrollStartFromD1Observation(a,{...checked,employerRevision:a.employerContractRevision-1},h),null);
 const permit=payrollStartFromD1Observation(a,checked,h);
 assert.ok(permit);assert.equal(permit.pastCheckInOnly,true);
 x.auth.get(f.request.authorityId).attendance=permit;
 assert.equal((await e.reserveShift(f.request)).held,wage);
 assert.equal((await e.readTrial()).wagesPaid,0);
 const latest=await e.readAssignmentForSubject(subject);assert.equal(latest.economyRevision,3);
 assert.equal(payrollStartFromD1Observation(latest,checked,h).pastCheckInOnly,true);
 assert.equal(latest.employerRevision,3);assert.equal(latest.employerContractRevision,a.employerContractRevision);
});

test('D1 final assertion aborts an otherwise successful receipt if a head update silently matched zero rows',async t=>{
 const x=await fixture(t),e=x.economy,c=hire(x);
 x.db.exec("CREATE TRIGGER test_head_noop BEFORE UPDATE ON pop_pilot_economy_head BEGIN SELECT RAISE(IGNORE); END");
 assert.equal((await e.applyTransition(c)).reason,'unconfirmed-transaction');
 assert.equal(nReceipts(x.db),0);assert.equal((await e.readTrial()).populationRevision,0);
 assert.equal(x.db.prepare('SELECT count(*) n FROM pop_pilot_economy_assert').get().n,0);
 x.db.exec('DROP TRIGGER test_head_noop');
 assert.ok((await e.applyTransition(c)).ok);
 assert.equal(nReceipts(x.db),1);assert.equal((await e.readTrial()).populationRevision,1);
 assert.equal(x.db.prepare('SELECT count(*) n FROM pop_pilot_economy_assert').get().n,0);
});

test('D1 guard fails closed for capitalized official/cookie tables even if introduced between authorization and writes',async t=>{
 const x=await fixture(t);
 const command=hire(x),e=x.economy;
 for(const name of ['Users','Sessions']){
  x.db.exec('CREATE TABLE '+name+' (id TEXT)');
  assert.equal((await initializeD1OccupationPilot(x.d1,{...x.opts,seed:seeded()})).reason,'pilot-not-admitted');
  assert.equal((await e.readTrial()).ok,false);assert.equal(await e.quote(employerId,roleKey),null);
  assert.equal((await e.applyTransition(command)).ok,false);assert.equal(await e.readActionReceipt(command.requestId),null);
  assert.equal(nReceipts(x.db),0);
  x.db.exec('DROP TABLE '+name);
 }
 const guarded=createD1OccupationEconomy(x.d1,{...x.opts,readAuthority:k=>{
  x.db.exec('CREATE TABLE Users(id TEXT)');return x.auth.get(k);
 }});
 assert.equal((await guarded.applyTransition(command)).ok,false);
 assert.equal(nReceipts(x.db),0);assert.equal(x.table().assignments.length,0);
 x.db.exec('DROP TABLE Users');assert.ok((await e.applyTransition(command)).ok);
 x.db.exec('CREATE TABLE Sessions(id TEXT)');
 assert.equal(await e.readActionReceipt(command.requestId),null);
 assert.equal((await e.applyTransition(command)).ok,false,'replay is also tied to current dedicated marker');
});

test('D1 an actual late check-in cannot lock unfundable past hours of the fixed full-shift pilot',async t=>{
 const x=await fixture(t);assert.ok((await x.economy.applyTransition(hire(x))).ok);
 const q=shift(x).request;
 x.clock.worldMs=q.startMs+8000;x.auth.get(q.authorityId).attendance.checkedInAt=x.clock.worldMs;
 assert.equal((await x.economy.reserveShift(q)).reason,'missed-fixed-shift-start');
 assert.equal(nReceipts(x.db),1);assert.equal(x.table().shifts.length,0);
 assert.equal(x.table().employers[0].balance,24);assert.equal(wallet(x.table(),memberA.wallet),0);
});


test('D1 checks exact durable writes even when the provider reports native page/index change counts',async t=>{
 const f=await fixture(t,{reportChanges:n=>n===1?2:3});
 const placed=hire(f,{key:'native-metrics-not-logical-rows'}),result=await f.economy.applyTransition(placed);
 assert.ok(result.ok,JSON.stringify(result));
 assert.notEqual(result.replayed,true);assert.equal(nReceipts(f.db),1);assert.equal(f.table().assignments.length,1);
 assert.equal((await f.economy.applyTransition(placed)).replayed,true);
 assert.equal(nReceipts(f.db),1);assert.equal(f.table().assignments.length,1);
});


function marketHire(f,key='market-new-hire'){
 const q=hire(f,{key,groupRev:f.table().group.revision,employerRev:f.table().employers[0].revision});
 const p=f.auth.get(q.authorityId);
 const expectedEconomyRevision=f.db.prepare('SELECT revision FROM pop_pilot_economy_head').get().revision;
 const candidate={...q,expectedEconomyRevision},{requestId,authorityId,...intent}=candidate;
 f.auth.set(authorityId,{...p,kind:'market-hire',intent,workerChoiceVerified:true,currentMarketPlanVerified:true});
 return candidate;
}
async function marketResign(f,key='market-resign'){
 const row=f.table(),a=await f.economy.readAssignmentForPilot('employment:'+memberA.localId);
 return action(f,'market-change',key,{localId:memberA.localId,cid:memberA.cid,generation:memberA.generation,
  expectedIdentityRevision:memberA.identityRevision,assignmentId:a.assignmentId,expectedAssignmentRevision:a.assignmentRevision,
  expectedGroupRevision:row.group.revision,expectedEconomyRevision:a.economyRevision,source:{employerId,roleKey,expectedRevision:a.employerRevision},
  target:null,nextAssignmentId:null},{reason:'voluntary-separation',workerChoiceVerified:true,assignmentEndConfirmed:true,
   noActiveDutyOrJourney:true,eligibilityVerified:true,materializedInSource:0});
}
test('named market exit persists one exact returned POP and one released place, replays do not release twice',async t=>{
 const f=await fixture(t,{namedMarketMode:namedMarketLifecycleScope});
 const original=f.table(),taken=await f.economy.applyNamedMarketHire(marketHire(f));
 assert.ok(taken.ok,JSON.stringify(taken));assert.equal(f.table().employers[0].roles[0].placed,1);
 const q=await marketResign(f);
 f.auth.set(q.authorityId,{...f.auth.get(q.authorityId),assignmentEndConfirmed:false});
 assert.equal((await f.economy.applyNamedMarketChange(q)).reason,'named-separation-not-confirmed');
 f.auth.set(q.authorityId,{...f.auth.get(q.authorityId),assignmentEndConfirmed:true});
 const left=await f.economy.applyNamedMarketChange(q);assert.ok(left.ok,JSON.stringify(left));
 assert.deepEqual(f.table().group.counts,original.group.counts);
 assert.equal(f.table().employers[0].roles[0].placed,0);assert.equal(f.table().assignments[0].active,false);
 assert.deepEqual(f.table().wallets,original.wallets);
 const after=JSON.stringify(f.table());
 assert.equal((await f.economy.applyNamedMarketChange(q)).replayed,true);assert.equal(JSON.stringify(f.table()),after);
 assert.equal(nReceipts(f.db),2);
});
test('named lifecycle is opt-in and atomically denies current or newly introduced scene ownership tables',async t=>{
 const ordinary=await fixture(t);
 assert.equal((await ordinary.economy.applyNamedMarketHire(marketHire(ordinary))).reason,'named-market-lifecycle-not-admitted');
 const f=await fixture(t,{namedMarketMode:namedMarketLifecycleScope,hook:(k,kind)=>{
  if(kind==='market-hire')f.db.exec('CREATE TABLE pop_pilot_duty_head(dummy INTEGER)');
 }});
 const before=JSON.stringify(f.table());
 const result=await f.economy.applyNamedMarketHire(marketHire(f));
 assert.equal(result.reason,'named-market-lifecycle-not-admitted');
 assert.equal(nReceipts(f.db),0);assert.equal(JSON.stringify(f.table()),before);
});


test('the current identity revision is checked in the same batch as a market resignation',async t=>{
 let f,invalidate=false;
 f=await fixture(t,{namedMarketMode:namedMarketLifecycleScope,hook:(k,kind)=>{
  if(kind==='market-change'&&invalidate)f.db.prepare('UPDATE synthetic_people SET revision=revision+1 WHERE local_id=?').run(memberA.localId);
 }});
 assert.ok((await f.economy.applyNamedMarketHire(marketHire(f))).ok);
 const q=await marketResign(f),before=JSON.stringify(f.table());invalidate=true;
 assert.equal((await f.economy.applyNamedMarketChange(q)).reason,'stale-identity-authority');
 assert.equal(JSON.stringify(f.table()),before);assert.equal(nReceipts(f.db),1);
});

test('named market must reject partial real duty and academic owner schema, including appearance during authority check',async t=>{
 for(const [name,race] of [['PoP_PiLoT_DuTy_ReCeIpT',false],['PoP_PiLoT_AcAdEmIc_StUdEnT',true]]){
  let f;f=await fixture(t,{namedMarketMode:namedMarketLifecycleScope,hook:(k,kind)=>{
    if(race&&kind==='market-hire')f.db.exec('CREATE TABLE '+name+'(canary INTEGER)');
  }});
  if(!race)f.db.exec('CREATE TABLE '+name+'(canary INTEGER)');
  const before=JSON.stringify(f.table());
  const result=await f.economy.applyNamedMarketHire(marketHire(f));
  console.log(JSON.stringify({partialLifecycleTable:name,race,result,receipts:nReceipts(f.db)}));
  assert.equal(result.reason,'named-market-lifecycle-not-admitted');
  assert.equal(nReceipts(f.db),0);assert.equal(JSON.stringify(f.table()),before);
 }
});

