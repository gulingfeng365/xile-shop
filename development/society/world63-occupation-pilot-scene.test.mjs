import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {academicBootstrap,registerApprovedPilotStudent,createPilotAcademicOwner} from './world63-occupation-pilot-academic.mjs';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {initializeD1OccupationPilot,createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope as ecoScope,occupationCurrency as currency} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
const city=2,districtId='YD-XL-03-D04',localId='local-8350-10885-0',pilotId='trial-city2',epoch='synthetic.pop.city2.v1',scope={pilotId,epoch,mode:'isolated-nonplayer-v1'},employerId='pilot:city2:university',roleKey='base:0',worldMs=Date.UTC(2026,11,25,1),plan=occupationCapacityPlan();
function D1(sqlite,hooks){
 const stmt=(sql,args=[])=>{
  const params=/\?\d+/.test(sql)?[Object.fromEntries(args.map((v,i)=>[String(i+1),v]))]:args;
  const run=()=>{hooks.calls=(hooks.calls??0)+1;return {success:true,meta:{changes:sqlite.prepare(sql).run(...params).changes}}};
  const all=()=>{hooks.calls=(hooks.calls??0)+1;return {success:true,results:sqlite.prepare(sql).all(...params)}};
  const apply=()=>/^\s*(SELECT|WITH)\b/i.test(sql)||/\bRETURNING\b/i.test(sql)?all():run();
  return {bind:(...v)=>stmt(sql,v),first:async()=>{hooks.calls=(hooks.calls??0)+1;hooks.beforeFirst?.(sql);return sqlite.prepare(sql).get(...params)??null},all:async()=>all(),run:async()=>run(),apply};
 };
 return {prepare:sql=>stmt(sql),batch:async statements=>{sqlite.exec('BEGIN IMMEDIATE');try{const out=statements.map(s=>s.apply());sqlite.exec('COMMIT');return out}catch(e){sqlite.exec('ROLLBACK');throw e}}};
}
async function fixture(t,{early=false}={}){
 const sqlite=new DatabaseSync(':memory:'),hooks={},db=D1(sqlite,hooks);t.after(()=>sqlite.close());sqlite.exec('PRAGMA foreign_keys=ON; CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL);');
 sqlite.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(pilotId,epoch,scope.mode);
 for(const file of ['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-pilot-academic.sql'])sqlite.exec(readFileSync(new URL('./'+file,import.meta.url),'utf8'));
 sqlite.prepare('INSERT INTO pop_pilot_duty_head VALUES(?,?,?,?,?,?)').run(epoch,'private-pop-duty-d1-v1',1,1,early?Date.UTC(2026,11,24,23,30):worldMs,0);
 const home=readLocalResidentEvidence({city,localId});assert.ok(home.ok,home.code);
 const p={source:'synthetic-independent-civil-register',localId,proofId:'pilot.proof.1',proofRevision:1,actorIndex:4000,generation:2,city,districtId,homePlotId:home.home.plotId,originDistrictId:null,age:31,education:16,experience:5,minWage:12,certificates:['教师资格'],preferences:['education'],employmentStatus:'unemployed'};
 p.preferences=[0,0,0,0,0,10,0,0,0,0,0,0];const proof=await registerApprovedPilotLocalProof(db,scope,p,approvedPilotIdentityBootstrap);assert.ok(proof.ok,JSON.stringify(proof));
 const enrolled=await activatePilotLocalIdentity(db,{...scope,localId,proofId:p.proofId,proofRevision:1,expectedRevision:0,requestId:'activate-scene-person'});assert.ok(enrolled.ok,JSON.stringify(enrolled));
 const who=await readPilotLocalIdentity(db,{...scope,localId});assert.ok(who.ok);
 const base=populationGroup(plan,city,districtId);assert.ok(base);
 const g=populationGroup(plan,city,districtId,{minor:0,retired:0,unemployed:2,otherInactive:0,unclassified:base.counts.unclassified-2});
 g.pinned={...g.counts,unemployed:0};
 const opts={requestedScope:ecoScope,pilotId,epoch,plan,serverPrincipal:'test-pilot-authority'},proofs=new Map(),tag={scope:ecoScope,formal:false};
 const wallet='pilot-wallet:'+localId,worksite={city,sector:5,plotId:'district-2-5',floor:1};
 const seed={...tag,epoch,groups:[g],employers:[{...tag,id:employerId,city,districtId,sector:5,revision:1,capacity:1,open:true,hiring:true,institution:'public',existing:true,worksite,desk:{source:'mapped-default-service-point',room:worksite.plotId+':1',position:[420,250]},shifts:[{startMinute:480,durationMinutes:480}],shiftMs:28800000,funding:{kind:'appropriation',sourceRef:'test-university-appropriation',amount:150,isolated:true,approved:true},roles:[{key:roleKey,capacity:1,verifiedIncumbents:0,wagePerShift:12,currency}]}],wallets:[{...tag,id:wallet,balance:0}],members:[{...tag,localId,cid:who.cid,generation:who.generation,identityRevision:who.revision,wallet}]};
 const initialized=await initializeD1OccupationPilot(db,{...opts,seed});assert.ok(initialized.ok,initialized.reason);
 const economy=createD1OccupationEconomy(db,{...opts,readAuthority:async k=>proofs.get(k)});
 const intent={principal:opts.serverPrincipal,city,districtId,expectedGroupRevision:0,from:'unemployed',to:'employed:5',count:1,source:null,target:{employerId,roleKey,expectedRevision:1},
 named:{localId,cid:who.cid,generation:who.generation,expectedIdentityRevision:who.revision,assignmentId:'assign:1'}};
 proofs.set('permit:hire',{id:'permit:hire',scope:ecoScope,epoch,kind:'transition',approved:true,intent,eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
 const hired=await economy.applyTransition({...intent,authorityId:'permit:hire',requestId:'action:hire'});assert.ok(hired.ok,hired.reason);
 const assignment=await economy.readAssignmentForSubject({localId,cid:who.cid,generation:who.generation,identityRevision:who.revision});
 assert.ok(assignment,JSON.stringify(assignment));assert.equal(assignment.site.plotId,'district-2-5');
 const a=createPilotSceneOwner(db,scope);return {a,db,sqlite,hooks,who,economy,home};
}
const n=(f,table)=>f.sqlite.prepare('SELECT count(*) n FROM '+table).get().n;
test('actual identity + economy hire, physically advance from verified home through street doorway to real university desk; persistent restart',async t=>{
 const f=await fixture(t),c=(requestId,extra={})=>({selection:localId,requestId,...extra});
 assert.equal((await f.a.checkIn(c('too-soon'))).ok,false);
 const started=await f.a.startCommute(c('start'));assert.ok(started.ok,started.code);assert.equal(started.scene.phase,'home-interior');assert.equal(started.scene.room,f.home.home.room);
 assert.ok(started.scene.routeMetres>40);assert.equal((await f.a.startCommute(c('start'))).replayed,true);
 let v=started.scene,seen=new Set([v.phase]);
 for(let j=0;j<100&&v.phase!=='arrived';j++){
  const a=j%4===0?createPilotSceneOwner(f.db,scope):f.a,req=c('advance:'+j);
  const next=await a.advanceCommute(req);assert.ok(next.ok,next.code);assert.equal(next.scene.motionMs-v.motionMs,8000);
  assert.ok(next.scene.walkedMetres-v.walkedMetres<=32*8/24+1e-5);v=next.scene;seen.add(v.phase);
  if(j===2)assert.equal((await a.advanceCommute(req)).replayed,true);
 }
 console.log('private path metres=',v.routeMetres,'walked=',v.walkedMetres,'frames=',v.seq,'waitms=',v.waitMs,'states=',[...seen]);
 assert.equal(v.phase,'arrived');assert.deepEqual([v.x,v.y],[420,250]);assert.ok(seen.has('street'));assert.deepEqual(v.visitedRooms,[f.home.home.room,'street','district-2-5:1']);assert.equal(v.crossedDoors,2);assert.equal(v.room,'district-2-5:1');
 f.hooks.calls=0;const arrival=await f.a.view(localId);const viewQueries=f.hooks.calls;assert.equal(arrival.scene.confirmedOnDuty,false);
 f.hooks.calls=0;const check=await f.a.checkIn(c('actual-desk'));const checkInQueries=f.hooks.calls;assert.ok(viewQueries<=16&&checkInQueries<=39,JSON.stringify({viewQueries,checkInQueries}));console.log(JSON.stringify({viewQueries,checkInQueries}));assert.ok(check.ok,check.code);assert.equal(check.scene.confirmedOnDuty,true);
 assert.equal((await f.a.checkIn(c('actual-desk'))).replayed,true);assert.equal(n(f,'pop_pilot_duty_receipt'),1);assert.equal((await f.a.performService(c('unknown-service'))).ok,false);
 assert.equal((await f.economy.readTrial()).wagesPaid,0);assert.equal(n(f,'pop_pilot_scene_state'),1);
});
test('identity/assignment source mutation invalidates scene/head atomically; replay and client extras cannot teleport',async t=>{
 const f=await fixture(t),c=(requestId,extra={})=>({selection:localId,requestId,...extra});
 assert.equal((await f.a.startCommute(c('inject',{x:420,worldMs:9}))).code,'invalid-request');
 const start=await f.a.startCommute(c('start'));assert.ok(start.ok,start.code);
 assert.equal((await f.a.advanceCommute(c('inject2',{y:250}))).code,'invalid-request');
 // A finance-only revision bump invalidates the general snapshot but not
 // the unchanged occupational contract or physical scene.
 const old=f.sqlite.prepare('SELECT world_version FROM pop_pilot_duty_head').get().world_version;
 f.sqlite.exec("UPDATE pop_pilot_economy_head SET revision=revision+1,body=json_set(body,'$.employers[0].revision',json_extract(body,'$.employers[0].revision')+1)");
 assert.equal(f.sqlite.prepare('SELECT world_version FROM pop_pilot_duty_head').get().world_version,old+1);
 const resumed=await f.a.advanceCommute(c('finance-advance'));assert.ok(resumed.ok,resumed.code);
 const h=f.sqlite.prepare('SELECT world_version FROM pop_pilot_duty_head').get().world_version;
 // Source mutation in same SQL transaction forces guard invalidation.
 f.sqlite.exec('UPDATE pop_pilot_identity_proofs SET proof_revision=proof_revision+1');
 assert.equal(f.sqlite.prepare('SELECT world_version FROM pop_pilot_duty_head').get().world_version,h+1);
 assert.equal((await f.a.advanceCommute(c('invalid-advance',{x:420,y:250,worldMs:0}))).ok,false);
 assert.equal(n(f,'pop_pilot_scene_receipts'),2);
 assert.equal((await f.a.view(localId)).ok,false);
});

test('a mixed case official table appearing at the guarded scene write rejects both motion and receipt',async t=>{
 const f=await fixture(t),initial=await f.a.startCommute({selection:localId,requestId:'start'});assert.ok(initial.ok);
 f.hooks.beforeFirst=sql=>{if(sql.startsWith('INSERT INTO pop_pilot_scene_receipts')){f.sqlite.exec('CREATE TABLE Sessions(id TEXT)');delete f.hooks.beforeFirst}};
 const r=await f.a.advanceCommute({selection:localId,requestId:'mixed'});assert.equal(r.ok,false);assert.equal(n(f,'pop_pilot_scene_receipts'),1);
 assert.equal((await f.a.view(localId)).ok,false);
});
test('approved private early commute and no-work waiting reach exact shift start without retroactive work or teleport',async t=>{
 const f=await fixture(t,{early:true}),req=requestId=>({selection:localId,requestId});
 let v=(await f.a.startCommute(req('early'))).scene;assert.ok(v);
 for(let i=0;i<100&&v.phase!=='arrived';i++){const next=await f.a.advanceCommute(req('walk:'+i));assert.ok(next.ok,next.code);v=next.scene;}
 assert.equal(v.phase,'arrived');assert.equal((await f.a.view(localId)).scene.waitingForShift,true);assert.equal((await f.a.view(localId)).scene.scheduledNow,false);assert.ok(v.worldMs<Date.UTC(2026,11,25,0));const feet=[v.x,v.y],walked=v.walkedMetres;
 const changes=f.sqlite.prepare('SELECT total_changes() n').get().n;assert.equal((await f.a.checkIn(req('before-shift'))).ok,false);assert.equal(n(f,'pop_pilot_duty_binding'),0);assert.equal(n(f,'pop_pilot_duty_receipt'),0);assert.equal(f.sqlite.prepare('SELECT total_changes() n').get().n,changes);
 for(let i=0;i<10&&v.worldMs<Date.UTC(2026,11,25,0);i++){
  const next=await f.a.waitForShift(req('wait:'+i));assert.ok(next.ok,next.code);assert.ok(next.scene.worldMs-v.worldMs<=600000);v=next.scene;
  assert.deepEqual([v.x,v.y],feet);assert.equal(v.walkedMetres,walked);assert.equal(n(f,'pop_pilot_duty_receipt'),0);
 }
 assert.equal(v.worldMs,Date.UTC(2026,11,25,0));assert.equal((await f.a.view(localId)).scene.waitingForShift,false);assert.equal((await f.a.view(localId)).scene.scheduledNow,true);assert.ok((await f.a.checkIn(req('on-time'))).ok);
 assert.equal(f.sqlite.prepare('SELECT performed_at FROM pop_pilot_duty_receipt').get().performed_at,v.worldMs);
});
test('real existing map student + appointed teacher walk to distinct mapped second-floor stations, actual class starts once, teacher receipt only',async t=>{
 const f=await fixture(t),req=requestId=>({selection:localId,requestId});
 let v=(await f.a.startCommute(req('teacher-home'))).scene;
 for(let j=0;j<100&&v.phase!=='arrived';j++){const a=await f.a.advanceCommute(req('travel:'+j));assert.ok(a.ok,a.code);v=a.scene}
 assert.equal(v.phase,'arrived');assert.ok((await f.a.checkIn(req('teacher-check'))).ok);
 const studentId='local-8355-10888-21',mapStudent=readLocalResidentEvidence({city,localId:studentId});
 assert.ok(mapStudent.ok);assert.equal(mapStudent.mapIdentity.student,true);
 const proof={source:'approved-synthetic-course-enrollment',formal:false,localId:studentId,proofId:'student:proof',proofRevision:1,generation:1,city,homePlotId:mapStudent.home.plotId};
 assert.equal((await registerApprovedPilotStudent(f.db,scope,proof,null)).ok,false);
 f.sqlite.exec('CREATE TABLE Users(id TEXT)');
 assert.throws(()=>f.sqlite.prepare('INSERT INTO pop_pilot_academic_student(pilot_id,epoch,local_id,cid,generation,city,home_plot,proof_id,proof_revision) VALUES(?,?,?,?,?,?,?,?,?)').run(pilotId,epoch,studentId,'npc-pilot-student:wrong',1,city,proof.homePlotId,'bad',1),/private bootstrap/);
 f.sqlite.exec('DROP TABLE Users');
 assert.equal((await registerApprovedPilotStudent(f.db,scope,{...proof,localId,homePlotId:f.home.home.plotId},academicBootstrap)).ok,false);
 assert.ok((await registerApprovedPilotStudent(f.db,scope,proof,academicBootstrap)).ok);
 assert.throws(()=>f.sqlite.exec('UPDATE pop_pilot_academic_student SET proof_revision=proof_revision+1'),/immutable/);
 const academic=createPilotAcademicOwner(f.db,scope);assert.equal((await academic.performService(req('too-soon'))).ok,false);
 const prep=await academic.prepare(req('prep'));assert.ok(prep.ok,prep.code);assert.equal(prep.teacher.phase,'desk-prep');
 assert.equal(n(f,'pop_pilot_duty_receipt'),1);
 let tv=prep.teacher;
 for(let i=0;i<40&&tv.phase!=='classroom-ready';i++){const r=await academic.advanceTeacher(req('stairs:'+i));assert.ok(r.ok,r.code);tv=r.teacher}
 assert.equal(tv.phase,'classroom-ready');assert.equal(tv.room,'district-2-5:2');assert.deepEqual([tv.x,tv.y],[420,250]);
 assert.equal((await academic.performService(req('no-student'))).ok,false);
 assert.equal((await f.a.advanceCommute(req('old-motion'))).ok,false);
 let student=await academic.startStudent(req('student-home'));assert.ok(student.ok,student.code);assert.equal(student.student.room,mapStudent.home.room);
 for(let i=0;i<100&&student.student.phase!=='arrived';i++){student=await createPilotAcademicOwner(f.db,scope).advanceStudent(req('student-step:'+i));assert.ok(student.ok,student.code)}
 assert.equal(student.student.phase,'arrived');assert.deepEqual([student.student.x,student.student.y],[193,248]);assert.equal(student.student.room,'district-2-5:2');
 console.log('teacher classroom metres=',tv.walkedMetres,'student class metres=',student.student.walkedMetres,'student rooms=',student.student.visitedRooms);
 const r=await academic.performService(req('actual-class'));assert.ok(r.ok,r.code);assert.equal(r.lesson.service,'授课');assert.equal(r.teacher.phase,'teaching');assert.equal(r.lesson.teacherRole,'instructor');assert.equal(r.lesson.studentRole,'attendee');assert.equal(r.payable,false);
 assert.equal((await academic.performService(req('actual-class'))).replayed,true);assert.equal((await academic.performService(req('duplicate-class'))).ok,false);
 assert.equal(n(f,'pop_pilot_academic_lessons'),1);const ev=f.sqlite.prepare("SELECT * FROM pop_pilot_duty_receipt WHERE kind='service'").get();assert.ok(ev);assert.equal(ev.cid,f.who.cid);assert.ok(ev.reference_key.startsWith('lesson:'));
 assert.equal((await f.economy.readTrial()).wagesPaid,0);
});test('request-local cached duty frame cannot survive a concurrent protected head change',async t=>{
 const f=await fixture(t),req=requestId=>({selection:localId,requestId});
 let scene=(await f.a.startCommute(req('cached-frame-home'))).scene;
 for(let j=0;j<100&&scene.phase!=='arrived';j++){
  const next=await f.a.advanceCommute(req('cached-frame-walk:'+j));assert.ok(next.ok,next.code);scene=next.scene;
 }
 assert.equal(scene.phase,'arrived');assert.equal(n(f,'pop_pilot_duty_receipt'),0);
 let injected=false;
 f.hooks.beforeFirst=sql=>{
  // The owner has already observed its verified frame while resolving/binding
  // the real identity. Change the authoritative head before the check-in
  // receipt lookup/commit. A request-local cache must not relax its CAS.
  if(!injected&&/FROM pop_pilot_duty_receipt WHERE epoch_id=\? AND request_id=\?/i.test(sql)){
   injected=true;
   f.sqlite.exec("UPDATE pop_pilot_duty_head SET world_version=world_version+1,scene_rev=scene_rev+1");
  }
 };
 const rejected=await f.a.checkIn(req('cached-stale-head'));
 assert.equal(injected,true);assert.equal(rejected.ok,false);assert.equal(n(f,'pop_pilot_duty_receipt'),0);
 f.hooks.beforeFirst=null;
 // A genuinely new invocation with the current head can register attendance
 // normally; neither success nor stale observations leak across requests.
 const confirmed=await createPilotSceneOwner(f.db,scope).checkIn(req('cached-fresh-head'));
 assert.ok(confirmed.ok,confirmed.code);assert.equal(n(f,'pop_pilot_duty_receipt'),1);
});
