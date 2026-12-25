import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {occupationEconomyScope as scope,occupationCurrency as currency,openIsolatedOccupationEconomy}
 from './world63-occupation-economy.mjs';
import {payrollEvidenceScope as attendanceScope} from './world63-occupation-payroll-evidence.mjs';
import {staffingInputScope as observation,proposeOccupationStaffing}
 from './world63-occupation-economy-planning.mjs';
import {readOfficialOccupationEmployerShadow} from './world63-occupation-economy-shadow.mjs';
import {sandbox} from './preview.mjs';
import {markets} from '../../site/city2d-employment.js';
import {jobAt,shiftMs} from '../../site/city2d-jobs.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const plan=occupationCapacityPlan(),city=0,districtId=plan.cities[city].occupations[0].districts[0].id;
const epoch='fixture-1995-a',principal='qa-occupation';
const residual=populationGroup(plan,city,districtId).counts.unclassified;
const pop=populationGroup(plan,city,districtId,{
 minor:10,retired:10,unemployed:20,otherInactive:10,unclassified:residual-50});
const tag={scope,formal:false};
const role=(key='base:0',capacity=3,wagePerShift=12,verifiedIncumbents=0)=>
 ({key,capacity,wagePerShift,verifiedIncumbents,currency});
const firm=(id,sector,roles=[role()],finance={})=>{
 const institution=[0,1,2].includes(sector)?'public':finance.institution??'enterprise';
 return {...tag,id,city,districtId,sector,revision:1,capacity:3,existing:true,open:true,hiring:true,institution,roles,
  funding:{kind:institution==='public'?'appropriation':'operating',sourceRef:'fixture-funds:'+id,
   amount:120,isolated:true,approved:true,...finance}};
};
const wallet=(id,balance=70)=>({...tag,id,balance});
const member=(cid,walletId,generation=1)=>({...tag,cid,generation,wallet:walletId});
const asTarget=(employerId,expectedRevision,roleKey='base:0')=>({employerId,roleKey,expectedRevision});
const intake=(target,expectedGroupRevision=0,count=1)=>({
 city,districtId,from:'unemployed',to:'employed:4',count,expectedGroupRevision,source:null,target});
function fixture(t,{db=new DatabaseSync(':memory:'),employers=[firm('hospital',4,[role()],{institution:'public'}),
 firm('school',5,[role()],{institution:'public'}),firm('bus',8)],close=true,groups=[pop]}={}){
 const proofs=new Map(),world={worldMs:0,paused:false};
 const opts={requestedScope:scope,epoch,plan,readAuthority:id=>proofs.get(id),
  readClock:()=>({scope,epoch,...world})};
 const seed={...tag,epoch,groups,employers,wallets:[wallet('wallet-a'),wallet('wallet-b')],
  members:[member('cid-a','wallet-a',2),member('cid-b','wallet-b')]};
 const economics=openIsolatedOccupationEconomy(db,{...opts,seed});
 if(close)t.after(()=>db.close());
 let requestNumber=0;
 function request(kind,intent,details={}){
  const n=++requestNumber,authorityId='approval-'+n,requestId='request-'+n;
  const q={principal,...intent};
  proofs.set(authorityId,{scope,epoch,id:authorityId,kind,approved:true,intent:q,eligibilityVerified:true,
   qualificationVerified:true,materializedInSource:0,assignmentAuthorized:true,...details});
  return {...q,requestId,authorityId};
 }
 return {db,economics,proofs,opts,seed,request,world};
}
function namedJob(x){
 const {economics:e,request}=x;
 assert.equal(e.transition(request('transition',intake(asTarget('hospital',1)))).ok,true);
 const attach=request('attach',{assignmentId:'appointment-a',cid:'cid-a',generation:2,
  target:asTarget('hospital',2),expectedGroupRevision:1});
 assert.equal(e.attach(attach).ok,true);
 return e.quote('hospital','base:0');
}
function shiftRequest(x,expectedEmployerRevision=3){
 const q={assignmentId:'appointment-a',shiftId:'hospital-1',startMs:10000,endMs:10000+shiftMs,expectedEmployerRevision};
 x.world.worldMs=q.startMs;
 const attendance={scope:attendanceScope,epoch,source:'isolated-employer-attendance',kind:'confirmed-shift-start',
  cid:'cid-a',generation:2,roleKey:'base:0',employerId:'hospital',assignmentId:q.assignmentId,
  shiftId:q.shiftId,startMs:q.startMs,endMs:q.endMs,checkedInAt:q.startMs,confirmedOnDuty:true,scheduledOnly:false};
 return x.request('reserve',q,{attendance});
}
function completionRequest(x,shift,{expectedEmployerRevision=4,recordDetails={},serviceRecord=null}={}){
 x.world.worldMs=shift.endMs+2000;
 const link={epoch,cid:'cid-a',generation:2,roleKey:'base:0',employerId:'hospital',
  assignmentId:shift.assignmentId,shiftId:shift.shiftId,startMs:shift.startMs,endMs:shift.endMs};
 const intervals=[];
 for(let t=shift.startMs;t<shift.endMs;t+=600000){
  const end=Math.min(t+600000,shift.endMs);
  intervals.push({...link,receiptId:'observed:'+t,start:t,end,observedAt:end,worldVersion:1+intervals.length,
   clockRevision:2,paused:false,fullCoverage:true,status:'confirmed-work'});
 }
 return x.request('settle',{shiftId:shift.shiftId,expectedEmployerRevision},{attendanceRecord:{
  scope:attendanceScope,source:'isolated-attendance-owner',kind:'sealed-work-intervals',formal:false,immutable:true,
  ...link,receiptId:'performed-1',sealedAt:shift.endMs,intervals,...recordDetails},serviceRecord});
}

