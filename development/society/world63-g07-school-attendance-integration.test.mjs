import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';
import {prepareIsolatedInteriorMigration,createIsolatedFormalInteriorOwner,isolatedInteriorAuthority as A} from './world63-formal-interior-owner-candidate.mjs';
const MARK='isolated-formal-interior-owner-v1',epochId='national-initial-world.formal.v2',epochAt=Date.UTC(2026,11,21,0),topologyHash='a'.repeat(64),staticMapRevision='b'.repeat(64);
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
function wrap(sql){
 const stmt=(s,args=[])=>{const t=sql.prepare(s);return {sql:s,args,async first(){return t.get(...args)??null},async all(){return {results:t.all(...args)}},async run(){return {meta:{changes:t.run(...args).changes}}}}};
 return {prepare(s){return {bind:(...a)=>stmt(s,a),...stmt(s)}},async batch(rows){sql.exec('BEGIN IMMEDIATE');try{const results=[];for(const r of rows)results.push(await r.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}};
}
import {createNamedSchoolFormalAuthority,namedSchoolAuthorityInstallation} from './world63-g07-school-formal-authority.mjs';
import {prepareNamedSchoolCapacityCommand,applyPreparedSchoolCapacityPatch} from './world63-g07-school-capacity-formal.mjs';
import {readState,writeState} from './storage.mjs';
import {readWorldClock} from '../v40/kernel/g35/_world-clock.js';
import {createIsolatedNamedSchoolAttendance,isolatedSchoolAttendanceInstallation} from './world63-g07-isolated-school-attendance.mjs';
test('disposable named school: original motion to distinct registrar/student stations; committed enrollment and lesson start, no shortcut to completed attendance',async()=>{
 const map=expand(region(simulate(0)),0,()=>{}),school='road-964043736',space=workplaceSpace(map,school,1),room=space.room;
 const ids=['service','teacher','student','registration-staff','registration-guardian','lesson-guardian'];for(const key of ids){const station=space.stations.find(s=>s.key===key);assert(station,key);assert(workplaceRoute(map,{plotId:school,floor:1,from:{room,position:space.landing},target:station.id,others:[]}),key)}
 const sql=new DatabaseSync(':memory:');sql.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
 CREATE TABLE sessions(token TEXT PRIMARY KEY,uid TEXT,valid INTEGER);
 CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,source_kind TEXT,cid TEXT,generation INTEGER,revision INTEGER,current_json TEXT,PRIMARY KEY(epoch_id,epoch_at,ordinal));
 CREATE TABLE world63_c38_allocation_manifest(epoch_id TEXT,epoch_at INTEGER,manifest_id TEXT);CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT);CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT);`);
 const schema=readFileSync(new URL('../../database/migrations/city2d-society.sql',import.meta.url),'utf8');
 sql.exec(schema.slice(schema.indexOf('CREATE TABLE IF NOT EXISTS society_world'),schema.indexOf('CREATE TABLE IF NOT EXISTS society_presence')));
 sql.exec(readFileSync(new URL('./world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8'));
 // Seed only this new in-memory database during school hours. With the
 // normal 50x origin, world time is real time + 49 * elapsed real time.
 // Walking, leases and the entire lesson still use the live SQLite clock.
 const clockSql=readFileSync(new URL('../v40/kernel/g35/world-clock.sql',import.meta.url),'utf8');
 const now=Date.now(),morning=new Date(now);
 morning.setUTCHours(1,0,0,0); // 09:00 UTC+8 on the next school day
 while(morning.getTime()<now||![1,2,3,4,5].includes(morning.getUTCDay()))morning.setUTCDate(morning.getUTCDate()+1);
 const origin=now-Math.ceil((morning.getTime()-now)/49);
 sql.exec(clockSql.slice(0,clockSql.indexOf('CREATE VIEW IF NOT EXISTS xile_real_instant')));
 sql.prepare("INSERT INTO xile_world_segments VALUES(1,?,?,50,NULL,'origin:50x')").run(origin,origin);
 sql.exec(clockSql);
 const birthMs=Date.UTC(morning.getUTCFullYear()-8,0,1);
 const guard=sql.prepare("SELECT sql FROM sqlite_schema WHERE type='trigger' AND name='world63_formal_motion_guard'").get().sql;
 const migration=await prepareIsolatedInteriorMigration(guard,await sha(guard),A);for(const d of migration.ddl)sql.exec(d);
 const subjects=['teacher','registrar','student'].map(key=>({kind:'player',key,cid:'fixture-'+key,generation:1,originReceipt:'fixture-verified-arrival-'+key}));
 const roles={teacher:'extra:primary-teacher',registrar:'extra:campus-administrator'};
 const people=Object.fromEntries(subjects.map(s=>[s.key,{cid:s.cid,generation:1,health:100,energy:100,...(roles[s.key]?{firm:5,roleKey:roles[s.key]}:{})}]));
 const firms=[];firms[5]={city:0,sector:5,worksite:{plotId:school}};
 const state={format:2,now:epochAt,people,firms,npcs:[],cases:[],projects:[]},db=wrap(sql),env={XILE_DB:db,WORLD63_FORMAL_INTERIOR_FIXTURE:MARK};
 state.now=(await readWorldClock(db)).worldMs;
 for(const s of subjects){sql.prepare('INSERT INTO users VALUES(?)').run(s.key);sql.prepare('INSERT INTO sessions VALUES(?,?,1)').run('fixture-'+s.key,s.key)}
 await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('', 'synthetic-init', '{}',0,1,epochAt),db.prepare('INSERT INTO society_world VALUES(1,1,?)').bind(JSON.stringify({format:2,now:epochAt}))]);
 await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',epochId,'initial-national-world',0,2,epochAt),...writeState(db,state,2)]);
 const authorize=async req=>sql.prepare('SELECT uid FROM sessions WHERE token=? AND valid=1').get(req.headers.get('X-Fixture-Session'))?.uid??null;
 const requests=Object.fromEntries(subjects.map(s=>[s.key,new Request('https://fixture.invalid/',{headers:{'X-Fixture-Session':'fixture-'+s.key}})]));
 const context=async(_env,s)=>{const h=sql.prepare('SELECT version,body FROM society_world').get();const now=JSON.parse(h.body).now,clock=await readWorldClock(db);return {source:'formal-motion-context-v2',epochId,epochAt,worldVersion:h.version,processedMs:now,worldMs:clock.worldMs,nowMs:clock.serverMs,topologyHash,staticMapRevision,map,clockRunning:true,actorCid:s.cid,actorGeneration:s.generation,subjectKind:s.kind,subjectKey:s.key}};
 const owner=createIsolatedFormalInteriorOwner({env,db,authority:A,approveSubjects:subjects,authorize,readCurrentContext:context,schedulerCapability:Symbol('fixture scheduler'),
 readPhysicalScene:async ({context,subject})=>({scope:MARK,complete:true,receipt:'fixture-complete-scene',epochId,epochAt,worldVersion:context.worldVersion,topologyHash,staticMapRevision,realMs:Date.now(),others:sql.prepare("SELECT h.x,h.y FROM world63_formal_motion_heads h WHERE h.subject_key<>? AND NOT EXISTS(SELECT 1 FROM world63_formal_interior_frame_v1 f WHERE f.request_id=h.last_request AND f.subject_key=h.subject_key AND f.room_after<>'street')").all(subject.key).map(x=>({room:'street',position:[x.x,x.y]}))}),
 readVenueAssignment:async ({subject,context,roleRevision,plotId})=>({scope:MARK,active:!!roles[subject.key],assignmentReceipt:'fixture-assignment-'+subject.key,roleKey:roles[subject.key],cid:subject.cid,generation:subject.generation,worldVersion:context.worldVersion,roleRevision,plotId})});
 assert(owner);const attendance=createIsolatedNamedSchoolAttendance({db,env,interiorOwner:owner,authority:isolatedSchoolAttendanceInstallation});assert(attendance);const head=s=>sql.prepare('SELECT * FROM world63_formal_motion_heads WHERE subject_kind=? AND subject_key=?').get('player',s.key);
 const inserted=sql.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
 let serial=0;
 const act=async(s,op,target)=>owner.act(requests[s.key],env,{op,requestId:'school-motion-'+(++serial),expectedSeq:head(s).seq,plotId:school,...(target==null?{}:{target})});
 const ok=async(...args)=>{const r=await act(...args);assert.equal(r.ok,true,JSON.stringify(r));return r};
 async function walk(s,target){
  const to=space.stations.find(x=>x.id===target).position;
  for(let i=0;i<65;i++){await delay(1250);let v=await act(s,'walk',target);for(let j=0;j<3&&v.code==='fresh-hold-required';j++){await ok(s,'hold');await delay(900);v=await act(s,'walk',target)}assert(v.ok,JSON.stringify({subject:s.key,target,...v}));if(v.position[0]===to[0]&&v.position[1]===to[1])return}
  throw Error('school route did not converge');
 }
 async function arrive(s,target){const pt=space.entrance.approach.map(Math.round);inserted.run(epochId,epochAt,s.kind,s.key,s.cid,s.generation,'fixture-origin-'+s.key,-1,'verified-arrival-anchor',2,(await readWorldClock(db)).worldMs,Date.now()-150,topologyHash,...pt,...pt,s.originReceipt,'1'.repeat(64));await delay(850);let approach=await act(s,'street-walk');for(let i=0;i<4&&approach.code==='fresh-hold-required';i++){await ok(s,'hold');await delay(850);approach=await act(s,'street-walk')}assert(approach.ok,JSON.stringify({actor:s.key,...approach}));await delay(130);await ok(s,'enter');await walk(s,target)}
 const teacher=subjects[0],registrar=subjects[1],student=subjects[2];
 async function freshLease(s,target){for(let i=0;i<4;i++){await delay(130);const h=await act(s,'hold');assert(h.ok,JSON.stringify({actor:s.key,...h}));await delay(130);const lease=await act(s,'lease',target);if(lease.ok)return lease;if(!['station-observation-stale','fresh-hold-required'].includes(lease.code))throw Error(JSON.stringify({actor:s.key,...lease}))}throw Error('lease observation too slow: '+s.key)}
 try{
  await arrive(teacher,room+'/teacher');await arrive(registrar,room+'/registration-staff');await arrive(student,room+'/service');
  // Fixture-only owner capabilities. Translation from private isolated movement
  // proof is confined to this disposable test; never export or activate this bridge.
  async function doSchool(op,auto=false){
   const {state:committed,version}=await readState(db),now=committed.now,base={school,worldVersion:version,worldMs:now},proofs=new Map();let intervalProof=null,leaseQueue=Promise.resolve();
   const pending=new Map(),targetFor=key=>key==='student'?room+(op==='enroll'?'/service':'/student'):key==='teacher'?room+'/teacher':room+'/registration-staff';
   const getPresence=key=>{
    if(pending.has(key))return pending.get(key);
    const task=leaseQueue.then(async()=>{
      let p=await owner.readOwnEvidence(requests[key],env);
      if((!p||!await owner.verifyIsolatedEvidence(p,env))&&auto&&(key!=='registrar'||op==='enroll')){
       const subject=subjects.find(s=>s.key===key),last=sql.prepare("SELECT lease_id FROM world63_formal_interior_frame_v1 WHERE subject_key=? ORDER BY expected_seq DESC LIMIT 1").get(key);
       if(last?.lease_id){await delay(130);await ok(subject,'release')}
       await freshLease(subject,targetFor(key));p=await owner.readOwnEvidence(requests[key],env);
      }
      if(!p||p.formalMutationEligible!==false||!await owner.verifyIsolatedEvidence(p,env))return null;
      proofs.set(key,p);return p;
    });pending.set(key,task);leaseQueue=task.catch(()=>{});return task;
   };
   const presence=async key=>{const p=await getPresence(key);return p&&{source:'authoritative-school-presence-v1',cid:p.cid,generation:p.generation,room:p.room,stationId:p.stationId,x:p.position[0],y:p.position[1],worldVersion:p.worldVersion,sampleWorldMs:p.processedMs}};
   const identity={...base,source:'formal-school-birth-identity-owner-v1',cid:student.cid,generation:1,birthVerified:true,birthReceipt:'fixture-birth',birthMs,age:8,schoolCity:0,bookOwnerUid:'student',bookPerson:'self'};
   const guardian={cid:'fixture-guardian',generation:1,studentCid:student.cid,studentGeneration:1,active:true,relationshipReceipt:'fixture-guardian-owner'};
   const owners={capacity:async()=>({...base,source:'formal-named-school-capacity-owner-v1',approved:true,receiptId:'fixture-school-capacity',rosterRevision:1,firmId:'5',firmRevision:2,seats:[room+'/student']}),
     studentIdentity:async()=>identity,guardianConsent:async()=>({...base,source:'formal-guardian-relation-owner-v1',guardian,consent:{source:'formal-guardian-consent-v1',school,approved:true,receiptId:'fixture-consent',student:identity,guardian,approvedAt:state.now-100,expiresAt:state.now+86400000}}),
     indoorPresence:async(_,id)=>presence(id.cid.replace('fixture-','')),
     staffDuty:async(_,f,kind)=>{const p=await presence(kind);return p&&({...base,source:'formal-school-duty-owner-v1',kind,cid:p.cid,generation:p.generation,firmId:f.firmId,firmRevision:f.revision,stationId:p.stationId,roleKey:roles[kind],assignmentId:'fixture-assignment-'+kind,assignmentRevision:1,shiftId:'fixture-shift',receiptId:'fixture-duty-'+kind,active:true,onDuty:true,qualified:true,startsAt:state.now-60000,endsAt:state.now+8*3600000,sampleWorldMs:now,presence:p})},
     currentEmployment:async(_,f,d)=>({...base,source:'formal-current-school-employment-owner-v1',cid:d.cid,generation:d.generation,active:true,qualified:true,sector:5,firmId:f.firmId,firmRevision:f.revision,assignmentId:d.assignmentId,assignmentRevision:d.assignmentRevision,shiftId:d.shiftId,roleKey:d.roleKey,siteId:school,registrationAuthorized:true}),
     continuousAttendance:async(_,student,t)=>{intervalProof=await attendance.read({actorUid:'student',student,teacher:t,studentPresence:proofs.get('student'),teacherPresence:proofs.get('teacher')});return intervalProof&&{...intervalProof,source:'formal-school-attendance-owner-v1'}}};
   const readAuthority=createNamedSchoolFormalAuthority({db,map,owners},namedSchoolAuthorityInstallation),request='fixture-school-'+op+'-000001';
   const previousReceipt=await db.prepare('SELECT actor,request_id,command,delta,version FROM society_receipts WHERE actor=? AND request_id=?').bind('student',request).first();
   const prepared=await prepareNamedSchoolCapacityCommand(committed,'student',{type:'school',op,person:'self',target:0,request},{enabled:true,map,worldVersion:version,readAuthority,previousReceipt});
   if(!prepared.ok||prepared.replayed)return prepared;
   const fences=[...proofs.values()].map(p=>owner.makeIsolatedFence(p,env));if(intervalProof)fences.push(attendance.makeIsolatedFence(intervalProof));assert(fences.every(Boolean));
   // All actual live leases and original world CAS fenced in the same isolated transaction.
   const checks=fences.map(f=>f.sql).join(' AND '),binds=fences.flatMap(f=>f.bind);const before=await readState(db);applyPreparedSchoolCapacityPatch(committed,prepared,version);
   sql.exec('BEGIN IMMEDIATE');try{const accepted=sql.prepare('INSERT INTO society_receipts SELECT ?,?,?,?,?,? WHERE '+checks).run('student',request,JSON.stringify(prepared.receiptCommand),0,version+1,now,...binds);assert.equal(accepted.changes,1,'lease fence expired');for(const row of writeState(db,committed,version+1,before.previous))await row.run();sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}
   assert.equal(sql.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND request_id=?').get('student',request).n,1);
   return prepared;
  }
  assert.equal((await doSchool('enroll')).ok,false,'unleased arrivals cannot enroll');
  assert.equal((await act(registrar,'lease',room+'/service')).ok,false,'exclusive station preserved');await freshLease(student,room+'/service');await freshLease(registrar,room+'/registration-staff');await freshLease(teacher,room+'/teacher');
  const enrollment=await doSchool('enroll',true);assert(enrollment.ok,JSON.stringify(enrollment));assert.equal(enrollment.view.own.status,'enrolled');
  // Expired previous version evidence is not a current lease.
  assert.equal(await owner.readOwnEvidence(requests.student,env),null);
  await delay(140);await ok(student,'release');await ok(teacher,'release');await ok(registrar,'release');
  await walk(student,room+'/student');
  // A real old-clock sample is committed through the original world CAS in this disposable fixture; no rate change or time jump.
  const checkpoint=async id=>{const before=await readState(db),c=await readWorldClock(db);assert(c.worldMs>=before.state.now);before.state.now=c.worldMs;await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('fixture-clock-owner',id,'{}',0,before.version+1,c.worldMs),...writeState(db,before.state,before.version+1,before.previous)]);return c};
  // Take stationary observations before the exact sampled lesson boundary.
  await delay(130);await ok(student,'hold');await delay(130);await ok(teacher,'hold');await checkpoint('fixture-before-lesson');
  await freshLease(student,room+'/student');await freshLease(teacher,room+'/teacher');
  let lesson=await doSchool('start-lesson',true);if(!lesson.ok){console.log('First uncommitted start denied '+lesson.reason);assert.equal(sql.prepare("SELECT count(*) n FROM society_receipts WHERE actor='student' AND json_extract(command,'$.op')='start-lesson'").get().n,0);await delay(130);await ok(student,'release');await ok(teacher,'release');await delay(130);await ok(student,'hold');await delay(130);await ok(teacher,'hold');await checkpoint('fixture-before-lesson-retry');await freshLease(student,room+'/student');await freshLease(teacher,room+'/teacher');lesson=await doSchool('start-lesson',true)}assert(lesson.ok,JSON.stringify(lesson));assert.equal(lesson.view.own.mastery,10);
  const starts=lesson.patch.namedPrimarySchoolCapacity.entries[0].lesson;assert.equal(starts.endsAt-starts.startsAt,1200000);
  await delay(130);await ok(student,'release');await ok(teacher,'release');
  // No time advance. The existing clock progresses naturally at its isolated 50x origin while both remain at exact stations.
  while((await readWorldClock(db)).worldMs<starts.endsAt+100){await delay(350);await ok(student,'hold');await delay(130);await ok(teacher,'hold');}
  await checkpoint('fixture-after-lesson');await delay(130);await ok(student,'hold');await delay(130);await ok(teacher,'hold');
  await freshLease(student,room+'/student');await freshLease(teacher,room+'/teacher');
  const complete=await doSchool('complete-lesson',true);if(!complete.ok){const clock=await readWorldClock(db);console.log(JSON.stringify({completionRejected:complete.reason,interval:starts,clockRevision:clock.revision,studentRevision:sql.prepare("SELECT revision FROM society_entities WHERE kind='people' AND entity_id='student'").get().revision,frames:sql.prepare("SELECT subject_key,operation,expected_seq,role_revision,world_version,world_ms,real_ms,accepted_real_ms,from_x,from_y,to_x,to_y FROM world63_formal_interior_frame_v1 WHERE subject_key IN ('student','teacher') AND world_ms BETWEEN ? AND ? ORDER BY subject_key,expected_seq").all(starts.startsAt-100000,starts.endsAt+100000)}))}assert(complete.ok,JSON.stringify(complete));assert.equal(complete.view.own.mastery,39);assert.equal(complete.view.own.attendance,1);
  const final=await readState(db);assert.equal(final.state.people.student.students.self.mastery,39);assert.equal(final.state.namedPrimarySchoolCapacity.entries[0].lesson,null);
  await delay(130);await ok(student,'release');await ok(teacher,'release');await freshLease(student,room+'/student');await freshLease(teacher,room+'/teacher');
  const replay=await doSchool('complete-lesson',true);assert(replay.ok&&replay.replayed,JSON.stringify(replay));assert.equal(replay.view.own.mastery,39);
  assert.equal(sql.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get('student').n,3);assert.equal(sql.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
  console.log(JSON.stringify({isolated:true,formalMutationEligible:false,actualMotionReceipts:sql.prepare('SELECT count(*) n FROM world63_formal_interior_frame_v1').get().n,registered:1,lessonStarted:1,lessonCompleted:1,mastery:39,attendance:1,gameElapsedMs:1200000,realElapsedMs:24000}));
 }finally{sql.close()}
});
