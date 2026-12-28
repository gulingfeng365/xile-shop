import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {createIsolatedClinicComposition,isolatedClinicAuthority,isolatedClinicResourceDDL} from './world63-isolated-clinic-composition.mjs';
import {performFormalClinicCare} from './world63-formal-clinic.mjs';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';
import {prepareIsolatedInteriorMigration,createIsolatedFormalInteriorOwner,isolatedInteriorAuthority as A} from './world63-formal-interior-owner-candidate.mjs';
const MARK='isolated-formal-interior-owner-v1',epochId='national-initial-world.formal.v2',epochAt=1700000000000,topologyHash='a'.repeat(64),staticMapRevision='b'.repeat(64);
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
function wrap(sql){
 const stmt=(s,args=[])=>{const t=sql.prepare(s);return {sql:s,args,async first(){return t.get(...args)??null},async all(){return {results:t.all(...args)}},async run(){return {meta:{changes:t.run(...args).changes}}}}};
 return {prepare(s){return {bind:(...a)=>stmt(s,a),...stmt(s)}},async batch(rows){sql.exec('BEGIN IMMEDIATE');try{const results=[];for(const r of rows)results.push(await r.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}};
}
test('actual two-person interior movement + registered isolated seat and equipment + care receipt',async()=>{
 const map=expand(region(simulate(0)),0,()=>{}),police=workplaceSpace(map,'district-0-1',1),clinic=workplaceSpace(map,'district-0-4',1),school=workplaceSpace(map,'road-964043736',1);
 assert.ok(police&&clinic&&school,'actual public police, clinic and named primary-school geometry');
 assert.ok(workplaceRoute(map,{plotId:school.plotId,floor:1,from:{room:school.room,position:school.landing},target:school.room+'/teacher',others:[]}));
 const sql=new DatabaseSync(':memory:');sql.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE sessions(token TEXT PRIMARY KEY,uid TEXT,valid INTEGER);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_receipts(actor TEXT,command TEXT,delta INTEGER,request_id TEXT,world_ms INTEGER,version INTEGER,PRIMARY KEY(actor,request_id));
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER);
 CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts WHEN NEW.actor<>'' BEGIN SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version!=(SELECT version+1 FROM society_world); END;
 CREATE TRIGGER society_post AFTER INSERT ON society_receipts WHEN NEW.delta<>0 BEGIN UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id=NEW.actor; END;
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,source_kind TEXT,cid TEXT,generation INTEGER,revision INTEGER,current_json TEXT,PRIMARY KEY(epoch_id,epoch_at,ordinal));
 CREATE TABLE world63_c38_allocation_manifest(epoch_id TEXT,epoch_at INTEGER,manifest_id TEXT);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT);
 CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT);`);
 sql.exec(readFileSync(new URL('./world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8'));
 sql.exec(readFileSync(new URL('./world63-formal-clinic-queue.sql',import.meta.url),'utf8'));sql.exec(isolatedClinicResourceDDL);
 const guard=sql.prepare("SELECT sql FROM sqlite_schema WHERE type='trigger' AND name='world63_formal_motion_guard'").get().sql;
 await assert.rejects(prepareIsolatedInteriorMigration(guard,'0'.repeat(64),A));
 const migration=await prepareIsolatedInteriorMigration(guard,await sha(guard),A);
 sql.exec('BEGIN');for(const d of migration.ddl)sql.exec(d);sql.exec('COMMIT');
 sql.prepare('INSERT INTO users VALUES(?),(?)').run('player-a','player-other');
 sql.prepare('INSERT INTO sessions VALUES(?,?,1),(?,?,1)').run('session-a','player-a','session-other','player-other');
 sql.prepare('INSERT INTO society_world VALUES(1,2,?)').run(JSON.stringify({format:2,now:epochAt}));
 sql.prepare("INSERT INTO society_receipts VALUES('','initial-national-world',0,?,?,2)").run(epochId,epochAt);
 sql.prepare("INSERT INTO society_entities VALUES('people',?,2,?)").run('player-a',JSON.stringify({cid:'player-cid',generation:1,firm:4,role:0,health:100,energy:100,work:{done:false,offSite:false,last:epochAt,elapsed:1000}}));
 sql.prepare("INSERT INTO society_entities VALUES('people',?,2,?)").run('player-other',JSON.stringify({cid:'other-cid',generation:1,health:50,energy:40}));
 sql.prepare('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?)').run(epochId,epochAt,'synthetic-manifest');
 sql.prepare('INSERT INTO society_pop_generated_ranges VALUES(?,?,?)').run(epochId,epochAt,JSON.stringify([[1,10]]));
 sql.prepare("INSERT INTO society_entities VALUES('firms','4',2,?)").run(JSON.stringify({city:0,sector:4,open:true,sealed:false,stock:10,cash:0,staff:['player-a']}));
 sql.prepare("INSERT INTO bank_accounts VALUES('player-other',100)").run();
 const subjects=[{kind:'player',key:'player-a',cid:'player-cid',generation:1,originReceipt:'synthetic-verified-arrival'},
 {kind:'generated-npc',key:'1',cid:'npc-cid',generation:1,originReceipt:'synthetic-scene-anchor',manifestId:'synthetic-manifest'},
 {kind:'player',key:'player-other',cid:'other-cid',generation:1,originReceipt:'other-verified-arrival'}];
 const insert=sql.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
 for(const [i,s] of subjects.entries()){
  const space=i===1?school:clinic,pt=i===2?[space.entrance.approach[0]+60,space.entrance.approach[1]]:space.entrance.approach;
  insert.run(epochId,epochAt,s.kind,s.key,s.cid,s.generation,'arrival-'+i,-1,s.kind==='player'?'verified-arrival-anchor':'generated-scene-anchor',2,epochAt,Date.now()-150,topologyHash,...pt,...pt,s.originReceipt,'1'.repeat(64));
 }
 // Synthetic registered-state fixture AFTER genuine original generated anchor;
 // starting anchor is never claimed to certify travel. Original range/manifest
 // triggers still govern subsequent generated movement. No production member.
 sql.prepare('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)').run(epochId,epochAt,1,'generated-npc','npc-cid',1,1,JSON.stringify({lifeState:'active',occupation:{employerId:'clinic-fixture',sector:4,roleKey:'base:0',assignmentId:'clinic-assignment'}}));
 const db=wrap(sql),env={XILE_DB:db,WORLD63_FORMAL_INTERIOR_FIXTURE:MARK,WORLD63_ISOLATED_CLINIC_FIXTURE:'isolated-clinic-composition-v1'},scheduler=Symbol('synthetic authorized scheduler');
 const authorize=async req=>sql.prepare('SELECT uid FROM sessions WHERE token=? AND valid=1').get(req.headers.get('X-Fixture-Session'))?.uid??null;
 const own=new Request('https://fixture.invalid/',{headers:{'X-Fixture-Session':'session-a'}}),other=new Request('https://fixture.invalid/',{headers:{'X-Fixture-Session':'session-other'}});
 let topology=topologyHash,revision=staticMapRevision,clockRunning=true,sceneReceipt='synthetic-complete-scene',grant=true,externalOthers=[];
 const q=async(_env,s)=>({source:'formal-motion-context-v2',epochId,epochAt,worldVersion:sql.prepare('SELECT version FROM society_world').get().version,processedMs:epochAt,worldMs:epochAt,nowMs:Date.now(),topologyHash:topology,staticMapRevision:revision,map,clockRunning,actorCid:s.cid,actorGeneration:s.generation,subjectKind:s.kind,subjectKey:s.key});
 const open=()=>createIsolatedFormalInteriorOwner({env,db,authority:A,approveSubjects:subjects,authorize,readCurrentContext:q,schedulerCapability:scheduler,
 readPhysicalScene:async ({context,subject})=>({scope:MARK,complete:true,receipt:sceneReceipt,epochId,epochAt,worldVersion:context.worldVersion,topologyHash,staticMapRevision,realMs:Date.now(),others:[...externalOthers,...sql.prepare("SELECT h.x,h.y FROM world63_formal_motion_heads h WHERE (h.subject_kind,h.subject_key)<>(?,?) AND NOT EXISTS(SELECT 1 FROM world63_formal_interior_frame_v1 f WHERE f.request_id=h.last_request AND f.subject_kind=h.subject_kind AND f.subject_key=h.subject_key AND f.room_after<>'street')").all(subject.kind,subject.key).map(x=>({room:'street',position:[x.x,x.y]}))]}),
 readVenueAssignment:async ({subject,context,roleRevision,plotId})=>({scope:MARK,active:grant,assignmentReceipt:'synthetic-assignment-'+subject.key,roleKey:'base:0',cid:subject.cid,generation:subject.generation,worldVersion:context.worldVersion,roleRevision,plotId,assignmentId:'clinic-assignment',employerId:'clinic-fixture'})});
 const owner=open();assert.ok(owner);
 const head=s=>sql.prepare("SELECT * FROM world63_formal_motion_heads WHERE subject_kind=? AND subject_key=?").get(s.kind,s.key);
 let serial=0;
 const act=async(i,op,plot,target,override={})=>{
  const s=subjects[i],input={op,requestId:'fixture-'+(++serial),expectedSeq:head(s).seq,plotId:plot,...(target===undefined?{}:{target}),...override};
  return i===1?owner.actNpc(scheduler,env,s.key,input):owner.act(i===0?own:other,env,input);
 };
 const ok=async(...args)=>{const v=await act(...args);assert.equal(v.ok,true,JSON.stringify(v));return v};
 async function advance(i,space,target){
  const to=target==='exit'?space.landing:space.stations.find(s=>s.id===target).position;
  for(let j=0;j<35;j++){
   await delay(900);
   let v=await act(i,'walk',space.plotId,target);
   // Keep original strict <=2s movement gate; retry only explicit stale
   // rejection (no write) using real stationary renewals, never catch up.
   for(let retry=0;v.code==='fresh-hold-required'&&retry<4;retry++){
    await delay(125);await ok(i,'hold',space.plotId);await delay(750);v=await act(i,'walk',space.plotId,target);
   }
   assert.equal(v.ok,true,JSON.stringify(v));
   if(v.position[0]===to[0]&&v.position[1]===to[1])return v;
  }throw Error('actual mapped route did not converge');
 }
 try{
  async function arrive(i,station){
    await ok(i,'hold',clinic.plotId);
    for(let k=0;k<6;k++){
      await delay(1200);let v=await act(i,'street-walk',clinic.plotId);assert.equal(v.ok,true,JSON.stringify(v));
      if(v.position[0]===clinic.entrance.position[0]&&v.position[1]===clinic.entrance.position[1])break;
    }
    await delay(130);await ok(i,'enter',clinic.plotId);await advance(i,clinic,station);
  }
  await arrive(0,clinic.room+'/base-0');await arrive(2,clinic.room+'/service');
  await ok(0,'hold',clinic.plotId);await delay(130);await ok(0,'lease',clinic.plotId,clinic.room+'/base-0');
  await delay(130);await ok(2,'lease',clinic.plotId,clinic.room+'/service');
  const pp=await owner.readOwnEvidence(other,env),dp=await owner.readOwnEvidence(own,env);
  assert.ok(pp&&dp);assert.equal(pp.formalMutationEligible,false);
  const expiry=Math.min(pp.leaseUntilRealMs,dp.leaseUntilRealMs);
  sql.prepare('INSERT INTO isolated_clinic_resource_head VALUES(4,2,1,?,?,?)').run('registry-fixture','resource-lease-fixture',expiry);
  sql.prepare('INSERT INTO isolated_clinic_resource_item VALUES(4,?,?,?,?,?,?,?,1,0,0)').run('fixture-seat','seat-receipt','ordinary-waiting-seat',clinic.room+'/waiting',null,null,null);
  sql.prepare('INSERT INTO isolated_clinic_resource_item VALUES(4,?,?,?,?,?,?,?,1,0,0)').run('fixture-equipment','equipment-receipt','ordinary-consultation-equipment',clinic.room+'/service',clinic.room+'/base-0',0,'player-a');
  sql.prepare('INSERT INTO isolated_clinic_attendance VALUES(?,?,?,?,?,?,?,?,?)').run('player-a','player-cid',1,4,0,2,epochAt,epochAt,'isolated-actual-role-attendance');
  const keys=await Promise.all([crypto.subtle.generateKey('Ed25519',true,['sign','verify']),crypto.subtle.generateKey('Ed25519',true,['sign','verify'])]);
  const adapter=await createIsolatedClinicComposition({authority:isolatedClinicAuthority,env,db,interiorOwner:owner,patientRequest:other,providerRequest:own,capacityKeys:keys[0],positionKeys:keys[1],
   getVerifiedMap:async p=>({epochId,epochAt,worldVersion:sql.prepare('SELECT version FROM society_world').get().version,worldMs:epochAt,map}),workplaceSpace});
  assert.ok(adapter);
  const reg=await adapter.command('patient',{op:'register',request:'actual-reg'});assert.equal(reg.ok,true,JSON.stringify(reg));
  const call=await adapter.command('provider',{op:'call',request:'actual-call',ticket:reg.ticket.ticket,revision:reg.ticket.revision});assert.equal(call.ok,true,JSON.stringify(call));
  const prep=await adapter.prepareCare(reg.ticket.ticket,{recover:p=>p,atHospital:(f,spot)=>spot.room===clinic.room});assert.equal(prep.ok,true,JSON.stringify(prep));assert.equal(prep.formalMutationEligible,false);
  const read=(kind,id)=>JSON.parse(sql.prepare('SELECT body FROM society_entities WHERE kind=? AND entity_id=?').get(kind,id).body);
  const f=read('firms','4'),p=read('people','player-other'),d=read('people','player-a'),world={now:epochAt,tick:1,people:{'player-other':p,'player-a':d},firms:[]};world.firms[4]=f;
  const l=prep.lease,care=performFormalClinicCare(world,'player-other',4,l.requestId,prep.options);assert.equal(care.ok,true,JSON.stringify(care));
  const receipt=()=>sql.prepare('INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms) VALUES(?,?,?,?,CASE WHEN '+l.fence.sql+' THEN 3 ELSE -1 END,?)').run('player-other',l.requestId,JSON.stringify({type:'clinic',firm:4,request:l.requestId}),care.delta,...l.fence.bind,epochAt);
  sql.exec("UPDATE isolated_clinic_resource_item SET occupied=1 WHERE resource='fixture-equipment'");assert.throws(receipt,/society_conflict/);assert.equal(sql.prepare('SELECT deposit FROM bank_accounts').get().deposit,100);
  sql.exec("UPDATE isolated_clinic_resource_item SET occupied=0 WHERE resource='fixture-equipment'");
  sql.exec('BEGIN IMMEDIATE');try{receipt();sql.prepare(l.link.sql).run(...l.link.bind);sql.prepare("UPDATE society_entities SET revision=3,body=? WHERE kind='people' AND entity_id='player-other'").run(JSON.stringify(p));sql.prepare("UPDATE society_entities SET revision=3,body=? WHERE kind='firms' AND entity_id='4'").run(JSON.stringify(f));sql.exec('UPDATE society_world SET version=3');sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}
  assert.equal(p.health,85);assert.equal(f.stock,9);assert.equal(sql.prepare('SELECT deposit FROM bank_accounts').get().deposit,88);assert.equal(sql.prepare('SELECT COUNT(*) n FROM clinic_queue_care_links').get().n,1);
  assert.throws(receipt);assert.equal(sql.prepare('SELECT deposit FROM bank_accounts').get().deposit,88);
  // The committed care advanced canonical world. Old interior leases cannot
  // authorize completion. Renew each through actual original hold and lease.
  assert.equal((await adapter.command('provider',{op:'complete',request:'complete-old-frame',ticket:reg.ticket.ticket,revision:call.ticket.revision})).ok,false);
  await delay(Math.max(150,Math.max(pp.leaseUntilRealMs,dp.leaseUntilRealMs)-Date.now()+150));
  await ok(0,'hold',clinic.plotId);await ok(2,'hold',clinic.plotId);await delay(130);
  await ok(0,'lease',clinic.plotId,clinic.room+'/base-0');await delay(130);await ok(2,'lease',clinic.plotId,clinic.room+'/service');
  const pp2=await owner.readOwnEvidence(other,env),dp2=await owner.readOwnEvidence(own,env);assert.ok(pp2&&dp2);
  assert.equal(pp2.worldVersion,3);assert.equal(dp2.worldVersion,3);
  sql.prepare("UPDATE isolated_clinic_resource_head SET world_version=3,registry_revision=2,receipt=?,lease_id=?,expires=? WHERE firm=4").run('registry-fixture-v2','resource-lease-fixture-v2',Math.min(pp2.leaseUntilRealMs,dp2.leaseUntilRealMs));
  const complete=await adapter.command('provider',{op:'complete',request:'actual-completion',ticket:reg.ticket.ticket,revision:call.ticket.revision});
  assert.equal(complete.ok,true,JSON.stringify(complete));assert.equal(sql.prepare('SELECT status FROM clinic_queue_tickets').get().status,'completed');
  assert.equal(sql.prepare('SELECT deposit FROM bank_accounts').get().deposit,88);assert.equal(sql.prepare('SELECT COUNT(*) n FROM clinic_queue_care_links').get().n,1);
 }finally{sql.close()}
});