test('formal SQLite shadow: reads one versioned established firm and legacy appointments without leaking identities',async t=>{
 const env=sandbox(),db=env.db;
 t.after(()=>db.close());
 const m=markets.find(m=>m.city===city&&m.id===districtId&&m.sector===4);
 const firm={city,sector:4,name:'验证医院',form:'卫生站',cash:90,open:true,hiring:true,sealed:0,positions:92,
  ownership:'事业单位',market:m.key,number:0,registry:m.id+'-4-0',staff:['hidden-staff-1'],owner:'not-a-public-owner-id',
  pnl:{revenue:90,wages:12,costs:9,netProfit:69,migrated:true}};
 db.prepare('INSERT INTO society_world VALUES(1,9,?)').run(JSON.stringify({format:2,treasury:3000000}));
 const insert=db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)');
 insert.run('firms','777',6,JSON.stringify(firm));
 insert.run('people','hidden-staff-1',8,JSON.stringify({firm:777,role:0,inventory:['not-for-this-read']}));
 insert.run('npcs',String(777*5+1),4,JSON.stringify({funds:99}));
 const before=db.prepare('SELECT total_changes() n').get().n;
 const read=()=>readOfficialOccupationEmployerShadow(env.XILE_DB,{firmId:777,expectedWorldVersion:9});
 const got=await read();
 assert.equal(got.ok,true);assert.equal(got.readOnly,true);assert.equal(got.writeAdmitted,false);
 assert.equal(got.legacyPlayerAppointments,1);assert.equal(got.legacyNpcRecords,1);
 assert.equal(got.roles[0].title,'社区医生');assert.equal(got.roles[0].wagePerShift,jobAt(firm,0).pay);
 assert.equal(got.roles[0].legacyPlayerApplicationsOpen,false);assert.equal(got.roles[1].legacyPlayerApplicationsOpen,true);
 assert.deepEqual(got.source,{worldVersion:9,firmRevision:6});
 assert.equal(got.districtId,districtId);assert.equal(got.registeredPositionCeiling,92);
 assert.equal(got.expandedVacancy,null);assert.equal(got.actualAttendance,null);
 assert.equal(got.finance.ownershipBasis,'public-recorded');assert.equal(got.finance.approvedUnitAppropriation,null);
 assert.equal(got.finance.bookPnl.complete,false);assert.equal(got.finance.bookPnl.netProfit,69);
 assert.doesNotMatch(JSON.stringify(got),/hidden-staff|not-for-this-read|not-a-public-owner/);
 assert.equal((await readOfficialOccupationEmployerShadow(env.XILE_DB,{firmId:777,expectedWorldVersion:8})).reason,'stale-world-version');
 assert.equal((await readOfficialOccupationEmployerShadow(env.XILE_DB,{firmId:778})).ok,false);
 assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
 // Bad links suppress legacy vacancies; a town name or street ID is not
 // sufficient to guess which official geographic population district owns it.
 firm.registry=null;firm.staff.push('hidden-staff-1');
 db.prepare('UPDATE society_entities SET body=? WHERE kind=? AND entity_id=?').run(JSON.stringify(firm),'firms','777');
 const incomplete=await read();
 assert.equal(incomplete.appointmentIntegrity,'unverified');assert.equal(incomplete.legacyPlayerAppointments,null);
 assert.equal(incomplete.districtId,null);assert.ok(incomplete.roles.every(r=>!r.legacyPlayerApplicationsOpen));
});

