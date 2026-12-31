import {readAuthorizedMunicipalDutyCoverage,municipalDutyReadAuthority} from './world63-municipal-duty-view.mjs';
import {test} from 'node:test';import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';import {mkdtempSync,rmSync,readFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {pathToFileURL} from 'node:url';
import {formalPublicDutyAuthority as auth,readFormalPublicDutyPlan,readFormalPublicDutyStatus,issueFormalPublicAppointment,issueFormalPublicAttendance} from './world63-formal-public-duty.mjs';
import {legacyNpcRegistryAuthority,registerLegacyNpcFromFormalSource} from './world63-pop-formal-legacy-registry.mjs';
import {formalPopDurableAuthority,formalPopAdmissionProofDescriptor,materializeFormalPopMember,readFormalPopMember,readFormalPopDurableCounts} from './world63-pop-formal-durable.mjs';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {identity,routinePhase} from '../../site/city2d-routine.js';import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1700000000000,stamp={epochId,epochAt},index=1,sourceKey='1',ordinal=25000000;
const schema=readFileSync(new URL('./world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8').match(/CREATE TRIGGER [\s\S]*?\nEND;|CREATE (?:TABLE|INDEX|VIEW) [\s\S]*?;/g);
const start=(()=>{for(let n=epochAt+120000;n<epochAt+86400000;n+=60000){const p=routinePhase(identity('civic-'+index),n);if(p.index===1&&p.remainingMs>180000)return n}throw Error('no fixture shift')})();
const base=resolveGeneratedPopulation(ordinal,stamp);
const info={cid:'fixture-existing-real-format-cid',generation:5,funds:123,activity:'在岗'};
const firm={city:0,sector:0,open:true,sealed:false,staff:[],cash:500};
const srcSchema=['CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))','CREATE TABLE wallet_canary(n INTEGER)','CREATE TABLE fixture_committed_motion(receipt TEXT PRIMARY KEY,body TEXT NOT NULL)'];
const run=(db,s,...a)=>db.prepare(s).bind(...a).run();
const get=(db,s,...a)=>db.prepare(s).bind(...a).first();
const put=(db,k,id,r,v)=>run(db,'INSERT OR REPLACE INTO society_entities VALUES(?,?,?,?)',k,String(id),r,JSON.stringify(v));
const world=(db,version,now)=>run(db,'INSERT OR REPLACE INTO society_world VALUES(1,?,?)',version,JSON.stringify({format:2,now,tick:Math.floor(now/14400000),works:{},development:{},routines:{}}));
const query=(version=7,worldMs=start)=>({...stamp,index,expectedWorldVersion:version,worldMs});
async function seed(db){
 for(const s of srcSchema)await run(db,s);
 await world(db,7,start);await run(db,'INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',epochId,'initial-national-world',0,2,epochAt);
 await run(db,'INSERT INTO users VALUES(?)','fixture-operator');await put(db,'people','fixture-operator',7,{cid:'fixture-operator-cid',generation:1});await run(db,'INSERT INTO wallet_canary VALUES(999)');
 await put(db,'npcs',index,7,info);await put(db,'firms',0,7,firm);
 for(const s of schema)await run(db,s);
 await run(db,'INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)',epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const r=await registerLegacyNpcFromFormalSource(db,{index,expectedWorldVersion:7,requestId:'local-registry'}, {...stamp,firstIndex:index,lastIndex:index,approvalId:'fixture-existing-identity-only',allowInitialGeneration:false},'fixture-operator',legacyNpcRegistryAuthority);
 assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.identity.registeredCid,info.cid);assert.equal(r.identity.registeredGeneration,5);
}
async function materializeFixture(db){
 // The separate legitimate member mapping in THIS isolated fixture is
 // explicitly provisioned by the national owner helper, never by duty code.
 const p={...stamp,ordinal,populationReference:base.populationReference,sourceKind:'legacy-npc',sourceKey,sourceRevision:7,cid:info.cid,generation:5,worldVersion:7,requestId:'fixture-member-admit',proofId:'fixture-independent-member-proof'};
 const d=await formalPopAdmissionProofDescriptor(p,formalPopDurableAuthority);
 await run(db,'INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)',d.epochId,d.epochAt,d.proofId,d.kind,d.ordinal,d.cid,d.generation,d.expectedRevision,d.worldVersion,d.payloadHash,d.authorityDomain);
 const r=await materializeFormalPopMember(db,p,formalPopDurableAuthority);assert.equal(r.ok,true,JSON.stringify(r));
}
function stepPoints(route){
 const out=[route.pts[0]];
 for(let i=1;i<route.pts.length;i++){const a=route.pts[i-1],b=route.pts[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/16));for(let j=1;j<=n;j++)out.push(j===n?b:[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}
 return out;
}
async function actualLocalMotion(db,p,q,duty){
 // Fixture scene owner walks the actual mapped interior route and persists
 // a bounded final arrival / initial departure movement receipt. It is a
 // fixture-only source, not a deployed formal NPC movement/clock engine.
 const map=expand(region(simulate(0)),0,()=>{}),space=workplaceSpace(map,p.room.split(':')[0],1);
 const route=workplaceRoute(map,{plotId:space.plotId,floor:1,from:{room:p.room,position:duty==='on-duty'?space.landing:p.station},target:duty==='on-duty'?p.siteId:'exit',others:[]});
 assert.ok(route&&route.distance>16);
 const all=stepPoints(route),moved=all.findIndex((v,i)=>i>0&&Math.hypot(v[0]-all[0][0],v[1]-all[0][1])>=20),pts=duty==='on-duty'?all.slice(-4):all.slice(0,moved+1);assert.ok(pts.length>=2);
 const walked=pts.slice(1).reduce((s,b,i)=>s+Math.hypot(b[0]-pts[i][0],b[1]-pts[i][1]),0);
 const m={source:'authoritative-scene',committed:true,pathVerified:true,collisionVerified:true,...stamp,worldVersion:q.expectedWorldVersion,worldMs:q.worldMs,fromWorldMs:q.worldMs-5000,populationReference:p.populationReference,cid:info.cid,generation:5,assignmentId:p.assignmentId,siteId:p.siteId,city:p.city,room:p.room,receiptId:q.motionReceiptId,sceneRevision:q.expectedWorldVersion,mode:'walk',points:pts,position:pts.at(-1),from:pts[0],walked};
 await run(db,'INSERT INTO fixture_committed_motion VALUES(?,?)',m.receiptId,JSON.stringify(m));
 return {motion:m,routeDistance:route.distance,walked};
}
const reader=db=>async x=>{const r=await get(db,'SELECT body FROM fixture_committed_motion WHERE receipt=?',x.receiptId);return r?JSON.parse(r.body):null};
async function flow(db,{restart=async()=>db}={}){
 await seed(db);
 const p=await readFormalPublicDutyPlan(db,query(),auth);
 assert.equal(p.ok,true,JSON.stringify(p));assert.equal(p.membershipAssociated,false);assert.equal(p.siteId,'district-0-0:1/base-1');assert.equal(p.scheduled,true);assert.equal(p.attendanceConfirmed,false);
 assert.equal((await issueFormalPublicAppointment(db,query(),auth)).code,'formal-ordinal-membership-unverified');
 assert.equal((await get(db,'SELECT count(*) n FROM society_pop_events')).n,0);
 await materializeFixture(db);
 const a=await issueFormalPublicAppointment(db,query(),auth);assert.equal(a.ok,true,JSON.stringify(a));assert.equal(a.member.current.occupation.roleKey,'base:1');assert.equal(a.member.current.attendance,null);
 assert.equal((await issueFormalPublicAppointment(db,query(),auth)).replayed,true);
 const q={...query(8,start+120000),duty:'on-duty',motionReceiptId:'local-actual-arrive'};
 await world(db,8,q.worldMs);
 const plan=await readFormalPublicDutyPlan(db,q,auth);assert.equal(plan.ok,true,JSON.stringify(plan));assert.equal(plan.membershipAssociated,true);
 assert.equal((await issueFormalPublicAttendance(db,q,{},auth)).ok,false);
 assert.equal((await issueFormalPublicAttendance(db,q,{readVerifiedMotion:reader(db)},auth)).ok,false);
 const {motion,routeDistance,walked}=await actualLocalMotion(db,plan,q,'on-duty');
 const reject=[{...motion,generation:4},{...motion,siteId:'wrong'},{...motion,worldVersion:7},{...motion,committed:false},{...motion,collisionVerified:false},{...motion,points:[motion.from,[5000,5000],motion.position]},{...motion,fromWorldMs:motion.worldMs},{...motion,position:[0,0]}];
 for(const m of reject)assert.equal((await issueFormalPublicAttendance(db,q,{readVerifiedMotion:async()=>m},auth)).ok,false,JSON.stringify(m));
 const arrived=await issueFormalPublicAttendance(db,q,{readVerifiedMotion:reader(db)},auth);
 assert.equal(arrived.ok,true,JSON.stringify(arrived));assert.equal(arrived.attendanceConfirmed,true);assert.equal(arrived.authorizesPay,false);assert.equal(arrived.authorizesDispatch,false);
 assert.equal(arrived.member.current.attendance.siteId,plan.siteId);assert.equal(arrived.member.current.attendance.duty,'on-duty');
 assert.equal((await issueFormalPublicAttendance(db,q,{readVerifiedMotion:reader(db)},auth)).replayed,true);
 const visible=await readFormalPublicDutyStatus(db,q,{readVerifiedMotion:reader(db)},auth);assert.equal(visible.confirmedOnDuty,true);assert.equal(visible.authorizesPay,false);
 assert.equal((await readFormalPublicDutyStatus(db,q,{readVerifiedMotion:async()=>null},auth)).confirmedOnDuty,false);
 const cq={uid:'fixture-operator',city:0,worldVersion:q.expectedWorldVersion,processedMs:q.worldMs};
 const withoutMotion=await readAuthorizedMunicipalDutyCoverage(db,cq,{},municipalDutyReadAuthority);
 assert.equal(withoutMotion.slots[0].attendance,'recorded-on-duty-location-unknown');assert.equal(withoutMotion.slots[0].confirmedOnDuty,null);assert.equal(withoutMotion.verifiedAtWorkstation,0);assert.equal(withoutMotion.actualNpcOnDuty,null);
 const withMotion=await readAuthorizedMunicipalDutyCoverage(db,cq,{readLatestMotionReceiptId:async()=>q.motionReceiptId,readVerifiedMotion:reader(db)},municipalDutyReadAuthority);
 assert.equal(withMotion.slots[0].attendance,'confirmed-at-workstation');assert.equal(withMotion.verifiedAtWorkstation,1);assert.equal(withMotion.actualNpcOnDuty,null);
 assert.ok(!JSON.stringify(withMotion).includes(info.cid));assert.ok(!JSON.stringify(withMotion).includes(q.motionReceiptId));

 const early={...q,duty:'off-duty',motionReceiptId:'local-temporary-desk-departure'};
 await actualLocalMotion(db,plan,early,'off-duty');
 assert.equal((await issueFormalPublicAttendance(db,early,{readVerifiedMotion:reader(db)},auth)).ok,false);
 assert.equal((await readFormalPublicDutyStatus(db,early,{readVerifiedMotion:reader(db)},auth)).confirmedOnDuty,false);
 
 const leave={...query(9,plan.shiftEnd+1000),duty:'off-duty',motionReceiptId:'local-actual-leave'};
 await world(db,9,leave.worldMs);const leaving=await readFormalPublicDutyPlan(db,leave,auth);assert.equal(leaving.ok,true,JSON.stringify(leaving));assert.equal(leaving.scheduled,false);
 const departed=await actualLocalMotion(db,leaving,leave,'off-duty');
 assert.equal((await issueFormalPublicAttendance(db,{...leave,duty:'on-duty'},{readVerifiedMotion:reader(db)},auth)).ok,false);
 const off=await issueFormalPublicAttendance(db,leave,{readVerifiedMotion:reader(db)},auth);assert.equal(off.ok,true,JSON.stringify(off));assert.equal(off.member.current.attendance.duty,'off-duty');assert.equal(off.attendanceConfirmed,false);
 assert.equal((await issueFormalPublicAttendance(db,leave,{readVerifiedMotion:reader(db)},auth)).replayed,true);
 db=await restart();const persisted=await readFormalPopMember(db,{...stamp,ordinal},formalPopDurableAuthority);assert.equal(persisted.current.attendance.duty,'off-duty');assert.equal(persisted.overlayRevision,4);
 const counts=await readFormalPopDurableCounts(db,stamp,formalPopDurableAuthority);assert.equal(counts.events,3);assert.equal(counts.materialized,1);assert.equal(counts.addedPopulation,0);
 assert.deepEqual(JSON.parse((await get(db,"SELECT body FROM society_entities WHERE kind='npcs' AND entity_id='1'")).body),info);
 assert.deepEqual(JSON.parse((await get(db,"SELECT body FROM society_entities WHERE kind='firms' AND entity_id='0'")).body),firm);assert.equal((await get(db,'SELECT n FROM wallet_canary')).n,999);
 assert.equal((await get(db,"SELECT count(*) n FROM society_pop_authority_proofs WHERE consumed_request IS NOT NULL")).n,4);
 return {routeDistance,walked,departed:departed.walked,events:counts.events,actualProductionAcceptance:false};
}
function sqliteFixture(t){const dir=mkdtempSync(join(tmpdir(),'formal-public-duty-')),file=join(dir,'state.sqlite');let db=new DatabaseSync(file);db.exec('PRAGMA foreign_keys=ON');t.after(()=>{try{db.close()}catch{}rmSync(dir,{recursive:true,force:true})});
 const bridge={prepare(sql){return {first:()=>db.prepare(sql).get(),bind(...a){return {first:()=>db.prepare(sql).get(...a),run:()=>db.prepare(sql).run(...a)}}}},batch(stmts){db.exec('BEGIN IMMEDIATE');try{for(const s of stmts)s.run();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}return stmts.map(()=>({success:true}))}};
 return {bridge,restart(){db.close();db=new DatabaseSync(file);db.exec('PRAGMA foreign_keys=ON');return bridge}};
}
test('native SQLite real roster + mapped workplace + committed movement receipt + formal durable events, restart and unchanged source',async t=>{
 const f=sqliteFixture(t),report=await flow(f.bridge,{restart:async()=>f.restart()});t.diagnostic(JSON.stringify(report));
});
test('actual fixed roster refuses occupied human slot; wrong city or closed unit not published',async t=>{
 const f=sqliteFixture(t),db=f.bridge;await seed(db);
 await put(db,'people','human-fixture',7,{firm:0,role:1});
 await put(db,'firms',0,7,{...firm,staff:['human-fixture']});assert.equal((await readFormalPublicDutyPlan(db,query(),auth)).ok,false);
 await put(db,'firms',0,7,{...firm,staff:[],open:false});assert.equal((await readFormalPublicDutyPlan(db,query(),auth)).ok,false);
 await put(db,'firms',0,7,{...firm,city:1});assert.equal((await readFormalPublicDutyPlan(db,query(),auth)).ok,false);
 await put(db,'firms',0,7,firm);assert.equal((await readFormalPublicDutyPlan(db,query(),auth)).ok,true);
 assert.equal((await get(db,'SELECT count(*) n FROM society_pop_events')).n,0);
});
test('other actually mapped fixed municipal review and police intake stations are distinct but no unassociated member receives events',async t=>{
 const f=sqliteFixture(t),db=f.bridge;await seed(db);
 await put(db,'npcs',2,7,{cid:'fixture-reviewer-cid',generation:2,funds:123});await put(db,'npcs',5,7,{cid:'fixture-police-intake-cid',generation:3,funds:123});
 await put(db,'firms',1,7,{city:0,sector:1,open:true,sealed:false,staff:[],cash:500});
 for(const k of [2,5]){
  const r=await registerLegacyNpcFromFormalSource(db,{index:k,expectedWorldVersion:7,requestId:'fixture-role-'+k},{...stamp,firstIndex:k,lastIndex:k,approvalId:'fixture-existing-identity-only',allowInitialGeneration:false},'fixture-operator',legacyNpcRegistryAuthority);assert.equal(r.ok,true,JSON.stringify(r));
  const p=await readFormalPublicDutyPlan(db,{...query(),index:k},auth);assert.equal(p.ok,true,JSON.stringify(p));assert.equal(p.siteId,k===2?'district-0-0:1/base-2':'district-0-1:1/base-0');assert.equal(p.membershipAssociated,false);
  assert.equal((await issueFormalPublicAppointment(db,{...query(),index:k},auth)).code,'formal-ordinal-membership-unverified');
 }
 assert.equal((await get(db,'SELECT count(*) n FROM society_pop_events')).n,0);
});
test('proof issuance CAS rejects source/world change, recovers lost proof response without duplicating a formal event',async t=>{
 const f=sqliteFixture(t),db=f.bridge;await seed(db);await materializeFixture(db);
 let raced=false;
 const wrap=(mode)=>({prepare(sql){const p=db.prepare(sql);return{bind(...a){const b=p.bind(...a);return{first:()=>b.first(),run:async()=>{
  if(mode==='race'&&!raced&&sql.startsWith('INSERT INTO society_pop_authority_proofs')){raced=true;await world(db,8,start+1)}
  const r=await b.run();
  if(mode==='lost'&&!raced&&sql.startsWith('INSERT INTO society_pop_authority_proofs')){raced=true;throw Error('fixture response lost after local proof write')}
  return r;
 }}}}}});
 const stale=await issueFormalPublicAppointment(wrap('race'),query(),auth);assert.equal(stale.ok,false,JSON.stringify(stale));assert.equal((await get(db,'SELECT count(*) n FROM society_pop_events')).n,0);
 assert.equal((await get(db,'SELECT count(*) n FROM society_pop_authority_proofs')).n,1);
 raced=false;const a=await issueFormalPublicAppointment(wrap('lost'),query(8,start+1),auth);
 assert.equal(a.ok,true,JSON.stringify(a));assert.equal((await get(db,'SELECT count(*) n FROM society_pop_events')).n,1);assert.equal((await get(db,'SELECT count(*) n FROM society_pop_authority_proofs')).n,2);
 assert.equal((await issueFormalPublicAppointment(db,query(8,start+1),auth)).replayed,true);
 assert.equal((await get(db,'SELECT count(*) n FROM society_pop_events')).n,1);
});
test('actual native Workerd D1 durable candidate (same full flow, no production)',async t=>{
 if(!process.env.MINIFLARE_PACKAGE){t.skip('optional local native D1 environment');return}
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE));const dir=mkdtempSync(join(tmpdir(),'formal-public-native-d1-'));let mf;
 const config={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:'export default {fetch(){return new Response("fixture")}}',d1Databases:{FORMAL_FIXTURE:'formal-duty-test'},d1Persist:dir};
 t.after(async()=>{await mf?.dispose();rmSync(dir,{recursive:true,force:true})});
 mf=new Miniflare(config);const db=await mf.getD1Database('FORMAL_FIXTURE');
 const report=await flow(db,{restart:async()=>{await mf.dispose();mf=new Miniflare(config);return mf.getD1Database('FORMAL_FIXTURE')}});t.diagnostic(JSON.stringify({...report,nativeD1:true,restarted:true}));
});
