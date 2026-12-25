import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const activeModule=process.env.XILE_POP_NATIVE_D1_MODULE;
const load=name=>import(new URL(name,import.meta.url));
const schemaOrder=[
 'world63-occupation-pilot-identity-d1.sql',
 'world63-occupation-economy-pilot.sql',
 'world63-occupation-duty-d1.sql',
 'world63-occupation-pilot-scene.sql',
 'world63-occupation-pilot-academic.sql',
 'world63-occupation-work-pilot.sql',
 'world63-occupation-work-academic-pilot.sql'
];
function testSchemaStatements(){
 // SQLite's own statement-complete check preserves trigger bodies instead
 // of letting a line splitter silently omit half a migration.
 const inputs=Object.fromEntries(schemaOrder.map(name=>[name,readFileSync(new URL(name,import.meta.url),'utf8')]));
 const p=spawnSync('python3',['-c',`import json,sqlite3,sys
result={}
for name,source in json.load(sys.stdin).items():
 out=[]; start=0
 for end,character in enumerate(source):
  if character==";" and sqlite3.complete_statement(source[start:end+1]):
   out.append(source[start:end+1].strip()); start=end+1
 if any(line.strip() and not line.strip().startswith("--") for line in source[start:].splitlines()):
  raise ValueError("Incomplete schema: "+name)
 result[name]=out
print(json.dumps(result))`],{input:JSON.stringify(inputs),encoding:'utf8'});
 if(p.status!==0)throw new Error('SQLite trigger-aware setup failed: '+p.stderr);
 return JSON.parse(p.stdout);
}
test('real local workerd D1 joins scene, classroom and isolated payroll without enabling any formal changes',
 {skip:activeModule?false:'Set XILE_POP_NATIVE_D1_MODULE in an assembled protected pilot checkout'},async t=>{
 const {Miniflare}=await import(activeModule);
 const dict=testSchemaStatements();
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{
  name:'local-only-payroll-test',compatibilityDate:'2025-04-01',
  manifest:{mainModule:'offline.mjs',modules:{'offline.mjs':{type:'esm',contents:'export default {fetch(){return new Response("offline only")}}'}}},
  env:{POP_PILOT_DB:{type:'d1',id:'11111111-1111-4111-8111-111111111111',dev:{remote:false}},
   XILE_DB:{type:'d1',id:'22222222-2222-4222-8222-222222222222',dev:{remote:false}}}
 }}]});
 t.after(async()=>{await mf.dispose();});
 const d1=await mf.getD1Database('POP_PILOT_DB'),formal=await mf.getD1Database('XILE_DB');
 const get=(sql,...args)=>d1.prepare(sql).bind(...args).first();
 const n=async table=>(await get('SELECT count(*) AS n FROM '+table)).n;
 const {prepareTrialCity2Bootstrap,bootstrapTrialCity2Identities,approvedTrialCity2Bootstrap}=await load('world63-occupation-trial-city2-bootstrap.mjs');
 const {createD1OccupationEconomy,initializeD1OccupationPilot}=await load('world63-occupation-economy-d1.mjs');
 const {occupationEconomyScope,popPilotMode}=await load('world63-occupation-economy-contract.mjs');
 const {occupationCapacityPlan}=await load('world63-occupation-roster.mjs');
 const {pilotEconomyPlan}=await load('world63-career-pilot.mjs');
 const {createOccupationPilotRuntime}=await load('world63-occupation-pilot-runtime.mjs');
 const {occupationPilotPath}=await load('world63-occupation-pilot-gateway.mjs');
 const {createPilotSceneOwner}=await load('world63-occupation-pilot-scene.mjs');
 const {createPilotAcademicOwner,registerApprovedPilotStudent,academicBootstrap}=await load('world63-occupation-pilot-academic.mjs');
 const {readLocalResidentEvidence}=await load('world63-occupation-local-identity.mjs');
 const {createPilotPayrollCoordinator,payrollPilotScope}=await load('world63-occupation-pilot-payroll.mjs');
 const start=Date.UTC(2026,11,25),initialClock=start-1800000;
 await formal.batch([
  formal.prepare('CREATE TABLE users(uid TEXT PRIMARY KEY)'),
  formal.prepare('CREATE TABLE society_world(revision INTEGER NOT NULL)'),
  formal.prepare('INSERT INTO society_world VALUES (3086)'),
  formal.prepare('CREATE TABLE wallet_sentinel(amount INTEGER NOT NULL)'),
  formal.prepare('INSERT INTO wallet_sentinel VALUES (9876)')
 ]);
 const official=async()=>[(await formal.prepare('SELECT revision FROM society_world').first()).revision,(await formal.prepare('SELECT amount FROM wallet_sentinel').first()).amount];
 const before=await official();
 const approved=prepareTrialCity2Bootstrap();assert.ok(approved.ok,JSON.stringify(approved));
 const {pilotId,epoch,mode}=approved.scope;
 await d1.batch([
  d1.prepare('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)'),
  d1.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(pilotId,epoch,mode)
 ]);
 for(const [name,statements] of Object.entries(dict)){
  try{
   await d1.batch(statements.map(s=>d1.prepare(s)));
  }catch(e){throw new Error('native private D1 migration failed: '+name,{cause:e})}
 }
 const head=()=>get('SELECT * FROM pop_pilot_duty_head');
 await d1.prepare('INSERT INTO pop_pilot_duty_head VALUES(?,?,?,?,?,?)').bind(epoch,'private-pop-duty-d1-v1',1,1,initialClock,0).run();
 const boot=await bootstrapTrialCity2Identities(d1,approvedTrialCity2Bootstrap);assert.ok(boot.ok,JSON.stringify(boot));
 const scope=boot.scope,localIds=approved.proofs.map(p=>p.localId);
 const opts={requestedScope:occupationEconomyScope,pilotId,epoch,
  plan:pilotEconomyPlan(occupationCapacityPlan(),boot.pilot),serverPrincipal:approved.manifest.principal};
 const initialized=await initializeD1OccupationPilot(d1,{...opts,seed:boot.economySeed});
 assert.ok(initialized.ok,JSON.stringify({initialized,actualHeadRows:await n('pop_pilot_economy_head')}));
 const again=await initializeD1OccupationPilot(d1,{...opts,seed:boot.economySeed});
 assert.equal(again.reason,'pilot-already-initialized-or-gate-closed');
 assert.equal(await n('pop_pilot_economy_head'),1);

 const career={pilotId,epoch,formal:false,syntheticOnly:true,localIds,policy:approved.manifest,modelCopyDistrictId:approved.modelCopyDistrictId,sourceRef:approved.sourceRef,physicalMapWorksite:approved.physicalMapWorksite};
 const env={XILE_DB:formal,POP_PILOT_DB:d1,WORLD63_POP_PILOT_UID:'local-fixture-owner',WORLD63_POP_PILOT_ACTIVE:popPilotMode,
  WORLD63_POP_PILOT_ID:pilotId,WORLD63_POP_PILOT_EPOCH:epoch};
 const gateway=()=>createOccupationPilotRuntime({manifest:career,authorize:req=>req.headers.get('x-fixture-auth')??null});
 const localId=localIds[0],rq=requestId=>({selection:localId,requestId});
 const submit=async(uid,body,current=env)=>{
  const r=await gateway()(new Request('https://xile.invalid'+occupationPilotPath,{method:'POST',
   headers:{'x-fixture-auth':uid,'origin':'https://xile.invalid','content-type':'application/json','x-xile-map-mode':'national-63'},
   body:JSON.stringify(body)}),current);
  return {http:r.status,body:await r.json()};
 };
 assert.equal((await submit('unadmitted',{action:'seek-work',...rq('should-be-concealed')})).http,404);
 const aliases=await submit('local-fixture-owner',{action:'seek-work',...rq('native-local-real-binding-guard')},{...env,POP_PILOT_DB:formal});
 assert.ok([404,503].includes(aliases.http));
 assert.deepEqual(await official(),before);
 const careerStart=await submit('local-fixture-owner',{action:'seek-work',...rq('native-local-d1-hire')});
 assert.ok(careerStart.body.pilot.ok,JSON.stringify(careerStart));
 const scene=()=>createPilotSceneOwner(d1,scope);
 let commute=await scene().startCommute(rq('native-commute'));
 assert.ok(commute.ok,JSON.stringify(commute));
 let segments=0;
 for(;segments<30&&commute.scene.phase!=='arrived';segments++){
  commute=await scene().advanceCommute(rq('native-physical-walk-'+segments));assert.ok(commute.ok,JSON.stringify(commute));
 }
 assert.equal(commute.scene.phase,'arrived');assert.equal(commute.scene.crossedDoors,2);
 let waits=0;
 for(;waits<6&&(await head()).world_ms<start;waits++){
  const w=await scene().waitForShift(rq('native-real-wait-unpaid-'+waits));assert.ok(w.ok,JSON.stringify(w));
 }
 const arrival=await scene().checkIn(rq('native-real-checkin'));assert.ok(arrival.ok,JSON.stringify(arrival));
 assert.equal((await head()).world_ms,start);
 const allows=new Set(),pay=()=>createPilotPayrollCoordinator(d1,{...scope,serverPrincipal:opts.serverPrincipal,
  localIds,clockMode:'approved-isolated-test-clock',authorize:ticket=>ticket.scope===payrollPilotScope&&ticket.selection===localId&&allows.has(ticket.requestId)});
 const action=(act,requestId)=>{allows.add(requestId);return pay().operate({action:act,...rq(requestId)})};
 assert.equal((await pay().operate({action:'hold-shift',...rq('untrusted-no-grant')})).code,'payroll-action-not-authorized');
 const held=await action('hold-shift','native-reserve-held-authorized');assert.ok(held.ok,JSON.stringify(held));
 assert.equal(held.wageReserved,12);
 for(let i=0;i<18;i++){
  const work=await action('advance-work','native-authorized-desk-'+i);assert.ok(work.ok,JSON.stringify(work));
  assert.equal(work.naturalElapsed,false);assert.equal(work.steppedMs,600000);assert.equal(work.paid,0);
 }
 assert.equal((await head()).world_ms,start+10800000);
 const studentId='local-8355-10888-21',enrollment=readLocalResidentEvidence({city:2,localId:studentId});
 const registered=await registerApprovedPilotStudent(d1,scope,{source:'approved-synthetic-course-enrollment',localId:studentId,
  proofId:'local-real-map-student-proof',proofRevision:1,generation:1,city:2,homePlotId:enrollment.home.plotId,formal:false},academicBootstrap);
 assert.ok(registered.ok,JSON.stringify(registered));
 const academic=()=>createPilotAcademicOwner(d1,scope);
 let student=await academic().startStudent(rq('native-actual-student-rehearsal'));assert.ok(student.ok,JSON.stringify(student));
 let studentSteps=0;
 for(;studentSteps<75&&student.student.phase!=='arrived';studentSteps++){
  student=await academic().advanceStudent(rq('native-student-physical-step-'+studentSteps));assert.ok(student.ok,JSON.stringify(student));
 }
 assert.equal(student.student.phase,'arrived');assert.equal(student.teacher.phase,'arrived');
 let teacher=await academic().prepare(rq('native-prepare-class'));assert.ok(teacher.ok,JSON.stringify(teacher));
 let stairs=0;
 for(;stairs<30&&teacher.teacher.phase!=='classroom-ready';stairs++){
  teacher=await academic().advanceTeacher(rq('native-teacher-physical-stairs-'+stairs));assert.ok(teacher.ok,JSON.stringify(teacher));
 }
 assert.equal(teacher.teacher.phase,'classroom-ready');
 const lesson=await academic().performService(rq('native-actual-lesson'));assert.ok(lesson.ok,JSON.stringify(lesson));
 assert.equal(lesson.teacher.phase,'teaching');assert.equal(lesson.student.phase,'arrived');assert.equal(lesson.lesson.teacherRole,'instructor');
 assert.equal(lesson.payable,false);
 for(let i=0;i<8&&(await head()).world_ms<start+14400000;i++){
  const work=await action('advance-work','native-authorized-verified-class-'+i);assert.ok(work.ok,JSON.stringify(work));
 }
 const ready=await pay().view(localId);assert.equal(ready.verifiedIntervals,72);assert.equal(ready.workedMs,14400000);
 const wage=await action('settle-wage','native-authorized-pay-once');assert.ok(wage.ok,JSON.stringify(wage));assert.equal(wage.paid,12);
 assert.equal((await action('settle-wage','native-authorized-pay-once')).replayed,true);
 const final=await pay().view(localId);assert.equal(final.stage,'test-wage-paid');assert.equal(final.paid,12);
 const e=createD1OccupationEconomy(d1,{...opts});
 const current=await e.readTrial();assert.ok(current.ok,JSON.stringify(current));assert.equal(current.wagesPaid,12);
 assert.deepEqual(await official(),before);
 assert.equal(await n('pop_pilot_work_interval'),24);assert.equal(await n('pop_pilot_academic_lessons'),1);
 // Case-insensitive mixed database fail-close using a benign synthetic table.
 await d1.prepare('CREATE TABLE Sessions (sentinel INTEGER)').run();
 assert.equal((await e.readTrial()).ok,false);
 assert.equal((await pay().view(localId)).ok,false);
 assert.equal((await action('settle-wage','native-authorized-pay-once')).ok,false);
 assert.equal((await get('SELECT count(*) AS n FROM pop_pilot_economy_receipts')).n,3);
 assert.deepEqual(await official(),before);
 console.log(JSON.stringify({runtime:'local-miniflare-workerd',localOnly:true,commuteMetres:commute.scene.walkedMetres,segments,waits,
  teacherStairs:stairs,studentSteps,actualClassroom:1,verifiedIntervals:ready.verifiedIntervals,isolatedWagePaidOnce:12,
  explicitlySyntheticHours:4,naturalElapsed:false,formalDatabaseUnchanged:true}));
});