test('bootstrap rejects official schema, wrong epoch and a repeat seed; all 12 original industries resolve actual occupation names',t=>{
 const path=mkdtempSync(join(tmpdir(),'population-employment-'));
 const f=join(path,'dedicated.sqlite'),db=new DatabaseSync(f);
 t.after(()=>{db.close();rmSync(path,{recursive:true,force:true})});
 const allFirms=Array.from({length:12},(_,i)=>firm('unit-'+i,i,[role('base:0',3,12,1)]));
 const x=fixture(t,{db,employers:allFirms,close:false});
 for(let s=0;s<12;s++){
  const e=x.economics.quote('unit-'+s,'base:0');
  assert.equal(e.vacancies,2);assert.equal(e.evidence.sector,s);assert.equal(e.evidence.currency,currency);
  assert.equal(e.verifiedIncumbents,1);assert.equal(e.namedRehearsalAssignments,0);assert.equal(e.formal,false);
 }
 assert.equal(x.economics.quote('nonexistent','base:0'),null);
 assert.throws(()=>openIsolatedOccupationEconomy(db,{...x.opts,seed:x.seed}),/re-seed/);
 assert.throws(()=>openIsolatedOccupationEconomy(db,{...x.opts,epoch:'unrelated-world'}),/epoch/);
 const official=sandbox();t.after(()=>official.db.close());
 assert.throws(()=>openIsolatedOccupationEconomy(official.db,{...x.opts,seed:x.seed}),/dedicated/);
 assert.equal(official.db.prepare("SELECT count(*) n FROM sqlite_master WHERE name LIKE 'pop_econ_%'").get().n,0);
});

test('public institutions require a separately approved, unique fixture appropriation; no formal cash or vouchers may seed payroll',()=>{
 const bad=[
  firm('police',1,[role()],{kind:'operating'}),
  firm('school',5,[role()],{institution:'public',approved:false}),
  firm('government',0,[role()],{amount:-1}),
  {...firm('retail',6),formal:true},
  firm('bus',8,[{...role(),currency:'券'}])
 ];
 for(const f of bad){
  const db=new DatabaseSync(':memory:');
  try{
   assert.throws(()=>openIsolatedOccupationEconomy(db,{requestedScope:scope,epoch,plan,
    seed:{...tag,epoch,groups:[pop],employers:[f]}}),/invalid/);
   assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name LIKE 'pop_econ_%'").get().n,0);
  }finally{db.close()}
 }
 const shared=firm('government',0).funding;
 const db=new DatabaseSync(':memory:');
 try{
  assert.throws(()=>openIsolatedOccupationEconomy(db,{requestedScope:scope,epoch,plan,
   seed:{...tag,epoch,groups:[pop],employers:[firm('government',0),firm('police',1,[role()],shared)]}}),/UNIQUE/);
  assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name LIKE 'pop_econ_%'").get().n,0);
 }finally{db.close()}
});

