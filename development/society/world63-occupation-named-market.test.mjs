// Requires the already-assembled #432 career + #453 identity modules.
// CITY_NATIONAL=1 XILE_POP_NAMED_MARKET_E2E=1 node --test <this file>
// Optional XILE_POP_NATIVE_D1_MODULE=<installed miniflare v5 module> uses
// actual local workerd D1 rather than the SQLite adapter. No remote binding.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {create,act,advance} from './model.mjs';
import {processDeliveries} from './enterprise.mjs';
import {districtSites} from '../../site/city2d-development.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {occupationScope,occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {occupationEconomyScope as economyScope,occupationCurrency,popPilotMode} from './world63-occupation-economy-contract.mjs';
import {createD1OccupationEconomy,initializeD1OccupationPilot,namedMarketLifecycleScope as marketScope} from './world63-occupation-market-economy-d1.mjs';
import {payrollEvidenceScope} from './world63-occupation-payroll-evidence.mjs';
import {enterpriseReviewScope,observeEnterpriseLabour,reviewEnterpriseLabour} from './world63-occupation-market-feedback.mjs';

const optional=process.env.XILE_POP_NAMED_MARKET_E2E==='1';
const city=2,districtId='YD-XL-03-D04',pilotId='named-shop-market',epoch='synthetic.pop.shopmarket.v1',
 principal='private-market-simulation-authority',roleKey='base:0',sector=6,localIds=['local-8350-10885-0','local-8349-10886-0'];
const tag={scope:economyScope,formal:false};
const load=file=>import(new URL(file,import.meta.url)),sql=file=>readFileSync(new URL(file,import.meta.url),'utf8');

