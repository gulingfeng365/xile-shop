import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
// Optional native Miniflare/workerd regression. This never uses remote D1,
// real credentials, production resources, or a browser session. Install
// miniflare@5.20261217.1 in a separate development dependency directory;
// set XILE_POP_NATIVE_D1_MODULE to that module's entry file or import URL.
// Example (MINIFLARE_ENTRY points to the installed local module entry):
// XDG_CONFIG_HOME="$(mktemp -d)" CITY_NATIONAL=1 XILE_POP_NATIVE_D1_MODULE="$MINIFLARE_ENTRY" node --test development/society/world63-occupation-native-late-migration.test.mjs
// XILE_POP_NATIVE_RUNTIME_MODULE optionally points to an exact Worker ESM
// bundle built from the same source for an independent artifact check.
const nativeModule=process.env.XILE_POP_NATIVE_D1_MODULE;
const compiledRuntime=process.env.XILE_POP_NATIVE_RUNTIME_MODULE;
const schemaOrder=[
'world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql',
'world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql',
'world63-occupation-pilot-academic.sql','world63-occupation-work-pilot.sql','world63-occupation-work-academic-pilot.sql'];
const load=n=>import(new URL(n,import.meta.url));
function completeSQL(){
 const p=spawnSync('python3',['-c',`import json,sqlite3,sys
out={}
for name,s in json.load(sys.stdin).items():
 a=[];start=0
 for i,c in enumerate(s):
  if c==';' and sqlite3.complete_statement(s[start:i+1]):a.append(s[start:i+1].strip());start=i+1
 if any(x.strip() and not x.strip().startswith('--') for x in s[start:].splitlines()):raise ValueError(name)
 out[name]=a
print(json.dumps(out))`],{input:JSON.stringify(Object.fromEntries(schemaOrder.map(n=>[n,readFileSync(new URL(n,import.meta.url),'utf8')]))),encoding:'utf8'});
 assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout);
}
test('actual native D1: deployed-style 08:00 checkin, later isolated migration and approved student, protected gateway full staged payroll with no replay writes',
 {skip:nativeModule?false:'Set XILE_POP_NATIVE_D1_MODULE to the separately installed native Miniflare module'},async t=>{
 const {Miniflare}=await import(nativeModule);
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{
  name:'local-only-late-migration-qa',compatibilityDate:'2025-04-01',manifest:{mainModule:'offline.mjs',modules:{'offline.mjs':{type:'esm',contents:'export default {fetch(){return new Response("offline only")}}'}}},
  env:{POP_PILOT_DB:{type:'d1',id:'33333333-3333-4333-8333-333333333333',dev:{remote:false}},
       XILE_DB:{type:'d1',id:'44444444-4444-4444-8444-444444444444',dev:{remote:false}}}
 }}]});t.after(async()=>mf.dispose());
 const d1=await mf.getD1Database('POP_PILOT_DB'),formal=await mf.getD1Database('XILE_DB'),sql=completeSQL();
 const get=(q,...a)=>d1.prepare(q).bind(...a).first(),n=async table=>(await get('SELECT count(*) n FROM '+table)).n;
 const {prepareTrialCity2Bootstrap,bootstrapTrialCity2Identities,approvedTrialCity2Bootstrap}=await load('world63-occupation-trial-city2-bootstrap.mjs');
 const {createD1OccupationEconomy,initializeD1OccupationPilot}=await load('world63-occupation-economy-d1.mjs');
 const {occupationEconomyScope,popPilotMode}=await load('world63-occupation-economy-contract.mjs');
 const {occupationCapacityPlan}=await load('world63-occupation-roster.mjs');
 const {pilotEconomyPlan}=await load('world63-career-pilot.mjs');
 const {createOccupationPilotRuntime}=compiledRuntime?await import(compiledRuntime):await load('world63-occupation-pilot-runtime.mjs');
 const {occupationPilotPath}=await load('world63-occupation-pilot-gateway.mjs');
 const {bootstrapApprovedAcademicStudent,protectedAcademicEnrollmentBootstrap,academicStudentCandidate}=await load('world63-occupation-pilot-academic-orchestration.mjs');
 const start=Date.UTC(2026,11,25),initialClock=start-1800000;
 await formal.batch([formal.prepare('CREATE TABLE users(uid TEXT PRIMARY KEY)'),formal.prepare('CREATE TABLE society_world(revision INTEGER NOT NULL)'),
   formal.prepare('INSERT INTO society_world VALUES (3086)'),formal.prepare('CREATE TABLE wallet_sentinel(balance INTEGER NOT NULL)'),formal.prepare('INSERT INTO wallet_sentinel VALUES(9876)')]);
 const official=async()=>[(await formal.prepare('SELECT revision FROM society_world').first()).revision,(await formal.prepare('SELECT balance FROM wallet_sentinel').first()).balance];
 const officialBefore=await official(),approved=prepareTrialCity2Bootstrap();assert.ok(approved.ok,JSON.stringify(approved));
 const {pilotId,epoch,mode}=approved.scope;
 await d1.batch([d1.prepare('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)'),d1.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(pilotId,epoch,mode)]);
 const migrate=async(names)=>{for(const q of names)await d1.batch(sql[q].map(s=>d1.prepare(s)))};
 await migrate(schemaOrder.slice(0,4));
 const head=()=>get('SELECT world_version,scene_rev,world_ms,motion_ms FROM pop_pilot_duty_head');
 await d1.prepare('INSERT INTO pop_pilot_duty_head VALUES(?,?,?,?,?,?)').bind(epoch,'private-pop-duty-d1-v1',1,1,initialClock,0).run();
 const boot=await bootstrapTrialCity2Identities(d1,approvedTrialCity2Bootstrap);assert.ok(boot.ok,JSON.stringify(boot));
 const scope=boot.scope,localIds=approved.proofs.map(x=>x.localId),teacher=localIds[0];
 const opts={requestedScope:occupationEconomyScope,pilotId,epoch,plan:pilotEconomyPlan(occupationCapacityPlan(),boot.pilot),serverPrincipal:approved.manifest.principal};
 const init=await initializeD1OccupationPilot(d1,{...opts,seed:boot.economySeed});assert.ok(init.ok,JSON.stringify(init));
 const manifest={pilotId,epoch,formal:false,syntheticOnly:true,localIds,policy:approved.manifest,modelCopyDistrictId:approved.modelCopyDistrictId,
  sourceRef:approved.sourceRef,physicalMapWorksite:approved.physicalMapWorksite};
 const env={XILE_DB:formal,POP_PILOT_DB:d1,WORLD63_POP_PILOT_UID:'local-isolated-qa-owner',WORLD63_POP_PILOT_ACTIVE:popPilotMode,WORLD63_POP_PILOT_ID:pilotId,WORLD63_POP_PILOT_EPOCH:epoch};
 let enabled=false;
 // New runtime/owner per request, as after a Worker cold restart. All action
 // proof creation and action gating occur inside the actual gateway.
 const gateway=()=>createOccupationPilotRuntime({manifest,enableAcademicPayroll:enabled,authorize:req=>req.headers.get('x-fixture-auth')??null});
 const headers={'x-fixture-auth':'local-isolated-qa-owner','origin':'https://xile.invalid','content-type':'application/json','x-xile-map-mode':'national-63'};
 const post=async(action,requestId,selection=teacher,auth='local-isolated-qa-owner')=>{
  const r=await gateway()(new Request('https://xile.invalid'+occupationPilotPath,{method:'POST',headers:{...headers,'x-fixture-auth':auth},
   body:JSON.stringify({action,requestId,selection})}),env);
  return {http:r.status,body:await r.json()};
 };
 const read=async()=>{
  const r=await gateway()(new Request('https://xile.invalid'+occupationPilotPath,{headers}),env),j=await r.json();
  assert.equal(r.status,200);assert.ok(j.pilot?.ok,JSON.stringify(j).slice(0,550));return j.pilot.actors.find(x=>x.localId===teacher);
 };
 const cmd=async(action,id)=>{const r=await post(action,id);assert.equal(r.http,200);assert.ok(r.body.pilot?.ok,JSON.stringify({action,id,resp:r.body}).slice(0,700));return r.body.pilot};
 assert.equal((await post('seek-work','qa_native_unadmitted',teacher,'ordinary')).http,404);
 await cmd('seek-work','qa_native_seek_work');
 await cmd('start-commute','qa_native_begin_commute');
 let a=await read(),walks=0;
 for(;walks<30&&a.scene.phase!=='arrived';walks++){await cmd('advance-commute','qa_native_walk_'+String(walks).padStart(4,'0'));a=await read()}
 assert.equal(a.scene.phase,'arrived');assert.ok(Math.abs(a.scene.routeMetres-72.82227256166483)<0.000001);assert.equal(a.scene.crossedDoors,2);
 let waits=0;
 for(;waits<6&&a.scene.waitingForShift;waits++){await cmd('wait-for-shift','qa_native_wait_'+String(waits).padStart(4,'0'));a=await read()}
 assert.equal(a.scene.scheduledNow,true);assert.equal((await head()).world_ms,start);await cmd('check-in','qa_native_check_in');
 const status=await read();assert.equal(status.scene.confirmedOnDuty,true);assert.equal(await n('pop_pilot_duty_receipt'),1);
 const sceneBefore=await get('SELECT seq,body FROM pop_pilot_scene_state'),hBefore=await head(),economyBefore=await get('SELECT revision,body FROM pop_pilot_economy_head'),
    countsBefore={scene:await n('pop_pilot_scene_receipts'),duty:await n('pop_pilot_duty_receipt'),identity:await n('pop_pilot_identity_records')};
 const lastTable=await get('SELECT op,request_id,expected_seq,next_ms FROM pop_pilot_scene_receipts ORDER BY expected_seq DESC LIMIT 1');
 const motionReference=JSON.parse(sceneBefore.body).lastReceipt,referenced=await get('SELECT op,expected_seq,next_ms FROM pop_pilot_scene_receipts WHERE request_id=?',motionReference);
 const attended=await get("SELECT performed_at,shift_start FROM pop_pilot_duty_receipt WHERE kind='checkin'");
 assert.equal(lastTable.op,'wait-for-shift');assert.equal(lastTable.next_ms,start);assert.equal(referenced.op,'advance-commute');assert.equal(attended.performed_at,start);assert.equal(attended.shift_start,start);
 assert.ok(referenced.expected_seq<lastTable.expected_seq);
 // Exactly reproduce migration that follows the official already-on-duty
 // checkpoint. Student enrollment is approved separately, before wage hold.
 await migrate(schemaOrder.slice(4));
 const enrolled=await bootstrapApprovedAcademicStudent(d1,scope,{approved:true,mode,pilotId,epoch,
 teacherLocalId:teacher,studentLocalId:academicStudentCandidate.localId,proofId:'qa_native_late_approved_student'},protectedAcademicEnrollmentBootstrap);
 assert.ok(enrolled.ok,JSON.stringify(enrolled));
 const after=await head();assert.equal(after.world_version,hBefore.world_version+1);assert.equal(after.scene_rev,hBefore.scene_rev+1);
 assert.equal(after.world_ms,start);assert.equal(after.motion_ms,hBefore.motion_ms);
 assert.deepEqual(await get('SELECT seq,body FROM pop_pilot_scene_state'),sceneBefore);
 assert.deepEqual(await get('SELECT revision,body FROM pop_pilot_economy_head'),economyBefore);
 assert.deepEqual({scene:await n('pop_pilot_scene_receipts'),duty:await n('pop_pilot_duty_receipt'),identity:await n('pop_pilot_identity_records')},countsBefore);
 assert.equal(await n('pop_pilot_academic_student'),1);
 enabled=true;
 const durable=()=>get(`SELECT (SELECT world_version FROM pop_pilot_duty_head) world,(SELECT scene_rev FROM pop_pilot_duty_head) scene,(SELECT world_ms FROM pop_pilot_duty_head) ms,
  (SELECT revision FROM pop_pilot_economy_head) money_rev,(SELECT count(*) FROM pop_pilot_economy_receipts) economy,
  (SELECT count(*) FROM pop_pilot_duty_receipt) duty,(SELECT count(*) FROM pop_pilot_academic_actions) academic,
  (SELECT count(*) FROM pop_pilot_academic_lessons) lessons,(SELECT count(*) FROM pop_pilot_work_interval) work`);
 const denied=async(action,id,selection=teacher)=>{const before=await durable(),r=await post(action,id,selection);assert.equal(r.body.pilot?.ok,false,JSON.stringify({action,r}));assert.deepEqual(await durable(),before)};
 const replay=async(action,id)=>{const before=await durable(),r=await cmd(action,id);assert.ok(r.replay===true||r.replayed===true,JSON.stringify({action,r}));assert.deepEqual(await durable(),before)};
 a=await read();assert.equal(a.payroll.stage,'verified-exact-checkin');assert.deepEqual(a.payroll.capabilities,['hold-shift']);
 assert.ok(a.capabilities.includes('hold-shift'));assert.equal(a.academic?.formal,false);
 console.log(JSON.stringify({checkpoint:{walks,waits,lastLedgerOp:lastTable.op,lastReferencedOp:referenced.op,checkinCount:countsBefore.duty,
  privateClockUnchangedAt08:true,headRevisionDelta:1,actualNativeRecognisedStart:a.payroll.stage,formalDatabaseUnchanged:true}}));
 await denied('start-student','qa_wrong_student_early');
 await denied('hold-shift','qa_wrong_other_actor',localIds[1]);
 await denied('advance-work','qa_wrong_work_no_hold');
 await denied('settle-wage','qa_wrong_pay_no_hold');
 const holdId='qa_hold_actual_shift';const held=await cmd('hold-shift',holdId);assert.equal(held.wageReserved,12);await replay('hold-shift',holdId);
 await denied('hold-shift','qa_wrong_duplicate_hold');
 a=await read();assert.deepEqual(a.payroll.capabilities,['advance-work']);assert.ok(!a.capabilities.includes('start-student'));
 let desk=0;
 for(;desk<18;desk++){const id='qa_desk_step_'+String(desk).padStart(4,'0');const step=await cmd('advance-work',id);assert.equal(step.steppedMs,600000);assert.equal(step.paid,0);if(desk===1)await replay('advance-work',id)}
 assert.equal((await head()).world_ms,start+10800000);
 a=await read();assert.ok(a.capabilities.includes('start-student'));assert.ok(!a.capabilities.includes('advance-work'));
 await denied('advance-work','qa_wrong_desk_past_11');
 await denied('prepare-class','qa_wrong_teacher_first');
 const studentStart='qa_start_student_actual';await cmd('start-student',studentStart);await replay('start-student',studentStart);
 a=await read();assert.equal(a.academic.student.phase,'home-interior');assert.ok(a.capabilities.includes('advance-student'));
 let studentSteps=0;
 for(;studentSteps<75&&a.academic.student.phase!=='arrived';studentSteps++){
  const id='qa_student_step_'+String(studentSteps).padStart(4,'0');await cmd('advance-student',id);if(studentSteps===1)await replay('advance-student',id);a=await read();
 }
 assert.equal(a.academic.student.phase,'arrived');assert.equal(a.academic.student.room,'district-2-5:2');assert.ok(a.capabilities.includes('prepare-class'));assert.ok(!a.capabilities.includes('perform-lesson'));
 await denied('perform-lesson','qa_wrong_class_before_teacher');
 const teachStart='qa_prepare_teacher_actual';await cmd('prepare-class',teachStart);await replay('prepare-class',teachStart);
 a=await read();assert.ok(a.capabilities.includes('advance-teacher'));let stairs=0;
 for(;stairs<30&&a.academic.teacher.phase!=='classroom-ready';stairs++){
  const id='qa_teacher_step_'+String(stairs).padStart(4,'0');await cmd('advance-teacher',id);a=await read();
 }
 assert.equal(a.academic.teacher.phase,'classroom-ready');assert.equal(a.academic.teacher.room,'district-2-5:2');assert.ok(a.capabilities.includes('perform-lesson'));
 const teach='qa_perform_real_lesson';await cmd('perform-lesson',teach);await replay('perform-lesson',teach);
 await denied('perform-lesson','qa_wrong_second_lesson');
 a=await read();assert.equal(a.academic.lesson.service,'授课');assert.equal(a.academic.lesson.completed,false);assert.ok(a.capabilities.includes('advance-work'));assert.equal(await n('pop_pilot_academic_lessons'),1);
 let classroom=0;
 for(;classroom<8&&(await head()).world_ms<start+14400000;classroom++){await cmd('advance-work','qa_class_work_'+String(classroom).padStart(4,'0'))}
 assert.equal((await head()).world_ms,start+14400000);a=await read();assert.equal(a.payroll.stage,'eligible-for-isolated-wage');assert.equal(a.payroll.verifiedIntervals,72);assert.equal(a.payroll.workedMs,14400000);assert.ok(a.capabilities.includes('settle-wage'));
 // At the end of the paid shift the independently recorded class can still
 // be active. Its read-only history must not revive attendance or new actions.
 assert.equal(a.academic.historicalOnly,true);assert.equal(a.academic.currentDuty,false);
 assert.equal(a.academic.teacher.room,'district-2-5:2');assert.equal(a.academic.student.room,'district-2-5:2');
 assert.equal(a.academic.lesson.completed,false);assert.equal(a.academic.payable,false);
 assert.ok(Object.values(a.academic.capabilities).every(x=>x===false));
 const payment='qa_pay_verified_wage';const paid=await cmd('settle-wage',payment);assert.equal(paid.paid,12);await replay('settle-wage',payment);await denied('settle-wage','qa_wrong_new_payment');
 a=await read();assert.equal(a.payroll.stage,'test-wage-paid');assert.equal(a.payroll.paid,12);assert.equal(a.actualWagesPaid,12);assert.equal(a.academic.historicalOnly,true);assert.equal(a.academic.currentDuty,false);assert.equal(a.academic.lesson.completed,false);assert.deepEqual(a.capabilities,[]);
 const e=createD1OccupationEconomy(d1,opts),balance=await e.readTrial();assert.equal(balance.wagesPaid,12);
 assert.deepEqual(await official(),officialBefore);
 console.log(JSON.stringify({nativeD1:true,localOnly:true,lateMigrationAfterCheckin:true,wrongOrderRejected:true,replayDurable:true,walks,waits,desk,studentSteps,stairs,classroom,
  verifiedIntervals:72,lessonReceipts:await n('pop_pilot_academic_lessons'),workReceipts:await n('pop_pilot_work_interval'),isolatedWage:12,formalDatabaseUnchanged:true}));
});