test('two SQLite connections apply population and employer CAS, exact request replay and vacancy/cash limits together',t=>{
 const dir=mkdtempSync(join(tmpdir(),'occupation-cas-')),path=join(dir,'fixture.sqlite');
 const a=new DatabaseSync(path),b=new DatabaseSync(path);
 t.after(()=>{a.close();b.close();rmSync(dir,{recursive:true,force:true})});
 const x=fixture(t,{db:a,close:false,employers:[firm('hospital',4,[role('base:0',3,12)],{institution:'public',amount:25})]}),
   y=openIsolatedOccupationEconomy(b,x.opts);
 const q=x.request('transition',intake(asTarget('hospital',1),0,2)),e=x.economics;
 const before=e.wallet('wallet-a');
 assert.deepEqual(e.transition(q),{ok:true,formal:false,populationRevision:1,sourceRevision:null,targetRevision:2,count:2,moneyMoved:0});
 assert.deepEqual(y.transition(q),{ok:true,formal:false,populationRevision:1,sourceRevision:null,targetRevision:2,count:2,moneyMoved:0,replayed:true});
 assert.equal(y.transition({...q,count:1}).reason,'request-conflict');
 assert.equal(y.transition({...q,requestId:'other-replay-key'}).reason,'authority-already-used');
 assert.equal(y.transition(x.request('transition',intake(asTarget('hospital',2),0))).reason,'stale-population');
 assert.equal(y.transition(x.request('transition',intake(asTarget('hospital',1),1))).reason,'stale-employer');
 assert.equal(y.transition(x.request('transition',intake(asTarget('hospital',2),1))).reason,'unfunded-placement');
 assert.equal(y.quote('hospital','base:0').evidence.openings,1);
 assert.equal(y.quote('hospital','base:0').affordableShifts,0);
 assert.equal(y.wallet('wallet-a'),before);assert.equal(y.funding('hospital').balance,25);
 assert.equal(y.funding('hospital').plannedPayPerShift,24);
 const g=y.population(city,districtId);
 assert.equal(g.counts.unemployed,18);assert.equal(g.counts['employed:4'],pop.counts['employed:4']+2);
 assert.equal(Object.values(g.counts).reduce((s,n)=>s+n,0),pop.population);
 a.exec('BEGIN IMMEDIATE');
 try{assert.equal(y.transition(x.request('transition',intake(asTarget('hospital',2),1))).reason,'writer-busy')}
 finally{a.exec('ROLLBACK')}
});

test('same-sector promotions and cross-sector transfers recheck both employers and authority; no invisible asset transfer',t=>{
 const x=fixture(t,{employers:[firm('hospital',4,[role('base:0',2,10),role('base:1',2,20)]),firm('education',5)]});
 const {economics:e,request}=x;
 assert.equal(e.transition(request('transition',intake(asTarget('hospital',1)),{qualificationVerified:false})).reason,
  'unverified-role-qualification');
 assert.equal(e.transition(request('transition',intake(asTarget('hospital',1)))).ok,true);
 const change={city,districtId,from:'employed:4',to:'employed:4',count:1,expectedGroupRevision:1,
  source:asTarget('hospital',2),target:asTarget('hospital',2,'base:1')};
 assert.equal(e.transition(request('transition',change)).ok,true);
 assert.equal(e.quote('hospital','base:0').plannedPlacements,0);assert.equal(e.quote('hospital','base:1').plannedPlacements,1);
 assert.equal(e.population(city,districtId).counts['employed:4'],pop.counts['employed:4']+1);
 const transfer={...change,to:'employed:5',expectedGroupRevision:2,
  source:asTarget('hospital',3,'base:1'),target:asTarget('education',1)};
 assert.equal(e.transition(request('transition',{...transfer,source:asTarget('hospital',2,'base:1')})).reason,'stale-employer');
 assert.equal(e.transition(request('transition',transfer)).ok,true);
 const p=e.population(city,districtId);
 assert.equal(p.counts['employed:4'],pop.counts['employed:4']);assert.equal(p.counts['employed:5'],pop.counts['employed:5']+1);
 assert.equal(e.funding('hospital').balance,120);assert.equal(e.funding('education').balance,120);
 assert.equal(e.wallet('wallet-a'),70);
});