function splitStatements(text){
 const p=spawnSync('python3',['-c',
  'import sys,sqlite3,json\ns=sys.stdin.read();start=0;r=[]\nfor i,c in enumerate(s):\n if c==";" and sqlite3.complete_statement(s[start:i+1]):\n  r.append(s[start:i+1].strip());start=i+1\nif any(x.strip() and not x.strip().startswith("--") for x in s[start:].splitlines()):raise ValueError("incomplete migration")\nprint(json.dumps(r))'
 ],{input:text,encoding:'utf8'});
 if(p.status!==0)throw Error('migration split failed: '+p.stderr);
 return JSON.parse(p.stdout);
}
async function dedicatedDB(t){
 const native=process.env.XILE_POP_NATIVE_D1_MODULE;
 if(native){
  const {Miniflare}=await import(native),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{
   name:'local-named-market-fixture',compatibilityDate:'2025-04-01',
   manifest:{mainModule:'local.mjs',modules:{'local.mjs':{type:'esm',contents:'export default {fetch(){return new Response("local only")}}'}}},
   env:{POP_PILOT_DB:{type:'d1',id:'38383838-3838-4838-8838-383838383838',dev:{remote:false}}}
  }}]});
  t.after(()=>mf.dispose());return mf.getD1Database('POP_PILOT_DB');
 }
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
 const prep=(q,args=[])=>({
  bind(...a){return prep(q,a)},async first(){return sqlite.prepare(q).get(...args)??null},
  async all(){return {success:true,results:sqlite.prepare(q).all(...args)}},
  _run(){return {success:true,meta:{changes:sqlite.prepare(q).run(...args).changes}}},
  async run(){return this._run()},_apply(){return /^\s*(SELECT|WITH)\b/i.test(q)||/\bRETURNING\b/i.test(q)?this.all():this._run()}
 });
 return {prepare:prep,async batch(stmts){sqlite.exec('BEGIN IMMEDIATE');try{
  const results=await Promise.all(stmts.map(s=>s._apply()));sqlite.exec('COMMIT');return results;
 }catch(e){sqlite.exec('ROLLBACK');throw e}}};
}
function realBusinessSource(highBudget){
 const first=districtSites.find(s=>s.city===city&&s.slot===2),
 second=districtSites.find(s=>s.city===city&&s.i===first.i&&s.j===first.j&&s.slot===3);
 assert.ok(first&&second&&first.id!==second.id);
 const s=create(0),sites=[first,second],bank=new Map();
 s.development??={};for(const f of s.firms)f.stock=64;
 for(const lot of sites)s.development[lot.id]={kind:1,phase:'open'}; // authorized synthetic construction fixtures
 let revision=1;
 const issue=(lot,id,op,arg={})=>{
  if(!bank.has(id))bank.set(id,1000);
  const delta=act(s,id,{type:'enterprise',id:lot.id,op,...arg},null,{room:lot.id+':1',x:420,y:250});
  bank.set(id,bank.get(id)+delta);assert.ok(bank.get(id)>=0);revision++;return delta;
 };
 const openings=[];
 for(let i=0;i<sites.length;i++){
  const lot=sites[i],owner='independent-enterprise-owner-'+i;
  assert.equal(issue(lot,owner,'register'),-120);assert.equal(issue(lot,owner,'open'),0);
  openings.push(observeEnterpriseLabour(s,{scope:enterpriseReviewScope,door:lot.id,epoch,version:revision}));
  assert.equal(issue(lot,owner,'order'),0);assert.equal(s.enterprises[lot.id].stock,0);
 }
 const due=Math.max(...sites.map(l=>s.enterprises[l.id].delivery.due));assert.ok(due>0&&due<shiftMs);
 s.now=due;assert.equal(processDeliveries(s,due),true);
 for(let i=0;i<sites.length;i++){
  const lot=sites[i],owner='independent-enterprise-owner-'+i;
  for(let j=0;j<5-i;j++)assert.equal(issue(lot,'market-customer-'+i+'-'+j,'buy',{price:18}),-18);
  assert.equal(issue(lot,owner,'close'),0);
 }
 advance(s,shiftMs);
 const offers=sites.map((lot,i)=>{
  assert.equal(issue(lot,'independent-enterprise-owner-'+i,'open'),0);
  const closed=observeEnterpriseLabour(s,{scope:enterpriseReviewScope,door:lot.id,epoch,version:revision});
  const allocated=i===0?highBudget:18,wage=i===0?24:12;
  assert.ok(closed.ok&&openings[i].ok);
  const reviewed=reviewEnterpriseLabour({opening:openings[i],closing:closed,
   positions:{scope:enterpriseReviewScope,epoch,unit:closed.unit,version:closed.version,
    existingEmployer:true,verifiedAppointments:true,sector,role:0,capacity:1,staff:0,unitsPerPost:2,hiring:true},
   funding:{scope:enterpriseReviewScope,epoch,unit:closed.unit,version:closed.version,
    kind:'operating-payroll-budget',approved:true,currency:occupationCurrency,availableForWages:allocated,nextShiftCommitments:0}});
  assert.ok(reviewed.ok,JSON.stringify(reviewed));assert.equal(reviewed.actualAppointmentsChanged,0);
  assert.equal(closed.cash,i===0?157:140);assert.equal(reviewed.evidence.netProfit,i===0?37:20);
  // Existing real game business books are the verified fixture source.
  // The independently approved funding envelope and salary are explicit
  // simulation choices; never convert the proposal or all cash into jobs.
  return {id:'pilot:'+pilotId+':'+lot.id,door:lot.id,physicalBlock:[lot.i,lot.j],wage,bookCash:closed.cash,
   bookProfit:reviewed.evidence.netProfit,budget:allocated,sourceRef:'synthetic-closed-book:'+lot.id};
 });
 assert.deepEqual(offers[0].physicalBlock,offers[1].physicalBlock);
 return offers;
}
async function setup(t,{highBudget=24}={}){
 assert.equal(process.env.CITY_NATIONAL,'1');
 const db=await dedicatedDB(t),scope={pilotId,epoch,mode:popPilotMode},
  {planNamedMarket,namedMarketCommand}=await load('world63-occupation-named-market.mjs'),
  {readLocalResidentEvidence}=await load('world63-occupation-local-identity.mjs'),
  {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity}=
   await load('world63-occupation-pilot-identity-d1.mjs');
 await db.batch([db.prepare('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)'),
  db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(pilotId,epoch,popPilotMode)]);
 for(const file of ['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql'])
  await db.batch(splitStatements(sql(file)).map(q=>db.prepare(q)));
 const ids=[];
 for(let i=0;i<localIds.length;i++){
  const localId=localIds[i],map=readLocalResidentEvidence({city,localId});
  assert.ok(map.ok&&map.mapIdentity.student===false);
  const proof={source:'synthetic-independent-civil-register',localId,proofId:'approved-market-person-'+i,proofRevision:1,
   actorIndex:4010+i,generation:1,city,districtId,originDistrictId:null,homePlotId:map.home.plotId,age:30+i,
   education:12,experience:3,minWage:12,certificates:[],preferences:Array.from({length:12},(_,k)=>k===sector?1000:0),
   employmentStatus:'unemployed'};
  const admitted=await registerApprovedPilotLocalProof(db,scope,proof,approvedPilotIdentityBootstrap);
  assert.ok(admitted.ok,JSON.stringify(admitted));
  const active=await activatePilotLocalIdentity(db,{...scope,localId,requestId:'activate-market-person-'+i,
   proofId:proof.proofId,proofRevision:1,expectedRevision:0});assert.ok(active.ok,JSON.stringify(active));
  const verified=await readPilotLocalIdentity(db,{...scope,localId});assert.ok(verified.ok,JSON.stringify(verified));
  ids.push(verified);
 }
 assert.notEqual(ids[0].cid,ids[1].cid);
 const plan=occupationCapacityPlan(),base=populationGroup(plan,city,districtId);
 assert.ok(base&&base.counts.unclassified>=2);
 const g=populationGroup(plan,city,districtId,{minor:0,retired:0,unemployed:2,otherInactive:0,
  unclassified:base.counts.unclassified-2});
 g.pinned={...g.counts,unemployed:0};assert.ok(g.jobs[sector]-g.counts['employed:'+sector]>=2);
 // A separately classified copy of one model count envelope, *not* a
 // finding that the adjacent streets are their residents' formal district.
 const offers=realBusinessSource(highBudget);
 const seed={...tag,epoch,groups:[g],members:ids.map((i,k)=>({...tag,localId:i.localId,cid:i.cid,generation:i.generation,
  identityRevision:i.identityRevision,wallet:'synthetic-market-wallet-'+k})),
  wallets:ids.map((i,k)=>({...tag,id:'synthetic-market-wallet-'+k,balance:5})),
  employers:offers.map(o=>({...tag,id:o.id,existing:true,city,districtId,sector,revision:1,capacity:1,open:true,hiring:true,
   institution:'enterprise',funding:{kind:'operating',sourceRef:o.sourceRef,isolated:true,amount:o.bookCash,retained:o.bookCash-o.budget},
   roles:[{key:roleKey,capacity:1,verifiedIncumbents:0,wagePerShift:o.wage,currency:occupationCurrency}],
   worksite:{city,sector,plotId:o.door,floor:1},desk:{source:'mapped-default-service-point',room:o.door+':1',position:[420,250]},
   shifts:[{startMinute:480,durationMinutes:shiftMs/60000}]}))};
 const approvals=new Map(),clock={worldMs:Date.UTC(2026,11,25),paused:false},
 opts={requestedScope:economyScope,pilotId,epoch,serverPrincipal:principal,plan,namedMarketMode:marketScope,
  readAuthority:k=>approvals.get(k),readClock:()=>({scope:economyScope,epoch,...clock})};
 assert.ok((await initializeD1OccupationPilot(db,{...opts,seed})).ok);
 const make=()=>createD1OccupationEconomy(db,opts),body=async()=>JSON.parse((await db.prepare('SELECT body FROM pop_pilot_economy_head').first()).body);
 const n=async table=>(await db.prepare('SELECT count(*) AS n FROM '+table).first()).n;
 const policies={scope:marketScope,formal:false,syntheticOnly:true,epoch,city,districtId,workingAge:18,retirementAge:65,
  employers:offers.map(o=>({id:o.id,city,districtId,sector,roles:[{roleKey,policy:{minAge:18,minEducation:0,minExperience:0,
   rank:0,openings:1,capacity:1,certificates:[]}}]}))};
 const decide=async(index,action='seek',authorized=true)=>planNamedMarket(await make().careerSnapshot(),
  {civil:ids[index],approval:{...policies,voluntarySeparation:authorized},action});
 function authorize(k,planned,nextAssignmentId=null){
  const built=namedMarketCommand(planned,{principal,requestId:'market-request-'+k,authorityId:'market-proof-'+k,nextAssignmentId});
  assert.ok(built,JSON.stringify(planned));const {command,kind}=built,{requestId,authorityId,...intent}=command;
  approvals.set(authorityId,{scope:economyScope,epoch,id:authorityId,kind,approved:true,intent,
   reason:planned.decision.reason==='separation'?'voluntary-separation':planned.prior?'worker-chosen-transfer':'hire',
   workerChoiceVerified:true,currentMarketPlanVerified:true,assignmentEndConfirmed:true,noActiveDutyOrJourney:true,
   eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
  return built;
 }
 const submit=b=>make()[b.kind==='market-hire'?'applyNamedMarketHire':'applyNamedMarketChange'](b.command);
 function other(kind,k,intent,proof){
  const authorityId='proof-'+k,requestId='request-'+k,q={principal,...intent};
  approvals.set(authorityId,{scope:economyScope,epoch,id:authorityId,kind,approved:true,intent:q,...proof});
  return {...q,authorityId,requestId};
 }
 const start=await body();
 async function verify(active){
  const s=await body(),assignments=s.assignments.filter(a=>a.active);
  assert.equal(assignments.length,active);assert.equal(new Set(assignments.map(a=>a.cid)).size,active);
  assert.equal(s.group.population,g.population);assert.equal(Object.values(s.group.counts).reduce((x,y)=>x+y,0),g.population);
  assert.equal(s.group.counts.unemployed,2-active);
  assert.equal(s.group.counts['employed:'+sector],g.counts['employed:'+sector]+active);
  assert.deepEqual(s.wallets,start.wallets);assert.deepEqual(s.employers.map(e=>e.balance),start.employers.map(e=>e.balance));
  for(const e of s.employers)assert.equal(e.roles[0].placed,assignments.filter(a=>a.employerId===e.id).length);
  return s;
 }
 return {db,ids,offers,make,decide,authorize,submit,other,clock,body,n,verify,start};
}

test('actual adjacent shop books, two map residents and the existing career ranking close employment, voluntary exit, transfer and rehire',
 {skip:!optional},async t=>{
 const f=await setup(t),[high,low]=f.offers;
 const a=await f.decide(0);assert.ok(a.ok,JSON.stringify(a));assert.equal(a.decision.employerId,high.id);
 const aHire=f.authorize('hire-a',a,'market-assignment-a-first');
 assert.ok((await f.submit(aHire)).ok);await f.verify(1);
 const b=await f.decide(1);assert.ok(b.ok,JSON.stringify(b));assert.equal(b.decision.employerId,low.id);
 const bHire=f.authorize('hire-b',b,'market-assignment-b-first');assert.ok((await f.submit(bHire)).ok);
 await f.verify(2);assert.equal((await f.decide(1)).reason,'no-eligible-improving-vacancy');
 // A deliberately invalid local test authorization cannot bypass the full
 // higher-paid employer or partially deactivate the source appointment.
 const bSeat=await f.make().readAssignmentForPilot('market-assignment-b-first'),
  full=await f.make().quote(high.id,roleKey),beforeInvalid=JSON.stringify(await f.body());
 const impossible=f.other('market-change','full-target-fixture',{
   localId:f.ids[1].localId,cid:f.ids[1].cid,generation:f.ids[1].generation,expectedIdentityRevision:f.ids[1].identityRevision,
   assignmentId:bSeat.assignmentId,expectedAssignmentRevision:bSeat.assignmentRevision,expectedGroupRevision:bSeat.populationRevision,
   expectedEconomyRevision:bSeat.economyRevision,source:{employerId:low.id,roleKey,expectedRevision:bSeat.employerRevision},
   target:{employerId:high.id,roleKey,expectedRevision:full.employerRevision},nextAssignmentId:'test-full-target-refused'
  },{reason:'worker-chosen-transfer',workerChoiceVerified:true,currentMarketPlanVerified:true,assignmentEndConfirmed:true,
   noActiveDutyOrJourney:true,eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
 assert.equal((await f.make().applyNamedMarketChange(impossible)).reason,'qualification-or-vacancy-unavailable');
 assert.equal(JSON.stringify(await f.body()),beforeInvalid);
 assert.equal((await f.decide(0,'separate',false)).reason,'no-confirmed-separation');
 const staleExit=f.authorize('exit-before-finance',await f.decide(0,'separate'));
 // An independently approved synthetic *unworked* escrow fixture tests
 // the outstanding-pay guard. This is not real attendance or wages.
 const seat=await f.make().readAssignmentForPilot('market-assignment-a-first'),startMs=f.clock.worldMs,endMs=startMs+shiftMs,shiftId='unworked-market-hold';
 const h={epoch,shiftId,assignmentId:seat.assignmentId,cid:seat.cid,generation:seat.generation,employerId:seat.employerId,
  employerContractRevision:seat.employerContractRevision,roleKey,startMs,endMs};
 const hold=f.other('reserve','unworked-commitment',{assignmentId:seat.assignmentId,shiftId,startMs,endMs,
  expectedEmployerRevision:seat.employerRevision},{attendance:{...h,scope:payrollEvidenceScope,source:'isolated-employer-attendance',
   kind:'confirmed-shift-start',checkedInAt:startMs,confirmedOnDuty:true,scheduledOnly:false}});
 assert.equal((await f.make().reserveShift(hold)).held,24);
 assert.equal((await f.submit(staleExit)).reason,'stale-market-quote-snapshot');
 const blocked=f.authorize('exit-held',await f.decide(0,'separate'));
 assert.equal((await f.submit(blocked)).reason,'unsettled-assignment-shift');await f.verify(2);
 const now=await f.make().readAssignmentForPilot(seat.assignmentId);
 assert.ok((await f.make().voidShift(f.other('void','unworked-cancel',{shiftId,expectedEmployerRevision:now.employerRevision},
  {cancelledUnworked:true,completedWork:false}))).ok);
 const left=f.authorize('exit-a',await f.decide(0,'separate')),out=await f.submit(left);
 assert.ok(out.ok,JSON.stringify(out));assert.equal(out.disposition,'voluntarily-separated');
 await f.verify(1);assert.equal(await f.make().readAssignmentForPilot(seat.assignmentId),null);
 const swap=await f.decide(1);assert.ok(swap.ok,JSON.stringify(swap));assert.equal(swap.decision.employerId,high.id);
 const move=f.authorize('b-chooses-better-wage',swap,'market-assignment-b-better'),moved=await f.submit(move);
 assert.ok(moved.ok,JSON.stringify(moved));assert.equal(moved.disposition,'transferred');
 assert.equal(await f.make().readAssignmentForPilot('market-assignment-b-first'),null);
 const nextB=await f.make().readAssignmentForPilot('market-assignment-b-better');
 assert.equal(nextB.cid,f.ids[1].cid);assert.equal(nextB.wagePerShift,24);await f.verify(1);
 const again=await f.decide(0);assert.ok(again.ok,JSON.stringify(again));assert.equal(again.decision.employerId,low.id);
 const rehired=f.authorize('rehire-a',again,'market-assignment-a-second');
 assert.ok((await f.submit(rehired)).ok);const final=await f.verify(2),before=JSON.stringify(final);
 assert.equal((await f.submit(left)).replayed,true);assert.equal((await f.submit(move)).replayed,true);
 assert.equal((await f.submit(aHire)).replayed,true);assert.equal(JSON.stringify(await f.body()),before);
 assert.equal(await f.n('pop_pilot_economy_receipts'),7);
 assert.equal(final.employers.reduce((n,e)=>n+e.wagesPaid,0),0);
 console.log(JSON.stringify({scope:'isolated-local-named-market',realRegisteredShopDoors:f.offers.map(o=>o.door),
  sameMappedBlock:true,independentBookCash:f.offers.map(o=>o.bookCash),actualRecordedNetProfit:f.offers.map(o=>o.bookProfit),
  approvedWageOffers:f.offers.map(o=>o.wage),namedHires:3,voluntaryExit:1,atomicTransfer:1,
  realMapResidents:2,populationConserved:true,isolatedWagePayments:0,formalWrites:0}));
});

test('actual higher offer with insufficient approved budget is not an available hire; no phantom vacancies',
 {skip:!optional},async t=>{
 const f=await setup(t,{highBudget:11}),[high,low]=f.offers;
 const q=await f.make().quote(high.id,roleKey);assert.equal(q.vacancies,1);assert.equal(q.affordableShifts,0);
 const a=await f.decide(0);assert.ok(a.ok,JSON.stringify(a));assert.equal(a.decision.employerId,low.id);
 const hire=f.authorize('funded-lower',a,'lower-market-funded');assert.ok((await f.submit(hire)).ok);
 await f.verify(1);assert.equal((await f.decide(1)).reason,'no-eligible-improving-vacancy');
 assert.equal((await f.make().quote(high.id,roleKey)).vacancies,1);assert.equal(await f.n('pop_pilot_economy_receipts'),1);
});

test('two named candidates selecting the same higher offer from one economy snapshot cannot double-fill a seat',
 {skip:!optional},async t=>{
 const f=await setup(t),[high,low]=f.offers;
 const [a,b]=await Promise.all([f.decide(0),f.decide(1)]);assert.equal(a.decision.employerId,high.id);assert.equal(b.decision.employerId,high.id);
 const commands=[f.authorize('race-a',a,'race-assignment-a'),f.authorize('race-b',b,'race-assignment-b')];
 const results=await Promise.all(commands.map(c=>f.submit(c)));
 assert.equal(results.filter(r=>r.ok).length,1,JSON.stringify(results));await f.verify(1);
 const loser=results[0].ok?1:0;const next=await f.decide(loser);
 assert.ok(next.ok,JSON.stringify(next));assert.equal(next.decision.employerId,low.id);
 assert.ok((await f.submit(f.authorize('race-replanned',next,'race-assignment-retry'))).ok);
 await f.verify(2);assert.equal(await f.n('pop_pilot_economy_receipts'),2);
});

test('named market rejects a newly present future/partial owner view in real dedicated D1 without consuming the approved request',{skip:!optional},async t=>{
 const f=await setup(t),candidate=await f.decide(0),request=f.authorize('unrecognized-lifecycle-schema',candidate,'unrecognized-lifecycle-assignment');
 const before=JSON.stringify(await f.body());
 // A partial future service migration may leave only a durable owner view,
 // or only the academic student table before any action/lesson.
 await f.db.batch([f.db.prepare('CREATE TABLE PoP_PiLoT_AcAdEmIc_StUdEnT(canary INTEGER)'),
  f.db.prepare('CREATE VIEW PoP_PiLoT_ClEaNeR_OwNeR AS SELECT canary FROM PoP_PiLoT_AcAdEmIc_StUdEnT')]);
 const result=await f.submit(request);assert.equal(result.reason,'named-market-lifecycle-not-admitted');
 assert.equal(await f.n('pop_pilot_economy_receipts'),0);assert.equal(JSON.stringify(await f.body()),before);
 await f.verify(0);
});


test('protected fixed progression through actual market owner and private D1, no arbitrary input; durable reload',{skip:!optional},async t=>{
 const f=await setup(t),{createProtectedNamedMarket,namedMarketPath}=await import('./world63-occupation-named-market-gateway.mjs');
 const {writeFileSync}=await import('node:fs');
 if(process.env.XILE_MARKET_CAPTURE){
  const tables=(await f.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()).results.map(x=>x.name);
  const data={pilotId,epoch,mode:popPilotMode,schema:['CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)',...splitStatements(sql('world63-occupation-pilot-identity-d1.sql')),...splitStatements(sql('world63-occupation-economy-pilot.sql'))],rows:{}};
  for(const table of tables)data.rows[table]=(await f.db.prepare('SELECT * FROM '+table).all()).results;
  writeFileSync(process.env.XILE_MARKET_CAPTURE,JSON.stringify(data));
 }
 const env={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',WORLD63_POP_MARKET_ACTIVE:popPilotMode,WORLD63_POP_MARKET_ID:pilotId,WORLD63_POP_MARKET_EPOCH:epoch,WORLD63_POP_MARKET_UID:'owner',POP_MARKET_PILOT_DB:f.db,XILE_DB:{prepare(){throw Error('formal accessed')}}};
 const handler=createProtectedNamedMarket({authorize:r=>r.headers.get('x-test-user')});
 const get=(auth='owner')=>handler(new Request('https://example.invalid'+namedMarketPath,{headers:{'X-Xile-Map-Mode':'national-63','x-test-user':auth}}),env);
 const call=(action,extra={})=>handler(new Request('https://example.invalid'+namedMarketPath,{method:'POST',headers:{'X-Xile-Map-Mode':'national-63','x-test-user':'owner','content-type':'application/json',origin:'https://example.invalid'},body:JSON.stringify({action,requestId:'test-market-123456789012',...extra})}),env);
 assert.equal((await get('other')).status,404);
 assert.equal((await call('hire-a',{wage:999})).status,400);
 assert.equal((await get()).status,200);
 const actions=['hire-a','hire-b','exit-a','transfer-b','rehire-a'];
 for(let i=0;i<actions.length;i++){
  const result=(await (await call(actions[i])).json()).pilot;
  assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.stage,i+1);
  assert.equal((await (await call(actions[i])).json()).pilot.ok,false);
  const durable=(await (await get()).json()).pilot;assert.equal(durable.stage,i+1);
 }
 await f.verify(2);assert.equal(await f.n('pop_pilot_economy_receipts'),5);
});

test('market entry is fail-closed for every existing physical trial alias, mixed flags and wrong UID',async()=>{
 const {namedMarketPage,createProtectedNamedMarket,namedMarketPath}=await import('./world63-occupation-named-market-gateway.mjs');
 const stub=()=>({prepare(){throw Error('must not read aliased or unapproved storage')},batch(){throw Error('must not write')}});
 const env={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',WORLD63_POP_MARKET_ACTIVE:popPilotMode,WORLD63_POP_MARKET_ID:pilotId,WORLD63_POP_MARKET_EPOCH:epoch,WORLD63_POP_MARKET_UID:'owner',POP_MARKET_PILOT_DB:stub(),XILE_DB:stub(),POP_PILOT_DB:stub(),POP_CLINIC_PILOT_DB:stub(),POP_CLEANING_PILOT_DB:stub(),POP_LIFECYCLE_DB:stub()};
 const page=q=>new URL('https://example.invalid/open-world?'+q),valid='pop-market-pilot=1';
 assert.equal(namedMarketPage(page(valid),env,'owner'),true);
 for(const q of ['','pop-market-pilot=0',valid+'&'+valid,...['pop-pilot','pop-service-pilot','pop-clinic-pilot','pop-cleaning-pilot','pop-lifecycle-pilot'].map(k=>valid+'&'+k+'=1')])assert.ok(!namedMarketPage(page(q),env,'owner'));
 assert.ok(!namedMarketPage(page(valid),env,'ordinary'));
 let auth=0;const gateway=createProtectedNamedMarket({authorize:()=>{auth++;return 'owner'}});
 for(const binding of ['XILE_DB','POP_PILOT_DB','POP_CLINIC_PILOT_DB','POP_CLEANING_PILOT_DB','POP_LIFECYCLE_DB']){
  const aliased={...env,POP_MARKET_PILOT_DB:env[binding]};
  assert.ok(!namedMarketPage(page(valid),aliased,'owner'));
  assert.equal((await gateway(new Request('https://example.invalid'+namedMarketPath),aliased)).status,404);
 }
 assert.equal(auth,0);
});