test('only a verified existing CID/generation may materialize an existing placed seat; active identities stay protected',t=>{
 const x=fixture(t),{economics:e,request}=x;
 assert.equal(e.transition(request('transition',intake(asTarget('hospital',1),0,2))).ok,true);
 const att={assignmentId:'appointment-a',cid:'cid-a',generation:2,target:asTarget('hospital',2),expectedGroupRevision:1};
 assert.equal(e.attach(request('attach',{...att,generation:1})).reason,'assignment-identity-or-vacancy-unavailable');
 assert.equal(e.readAssignmentForPilot(att.assignmentId),null);
 assert.equal(e.attach(request('attach',att)).ok,true);
 const only=e.readAssignmentForPilot(att.assignmentId);
 assert.equal(only.cid,att.cid);assert.equal(only.generation,2);assert.equal(only.assignmentRevision,2);
 assert.equal(only.populationRevision,2);assert.equal(only.employerRevision,3);
 assert.equal(Object.hasOwn(only,'wallet'),false);assert.equal(only.formal,false);
 const recent={...att,target:asTarget('hospital',3),expectedGroupRevision:2,assignmentId:'other-assignment'};
 assert.equal(e.attach(request('attach',recent)).reason,'assignment-identity-or-vacancy-unavailable');
 assert.equal(e.quote('hospital','base:0').namedRehearsalAssignments,1);
 const exit={city,districtId,from:'employed:4',to:'retired',count:2,expectedGroupRevision:2,
  source:asTarget('hospital',3),target:null};
 assert.equal(e.transition(request('transition',exit,{reason:'retirement'})).reason,'no-unassigned-source-placements');
 assert.equal(e.detach(request('detach',{assignmentId:att.assignmentId,expectedEmployerRevision:3,expectedGroupRevision:2})).ok,true);
 assert.equal(e.readAssignmentForPilot(att.assignmentId),null);
 assert.equal(e.transition(request('transition',{...exit,source:asTarget('hospital',4),expectedGroupRevision:3},{reason:'retirement'})).ok,true);
 assert.equal(e.population(city,districtId).counts.retired,pop.counts.retired+2);assert.equal(e.wallet('wallet-a'),70);
});

test('verified actual start holds money; only matched full completion moves money once, never a scheduled shift',t=>{
 const x=fixture(t),e=x.economics;
 namedJob(x);
 const q=shiftRequest(x);
 const proof=x.proofs.get(q.authorityId);
 proof.attendance.kind='scheduled-duty';
 assert.equal(e.reserveShift(q).reason,'shift-start-not-confirmed');
 proof.attendance.kind='confirmed-shift-start';
 x.world.paused=true;
 assert.equal(e.reserveShift(q).reason,'clock-not-admitted');
 x.world.paused=false;
 assert.deepEqual(e.reserveShift(q),{ok:true,formal:false,shiftId:'hospital-1',status:'held',held:12,moneyMoved:0,employerRevision:4});
 assert.equal(e.reserveShift(q).replayed,true);
 assert.equal(e.funding('hospital').balance,120);assert.equal(e.funding('hospital').held,12);assert.equal(e.wallet('wallet-a'),70);
 const duplicate={...q,expectedEmployerRevision:4,shiftId:'other-id'};
 delete duplicate.authorityId;delete duplicate.requestId;
 assert.equal(e.reserveShift(x.request('reserve',duplicate,{attendance:{...proof.attendance,shiftId:'other-id'}})).reason,
  'duplicate-or-overlapping-shift');
 assert.equal(e.detach(x.request('detach',{assignmentId:q.assignmentId,expectedEmployerRevision:4,expectedGroupRevision:2})).reason,
  'unsettled-wage-hold');
 const p=completionRequest(x,q,{recordDetails:{generation:1}});
 assert.equal(e.settleShift(p).reason,'shift-completion-not-confirmed');
 const done=completionRequest(x,q);
 assert.equal(e.settleShift({...done,amount:890,wallet:'wallet-b'}).paid,12);
 assert.equal(e.settleShift(done).replayed,true);
 assert.equal(e.settleShift(completionRequest(x,q,{expectedEmployerRevision:5})).reason,'shift-not-unpaid');
 assert.equal(e.funding('hospital').balance,108);assert.equal(e.funding('hospital').held,0);
 assert.equal(e.funding('hospital').wagesPaid,12);assert.equal(e.wallet('wallet-a'),82);assert.equal(e.wallet('wallet-b'),70);
 assert.equal(e.funding('hospital').balance+e.wallet('wallet-a')+e.wallet('wallet-b'),260);
});

test('failed credit rolls back debit, hold completion and request; explicit unworked void never pays',t=>{
 const x=fixture(t),e=x.economics;namedJob(x);
 const q=shiftRequest(x);assert.equal(e.reserveShift(q).ok,true);
 const done=completionRequest(x,q);
 x.db.exec("CREATE TRIGGER test_failed_credit BEFORE UPDATE ON pop_econ_wallet BEGIN SELECT RAISE(ABORT,'test credit rejection'); END");
 assert.throws(()=>e.settleShift(done),/test credit rejection/);
 assert.equal(e.funding('hospital').balance,120);assert.equal(e.funding('hospital').held,12);
 assert.equal(e.funding('hospital').employerRevision,4);assert.equal(e.wallet('wallet-a'),70);
 x.db.exec('DROP TRIGGER test_failed_credit');
 assert.equal(e.settleShift(done).ok,true);
 const next={...q,shiftId:'hospital-2',startMs:q.endMs+5000,endMs:q.endMs+5000+shiftMs,expectedEmployerRevision:5};
 delete next.authorityId;delete next.requestId;
 x.world.worldMs=next.startMs;
 const attendance={...x.proofs.get(q.authorityId).attendance,shiftId:next.shiftId,startMs:next.startMs,endMs:next.endMs,checkedInAt:next.startMs};
 assert.equal(e.reserveShift(x.request('reserve',next,{attendance})).ok,true);
 const args={shiftId:next.shiftId,expectedEmployerRevision:6};
 assert.equal(e.voidShift(x.request('void',args,{completedWork:true,cancelledUnworked:true})).reason,'shift-cannot-be-voided');
 assert.equal(e.voidShift(x.request('void',args,{cancelledUnworked:true,completedWork:false})).status,'void');
 assert.equal(e.settleShift(completionRequest(x,next,{expectedEmployerRevision:7})).reason,'shift-not-unpaid');
 assert.equal(e.funding('hospital').held,0);assert.equal(e.funding('hospital').balance,108);assert.equal(e.wallet('wallet-a'),82);
});

test('public shortage and corporate hiring/loss feedback use actual scoped measures and never change employment',()=>{
 const employer={capacity:20,staff:4,wagePerShift:12,open:true,hiring:true,kind:'public',window:7};
 const common={scope:observation,verified:true,window:7};
 const service={...common,catchmentPopulation:12000,residentsPerPost:1000,served:18,waiting:32,
  casesPerPost:10,minimumStaff:2};
 const finance={...common,kind:'earmarked-wage-appropriation',currency,availableForWages:132,nextShiftCommitments:12,unitApproved:true};
 const view=()=>proposeOccupationStaffing({employer,finance,service});
 const p=view();assert.equal(p.reason,'public-budget-shortfall');assert.equal(p.hire,6);
 assert.equal(p.desiredByDemand,12);assert.equal(p.unfundedPublicPosts,2);assert.equal(p.formalChange,false);
 finance.unitApproved=false;assert.equal(view().hire,0);
 finance.unitApproved=true;service.window=6;assert.equal(view().reason,'missing-confirmed-service-demand');
 employer.kind='enterprise';finance.kind='available-operating-payroll';
 const market={...common,completeRecordedWindow:true,revenue:120,wages:30,otherCosts:20,unitsSold:20,
  unfulfilledDemand:20,unitsPerPost:5,unitPrice:18,priceReference:12};
 const business=()=>proposeOccupationStaffing({employer,finance,market});
 assert.equal(business().hire,4);assert.equal(business().netProfit,70);
 market.revenue=40;assert.equal(business().hire,0);assert.equal(business().reason,'operating-loss-review');
 market.unitsSold=5;market.unfulfilledDemand=0;assert.equal(business().reviewReductions,3);
 market.completeRecordedWindow=false;assert.equal(business().reason,'missing-confirmed-market-period');
});

test('one valid clinic event is never a full shift; missing intervals, point samples and borrowed actor evidence fail closed',t=>{
 const clinic={...role(),requiredService:'clinic'};
 const x=fixture(t,{employers:[firm('hospital',4,[clinic],{institution:'public',amount:17})]}),e=x.economics;
 namedJob(x);
 const q=shiftRequest(x);assert.equal(e.reserveShift(q).ok,true);
 const a=x.proofs.get(q.authorityId).attendance;
 const {epoch,shiftId,assignmentId,cid,generation,employerId,roleKey,startMs,endMs}=a;
 const linked={epoch,shiftId,assignmentId,cid,generation,employerId,roleKey,startMs,endMs};
 const event={...linked,scope:attendanceScope,source:'isolated-service-owner',formal:false,receiptId:'clinic-receipt-1',
  verifiedEvent:{ok:true,service:'clinic',phase:'completed',performedAt:startMs+1000,completedShift:false,payable:false}};
 const done=completionRequest(x,q,{serviceRecord:event}),p=x.proofs.get(done.authorityId);
 const record=p.attendanceRecord;
 delete p.attendanceRecord;
 assert.equal(e.settleShift(done).reason,'shift-completion-not-confirmed');
 p.attendanceRecord={...record,intervals:[record.intervals[0],record.intervals.at(-1)]};
 assert.equal(e.settleShift(done).reason,'attendance-gap-or-unverified-interval');
 p.attendanceRecord={...record,intervals:record.intervals.map((i,n)=>n===11?{...i,fullCoverage:false}:i)};
 assert.equal(e.settleShift(done).reason,'attendance-gap-or-unverified-interval');
 p.attendanceRecord={...record,intervals:record.intervals.map((i,n)=>n===11?{...i,epoch:'stale-world'}:i)};
 assert.equal(e.settleShift(done).reason,'attendance-gap-or-unverified-interval');
 p.attendanceRecord=record;p.serviceRecord={...event,cid:'cid-b'};
 assert.equal(e.settleShift(done).reason,'required-service-event-not-verified');
 p.serviceRecord={...event,verifiedEvent:{...event.verifiedEvent,payable:true}};
 assert.equal(e.settleShift(done).reason,'required-service-event-not-verified');
 assert.equal(e.wallet('wallet-a'),70);assert.equal(e.funding('hospital').held,12);
 p.serviceRecord=event;assert.equal(e.settleShift(done).paid,12);
 // The very next real shift stays blocked by the same unit's available
 // money. No advance from the general treasury or newly created cash.
 const args={assignmentId,expectedEmployerRevision:5,shiftId:'hospital-3',startMs:endMs+3,endMs:endMs+3+shiftMs};
 x.world.worldMs=args.startMs;
 const next=x.request('reserve',args,{attendance:{...a,...args,checkedInAt:args.startMs}});
 assert.equal(e.reserveShift(next).reason,'unfunded-shift');
 assert.equal(e.funding('hospital').balance,5);assert.equal(e.wallet('wallet-a'),82);
});
