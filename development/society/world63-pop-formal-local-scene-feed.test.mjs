import {createHash} from 'node:crypto';
import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {join} from 'node:path';import {performance} from 'node:perf_hooks';
import {region,simulate,width,originY,column,row} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {wards} from '../../site/city2d-atlas.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {day} from '../../site/city2d-routine.js';
import {readAuthorizedFormalLocalScene} from './world63-pop-formal-local-scene-feed.mjs';
import {world63AuthEntry} from './world63-auth-entry.mjs';
import {hash} from './worker.mjs';
import {playerProfile} from '../../site/city2d-avatar.js';
import {createFormalLocalSceneOverlay} from '../../site/city2d-formal-local-scene-overlay.js';
import {sampleFormalVisualPlan} from '../../site/city2d-formal-local-scene-render.js';
import {formalPopAdmissionProofDescriptor,materializeFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,activateGeneratedAdmission,readGeneratedAdmission} from './world63-pop-formal-generated-admission.mjs';
import {formalPopSceneAuthority as S,readLocalFormalPopScene,formalDistrictAtScene,formalSceneGeographyCoverage,mergeFormalPopScene,FORMAL_SCENE_LIMIT} from './world63-pop-formal-local-scene.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1700000000000,worldVersion=7;
const local=fileURLToPath(new URL('.',import.meta.url)),schemas=['world63-pop-formal-durable-candidate.sql','world63-pop-formal-generated-admission-candidate.sql'].flatMap(f=>readFileSync(join(local,f),'utf8').match(/CREATE TRIGGER [\s\S]*?\nEND;|CREATE (?:TABLE|INDEX|VIEW) [\s\S]*?;/g));
const fixtures=['CREATE TABLE society_presence(actor TEXT PRIMARY KEY,alias TEXT,room TEXT,x INTEGER,y INTEGER,vehicle INTEGER,seen INTEGER)','CREATE TABLE society_outfits(actor TEXT PRIMARY KEY,detail TEXT)','CREATE TABLE freedom_event_archive(actor TEXT,sequence INTEGER,body TEXT)','CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)','CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER)','CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))'];
function adapter(native){
 let reads=0;
 return {get reads(){return reads},prepare(sql){const stmt=native.prepare(sql);function wrap(args){return {first:async()=>{reads++;return stmt.get(...args)??null},all:async()=>{reads++;return {success:true,results:stmt.all(...args)}},run:async()=>({success:true,meta:{changes:stmt.run(...args).changes}})}}return {bind:(...args)=>wrap(args),...wrap([])}}}
}
async function init(native,db){
 native.exec('PRAGMA temp_store=MEMORY;'+fixtures.join(';')+';'+schemas.join('\n'));
 native.prepare('INSERT INTO users VALUES(?)').run('scene-fixture-owner');
 native.prepare('INSERT INTO society_world VALUES(1,?,?)').run(worldVersion,JSON.stringify({format:2,now:epochAt+day}));
 native.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);
 native.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const q={epochId,epochAt,worldVersion,operatorUid:'scene-fixture-owner',approvalId:'scene-fixture-first-600k'},p=await describeGeneratedAdmissionApproval(db,q,A);assert.equal(p?.generated,600000);
 // Local synthetic fixture only. Full actual CID sweep is separately verified
 // by #673; this test exercises the read-only scene projection.
 native.prepare('INSERT INTO society_pop_generated_approvals(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,collision_sweep_sha) VALUES(?,?,?,?,?,?,?,?)').run(epochId,epochAt,q.approvalId,q.operatorUid,worldVersion,p.planJson,p.planHash,'a'.repeat(64));
 assert.equal((await activateGeneratedAdmission(db,{...q,planHash:p.planHash},A)).ok,true);
}
const map=()=>expand(region(simulate(0)),0,()=>{});
const midnight=Math.ceil((epochAt+28800000)/day)*day-28800000;
const scope=worldMs=>({epochId,epochAt,worldVersion,worldMs,sceneRevision:1,topologyRevision:1});
function viewAt(w,a,worldMs){
 const center=w.at(a.i*width+420,originY(a.j)+220),position=[center.x+420,center.y+220];
 const tiles=[];for(const [u,v] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[-1,-1],[1,-1],[-1,1],[1,1]]){const t=w.at((a.i+u)*width+420,originY(a.j+v)+220);if(t&&!tiles.some(x=>x.key===t.key))tiles.push(t)}
 return {map:w,observer:{room:'street',city:a.city,position,worldVersion,worldMs,sceneRevision:1},visibleTiles:tiles,scope:scope(worldMs)};
}
test('authenticated recent visual hint opens bounded registered plans, refresh stays stable and no query writes',async t=>{
 const native=new DatabaseSync(':memory:'),db=adapter(native);t.after(()=>native.close());await init(native,db);
 const uid='scene-fixture-owner',cid='scene-fixture-existing-player',w=map(),worldMs=midnight+8*3600000;
 const a={ok:true,uid,world:{version:worldVersion,processedMs:epochAt+day},clock:{worldMs,paused:false}};
 native.prepare('UPDATE society_world SET body=?').run(JSON.stringify({format:2,now:a.world.processedMs,works:{},development:{}}));
 native.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,1,JSON.stringify({cid,generation:1,avatar:null}));
 native.prepare('INSERT INTO society_outfits VALUES(?,?)').run(uid,JSON.stringify({avatar:playerProfile(uid,null,1,worldMs),onlineSince:worldMs}));
 const signedToken='local-scene-synthetic-session-only';
 native.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await hash(signedToken),uid,new Date(Date.now()+600000).toISOString());
 const realRouter=world63AuthEntry({},{api:'/api/world/world63/society'}),env={XILE_DB:db,SOCIETY:'enabled',WORLD_CLOCK:{fetch:async()=>Response.json({worldMs,paused:false,rate:50})}};
 const signed=(token=signedToken)=>realRouter.fetch(new Request('https://fixture.test/api/world/world63/society?feed=formal-local-scene',{headers:{Cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63'}}),env);
 const get=(query='feed=formal-local-scene',auth=a)=>readAuthorizedFormalLocalScene({XILE_DB:db},uid,auth,new URL('https://fixture.test/api/world/world63/society?'+query));
 const insert=native.prepare("INSERT INTO society_presence VALUES(?,?,?,?,?,?,?) ON CONFLICT(actor) DO UPDATE SET x=excluded.x,y=excluded.y,seen=excluded.seen");
 let best=null;for(const ward of wards.filter(x=>x.city===0).slice(0,16)){
  const base=viewAt(w,ward,worldMs).observer.position;
  let q;for(const dx of [0,40,-40,80,-80,120,-120])for(const dy of [0,30,-30,60,-60,100,-100]){
   const p=[base[0]+dx,base[1]+dy];if(!q&&!blocker('street',p[0],p[1],w,true)&&pedestrianRoadPlace(w.at(...p),...p)!=='road')q=p;
  }if(!q)continue;
  insert.run(uid,'fixture','street',...q,0,Date.now());
  const res=await get(),v=await res.json();if(res.status===503)assert.fail(JSON.stringify(v));
  if(v.available&&v.modelPlans.length){best={q,v};break}console.log('fixture viewport',v.reason??'plans-empty',q);
 }
 assert.ok(best,'actual walking viewport has admitted plans');
 const writes=native.prepare('SELECT total_changes() n').get().n;
 const pilot=await (await readAuthorizedFormalLocalScene({XILE_DB:db,WORLD63_WORKDAY_STREET:'single-layer-pilot-v1',
  WORLD63_FORMAL_BAKERY_FIRST_SHIFT_MODE:'owner-approved-bakery-first-shift-v1'},uid,a,
  new URL('https://fixture.test/api/world/world63/society?feed=formal-local-scene'))).json();
 assert.equal(pilot.available,true);
 assert.equal(pilot.sceneLayer,undefined);
 assert.equal(pilot.workdayWalk,undefined,'absent receipt tables must not fabricate a pedestrian');
 assert.ok(pilot.modelPlans.every(p=>!Object.hasOwn(p,'modelHouseholdReference')));
 const res=await get(),v=await res.json();assert.equal(res.status,200);assert.equal(v.available,true);assert.equal(v.formalPresence,false);assert.equal(v.viewerCid,cid);assert.equal(v.viewerGeneration,1);assert.ok(v.checkedIdentities<=12);assert.ok(v.modelPlans.length<=12);assert.equal(v.writes,0);
 assert.deepEqual(v.modelPlans.map(p=>p.registeredCid),best.v.modelPlans.map(p=>p.registeredCid));
 // The internal registered model's stable household link is not needed by
 // the ordinary visual client. A real authenticated viewport response must
 // remove only that private field, leaving identity, route, count, proof
 // states and simulation untouched. Compare the exact same native snapshot.
 const tiles=[],i=column(best.q[0]),j=row(best.q[1]);
 for(const [u,wj] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
  const tile=w.at((i+u)*width+width/2,originY(j+wj)+220);if(tile&&!tiles.some(t=>t.key===tile.key))tiles.push(tile)
 }
 const internal=await readLocalFormalPopScene(db,{map:w,observer:{room:'street',city:v.viewport.city,position:best.q,worldVersion:v.scope.worldVersion,worldMs:v.scope.worldMs,sceneRevision:v.scope.sceneRevision},visibleTiles:tiles,scope:v.scope,publicVisual:true},S);
 assert.equal(internal.ok,true);assert.equal(internal.modelPlans.length,v.modelPlans.length);
 assert.ok(internal.modelPlans.every(p=>typeof p.modelHouseholdReference==='string'));
 assert.ok(v.modelPlans.every(p=>!Object.hasOwn(p,'modelHouseholdReference')));
 assert.deepEqual(v.modelPlans,internal.modelPlans.map(({modelHouseholdReference,...plan})=>plan));
 const signedRes=await signed(),signedView=await signedRes.json();assert.equal(signedRes.status,200);assert.equal(signedView.available,true);assert.equal(signedView.viewerCid,cid);assert.ok(signedView.modelPlans.length>0&&signedView.modelPlans.every(p=>!Object.hasOwn(p,'modelHouseholdReference')));assert.equal((await signed('invalid-synthetic-session')).status,401);
 for(let k=0;k<v.modelPlans.length;k++){
  const p=v.modelPlans[k],clock={...v.scope,worldMs:p.calendarDay*day-28800000-(v.scope.scheduleOffsetMs??0)+p.departureLocalMs+Math.floor(p.travelMs/2)};
  assert.deepEqual(sampleFormalVisualPlan(p,clock),sampleFormalVisualPlan(internal.modelPlans[k],clock));
 }
 assert.equal((await get('feed=formal-local-scene&x=0')).status,400);
 assert.equal((await get('feed=formal-local-scene&feed=formal-local-scene')).status,400);
 assert.equal((await get('feed=formal-local-scene',{...a,uid:'another'})).status,503);
 assert.equal(native.prepare('SELECT total_changes() n').get().n,writes);
 // Actual client controller, deterministic rendering at the selected plan time.
 let tick=0,calls=0;
 const p=v.modelPlans[0],dayStart=p.calendarDay*day-28800000;
 const context={active:true,actorScope:v.viewerScope,readScope:v.viewerScope,cid,generation:1,worldVersion,worldMs:dayStart+p.departureLocalMs+Math.floor(p.travelMs/2)+0.75,x:best.q[0],y:best.q[1],topology:1};
 const overlay=createFormalLocalSceneOverlay({now:()=>tick,fetcher:async(path,opts)=>{calls++;assert.equal(path,'/api/world/world63/society?feed=formal-local-scene');assert.equal(opts.method,'GET');assert.equal(opts.credentials,'same-origin');return Response.json(v)}});
 assert.deepEqual(overlay.update(context),[]);await new Promise(r=>setImmediate(r));
 const visible=overlay.update(context);assert.ok(visible.length>0);assert.ok(visible.every(x=>x.positionAuthority==='model-visual-only'&&!x.formalPresence&&!x.solid&&!x.interactable));
 for(let i=0;i<1000;i++){tick+=1;overlay.update(context)}assert.equal(calls,1);
 const newer={...v,scope:{...v.scope,worldVersion:worldVersion+1},modelPlans:v.modelPlans.map(p=>({...p,worldVersion:worldVersion+1}))};
 const ahead=createFormalLocalSceneOverlay({now:()=>tick,fetcher:async()=>Response.json(newer)});ahead.update(context);await new Promise(r=>setImmediate(r));assert.ok(ahead.update(context).length>0,'new authenticated server scene tolerates delayed ordinary browser view');assert.deepEqual(ahead.update({...context,worldVersion:worldVersion+2}),[],'older server scene forbidden');
 assert.deepEqual(overlay.update({...context,topology:2}),[]);assert.deepEqual(overlay.update({...context,active:false}),[]);
 native.prepare('UPDATE society_presence SET seen=0 WHERE actor=?').run(uid);assert.equal((await(await get()).json()).available,false);
 native.prepare('UPDATE society_presence SET seen=?,vehicle=1 WHERE actor=?').run(Date.now(),uid);assert.equal((await(await get()).json()).available,false);
 native.prepare('UPDATE society_presence SET vehicle=0 WHERE actor=?').run(uid);native.prepare('UPDATE society_entities SET body=? WHERE kind=? AND entity_id=?').run(JSON.stringify({cid:'different-life',generation:2,avatar:null}),'people',uid);
 assert.equal((await(await get()).json()).available,false);
 console.log(JSON.stringify({realMap:true,authenticatedOwnPresence:true,plans:v.modelPlans.length,checked:v.checkedIdentities,visible:visible.length,stableRefresh:true,forgedCoordinate:400,duplicateFeed:400,wrongUid:503,staleRejected:true,vehicleRejected:true,changedLifeRejected:true,clientCallsPer1000Frames:1,readOnly:true,formalAttendance:0}));
});

import {generatedFormalCidProposal,formalPopEventProofDescriptor,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');

test('authorized materialized street reads current appointments and immutable recent walks only',async t=>{
 const sql=new DatabaseSync(':memory:'),db=adapter(sql);t.after(()=>sql.close());await init(sql,db);
 const viewer='scene-fixture-owner',worldMs=midnight+8*3600000,processedMs=epochAt+day;
 const authority={ok:true,uid:viewer,world:{version:worldVersion,processedMs},clock:{worldMs,paused:false}};
 const mode={WORLD63_WORKDAY_STREET_NATIONAL:'owner-approved-materialized-walks-v1'};
 const address=new URL('https://fixture.test/api/world/world63/society?feed=formal-local-scene');
 const get=async(options=mode)=> (await readAuthorizedFormalLocalScene({XILE_DB:db,...options},viewer,authority,address)).json();
 sql.prepare('UPDATE society_world SET body=?').run(JSON.stringify({format:2,now:processedMs,works:{},development:{}}));
 sql.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',viewer,1,JSON.stringify({cid:'test-player',generation:1,avatar:null}));
 sql.prepare('INSERT INTO society_outfits VALUES(?,?)').run(viewer,JSON.stringify({avatar:playerProfile(viewer,null,1,worldMs),onlineSince:worldMs}));
 const w=map(),[x,y]=viewAt(w,wards[0],worldMs).observer.position;
 const legal=(a,b)=>{const tile=w.at(a,b);return !!tile&&!tile.water&&!tile.lake&&!tile.network?.tunnel&&!blocker('street',a,b,w,true)&&pedestrianRoadPlace(tile,a,b)!=='road'};
 const points=[];
 for(let dx=-180;dx<=180;dx+=40)for(let dy=-180;dy<=180;dy+=40){
  if(legal(x+dx,y+dy)&&legal(x+dx-1,y+dy))points.push([x+dx,y+dy]);
 }
 assert.ok(points.length>=4);
 sql.prepare("INSERT INTO society_presence VALUES(?,?,'street',?,?,0,?)").run(viewer,'fixture',...points[0],Date.now());
 assert.equal((await get()).workdayWalks,undefined);
 // Synthetic input evidence, not a motion writer test. Keep real receipt
 // immutability, head-application triggers, materialization and appointment.
 const ddl=readFileSync(join(local,'world63-formal-motion-encounter-candidate.sql'),'utf8');
 sql.exec(ddl.slice(0,ddl.indexOf('CREATE TABLE world63_formal_encounter_receipts'))+
  ddl.slice(ddl.indexOf('CREATE TRIGGER world63_formal_motion_apply'),ddl.indexOf('CREATE TRIGGER world63_formal_encounter_guard'))+
  ddl.match(/CREATE INDEX world63_formal_motion_scene_index[^;]+;/)[0]);
 sql.exec(`CREATE TABLE world63_c38_allocation_manifest(epoch_id TEXT,epoch_at INTEGER,manifest_id TEXT,PRIMARY KEY(epoch_id,epoch_at));
 CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT PRIMARY KEY);
 CREATE TABLE world63_c38_alias_index(formal_cid TEXT PRIMARY KEY,formal_ordinal INTEGER UNIQUE,generation INTEGER,manifest_id TEXT);
 CREATE TABLE world63_formal_interior_frame_v1(epoch_id TEXT,epoch_at INTEGER,subject_kind TEXT,subject_key TEXT,expected_seq INTEGER,cid,generation,
 manifest_id,topology_hash,real_ms,request_id,room_after,room_before,operation,role_revision,role_hash,static_map_revision,
 payload_hash,world_version,world_ms,street_x0,street_y0,street_x,street_y,
 prior_receipt,processed_ms,accepted_real_ms,plot_id,from_x,from_y,to_x,to_y,station_id,lease_id,lease_until,geometry_hash,source_proof,
 PRIMARY KEY(epoch_id,epoch_at,subject_kind,subject_key,expected_seq));`);
 const manifest='c'.repeat(64);
 sql.prepare('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?)').run(epochId,epochAt,manifest);
 function proof(p){
  sql.prepare('INSERT INTO society_pop_authority_proofs VALUES(?,?,?,?,?,?,?,?,?,?,?,NULL)')
   .run(epochId,epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,p.worldVersion,p.payloadHash,p.authorityDomain);
 }
 const assigned=[];
 async function assign(ordinal){
  const base={epochId,epochAt,worldVersion,ordinal,generation:1};
  const populationReference=resolveGeneratedPopulation(ordinal,base).populationReference;
  const q={...base,populationReference,sourceKind:'generated-npc',sourceRevision:0,sourceKey:populationReference,
   cid:await generatedFormalCidProposal(base),requestId:'admit-'+ordinal,proofId:'admit-proof-'+ordinal};
  proof(await formalPopAdmissionProofDescriptor(q,formalPopDurableAuthority));
  const member=await materializeFormalPopMember(db,q,formalPopDurableAuthority);assert.ok(member.ok,ordinal+" "+member.code);
  let rev=1;
  async function event(type,data){
   const z={...q,type,data,worldMs:epochAt+rev,expectedRevision:rev,requestId:type+ordinal,proofId:'proof-'+type+ordinal};
   proof(await formalPopEventProofDescriptor(z,formalPopDurableAuthority));
   const r=await appendFormalPopEvent(db,z,formalPopDurableAuthority);assert.ok(r.ok,r.code);rev++;
  }
  await event('life-state',{lifeState:'active',age:29});
  if(ordinal!==53)await event('appointment',{assignmentId:'private-job-'+ordinal,roleKey:'base:0',employerId:'private-employer',sector:2});
  assigned.push({q,event});
  return q;
 }
 for(const ordinal of [47,48,49,50,51,52,53,54,55,46])await assign(ordinal);
 const topology=sha(['formal-motion-topology-v1',epochId,epochAt,{},{},[]]),now=Date.now();
 for(const {q:{ordinal,cid}} of assigned){
  const [a,b]=points[ordinal===47||ordinal===49?1:ordinal===48?2:3],kind=ordinal===51?'hold':'walk';
  const topologyHash=ordinal===52?'e'.repeat(64):topology;
  const source='direction:east',request='walk-'+ordinal,at=ordinal===50?now-2501:now;
  const k=[epochId,epochAt,'generated-npc',String(ordinal),cid,1,request,0,kind];
  const hash=sha([...k,source,[a-1,b],[a,b],topologyHash]);
  sql.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .run(...k,worldVersion,processedMs,at,topologyHash,a-1,b,a,b,source,ordinal===54?'f'.repeat(64):hash);
 }
 assert.throws(()=>sql.exec('UPDATE world63_formal_motion_receipts SET x=0'),/immutable/);
 sql.exec("UPDATE world63_formal_motion_heads SET seq=9 WHERE subject_key='55'");
 sql.prepare('UPDATE society_presence SET seen=?').run(now);
 let inspected=0;
 const original=db.prepare;
 db.prepare=s=>{
  if(s.includes('WITH h AS MATERIALIZED')){
   const plan=sql.prepare('EXPLAIN QUERY PLAN '+s).all().map(x=>x.detail);
   assert.equal(plan.filter(x=>x.includes('SEARCH world63_formal_motion_heads USING INDEX world63_formal_motion_scene_index')).length,2);
   assert.ok(plan.some(x=>x.includes('society_pop_source_cid_idx')));
   assert.ok(!plan.some(x=>x.startsWith('SCAN ')&&!['SCAN h','SCAN sqlite_schema','SCAN west','SCAN east'].includes(x)),plan.join(' '));
   inspected++;
  }
  return original(s);
 };
 const before=sql.prepare('SELECT total_changes() n').get().n;
 assert.equal((await get({})).workdayWalks,undefined);
 assert.equal((await get({WORLD63_WORKDAY_STREET_NATIONAL:'yes'})).workdayWalks,undefined);
 assert.equal(inspected,0);
 const v=await get();
 assert.equal(v.available,true,v.reason);
 assert.equal(inspected,1);
 assert.equal(v.workdayWalks?.length,2);
 assert.ok(v.modelPlans.length+v.workdayWalks.length<=12);
 for(const w of v.workdayWalks){
  assert.deepEqual(Object.keys(w).sort(),['dir','ttl','x','y']);
  assert.ok(w.ttl>0&&w.ttl<=2500);
 }
 assert.ok(!JSON.stringify(v).includes('private-'));
 assert.equal(sql.prepare('SELECT total_changes() n').get().n,before);
 sql.prepare('INSERT INTO world63_c38_allocation_revocations VALUES(?)').run(manifest);
 assert.equal((await get()).workdayWalks,undefined);
 sql.exec('DELETE FROM world63_c38_allocation_revocations');
 sql.exec("UPDATE society_presence SET room='shop'");
 assert.equal((await get()).available,false);
 sql.exec("UPDATE society_presence SET room='street'");
 const denied=await readAuthorizedFormalLocalScene({XILE_DB:db,...mode},viewer,{...authority,uid:'wrong-user'},address);
 assert.equal(denied.status,503);
 sql.prepare(`INSERT INTO world63_formal_interior_frame_v1(epoch_id,epoch_at,subject_kind,subject_key,
 expected_seq,cid,generation,manifest_id,topology_hash,real_ms,request_id,room_after)
 VALUES(?,?,'generated-npc','48',0,?,1,?,?,?,'entered','shop')`).run(epochId,epochAt,assigned[1].q.cid,manifest,topology,now);
 assert.equal((await get()).workdayWalks.length,1);
 // A second owner moves the active heads after proof lookup. The read
 // cannot leak the earlier positions even though their TTL has not run out.
 let statements=0;
 const racing={prepare(s){
  const statement=original(s);
  if(!s.includes('WITH h AS MATERIALIZED'))return statement;
  return {bind(...args){
   const query=statement.bind(...args);
   return {async all(){
    if(++statements===2)sql.exec("UPDATE world63_formal_motion_heads SET seq=2 WHERE subject_key IN ('47','49')");
    return query.all();
   }};
  }};
 }};
 assert.equal((await get({...mode,XILE_DB:racing})).workdayWalks,undefined);
 assert.equal(statements,2);
 sql.exec("UPDATE world63_formal_motion_heads SET seq=1 WHERE subject_key IN ('47','49')");
 for(const i of [0,2])await assigned[i].event('leave',{assignmentId:'private-job-'+assigned[i].q.ordinal});
 assert.equal((await get()).workdayWalks,undefined);

 // Advance past earlier samples. Build a single-sided crowd where the first
 // 24 by recency contain 12 bad proofs and 12 copies of one valid location.
 // A full extra batch west of the circular viewport must not starve them.
 let clock=now+3000;
 t.mock.method(Date,'now',()=>clock);
 const approved=[];
 const ranges=JSON.parse(sql.prepare('SELECT ranges_json FROM society_pop_generated_ranges WHERE ordinal_first<=46 LIMIT 1').get().ranges_json);
 for(const [start,end] of ranges){
  for(let n=Math.max(1000,start);n<=end&&approved.length<36;n++)approved.push(n);
  if(approved.length===36)break;
 }
 assert.equal(approved.length,36);
 const [vx,vy]=points[0],east=[];
 for(let dx=40;dx<=600;dx+=40)for(let dy=-260;dy<=260;dy+=40){
  const a=vx+dx,b=vy+dy;
  if(legal(a,b)&&legal(a-1,b))east.push([a,b]);
 }
 assert.ok(east.length>=13);
 for(let i=0;i<36;i++){
  const {ordinal,cid}=await assign(approved[i]);
  const [a,b]=east[i<24?0:i-23];
  const k=[epochId,epochAt,'generated-npc',String(ordinal),cid,1,'crowd-'+ordinal,0,'walk'];
  const source='direction:east',hash=sha([...k,source,[a-1,b],[a,b],topology]);
  sql.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .run(...k,worldVersion,processedMs,clock-i,topology,a-1,b,a,b,source,i<12?'0'.repeat(64):hash);
 }
 sql.prepare('UPDATE society_presence SET seen=?').run(clock);
 const decoy=sql.prepare('INSERT INTO world63_formal_motion_heads VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
 for(let i=0;i<48;i++)decoy.run(epochId,epochAt,'generated-npc',String(200+i),'decoy-'+i,1,1,worldVersion,
  processedMs,clock,topology,vx-1400,vy+1200+i,'outside-'+i);
 const changed=sql.prepare('SELECT total_changes() n').get().n;
 const start=db.reads;
 await get({});
 const baseline=db.reads-start,prior=db.reads;
 const dense=await get();
 const extra=db.reads-prior-baseline;
 t.diagnostic('Dense street extra read statements: '+extra);
 assert.ok(extra>=3&&extra<=7);
 assert.equal(dense.workdayWalks?.length,12,JSON.stringify(dense.workdayWalks));
 assert.equal(dense.modelPlans.length,0);
 assert.deepEqual(dense.workdayWalks.map(w=>[w.x,w.y]),east.slice(0,12));
 assert.equal(sql.prepare('SELECT total_changes() n').get().n,changed);
 // Even in-circle western heads without receipts cannot fill the quota
 // ahead of nearer eastern candidates by x-index order alone.
 sql.exec("UPDATE world63_formal_motion_heads SET y=y-1200 WHERE cid LIKE 'decoy-%'");
 assert.deepEqual((await get()).workdayWalks,dense.workdayWalks);
 let fences=0,elapsed=100;
 const delayed={prepare(s){
  const statement=original(s);
  if(!s.startsWith('SELECT u.id uid,p.room,'))return statement;
  return {bind(...args){return {async first(){
    if(++fences===3)clock+=elapsed;
    return statement.bind(...args).first();
  }}}};
 }};
 const aged=await get({...mode,XILE_DB:delayed});
 assert.equal(aged.workdayWalks[0].ttl,dense.workdayWalks[0].ttl-elapsed);
 fences=0;elapsed=2400;
 const expired=await get({...mode,XILE_DB:delayed});
 assert.equal(fences,3);
 assert.equal(expired.available,true);
 assert.equal(expired.workdayWalks,undefined);
});
import {workdaySnapshot,addWorkdayWalker} from '../../site/city2d-workday-street.js';
test('street packets cannot revive expired samples, collide with the pilot or cross version and viewport boundaries',()=>{
 const packet={modelPlans:[],viewport:{x:0,y:0},workdayStreetSource:'verified-materialized-street-v1',
  workdayWalk:{x:100,y:0,dir:1,ttl:500},
  workdayWalks:[{x:101,y:0,dir:1,ttl:1000},{x:200,y:0,dir:1,ttl:800},{x:320,y:0,dir:-1,ttl:1100},
   {x:350,y:0,dir:1,ttl:1200,cid:'hidden'},{x:1500,y:1,dir:1,ttl:1200}]};
 const walk=workdaySnapshot(packet,1000);
 const seen=(stamp,x=0,worldVersion=7)=>{
  const result=[];
  addWorkdayWalker(result,walk,stamp,{x,y:0,worldVersion},{worldVersion:7});
  return result.map(p=>p.x);
 };
 assert.deepEqual(seen(1100),[100,200,320]);
 assert.deepEqual(seen(1500),[200,320]);
 assert.deepEqual(seen(1800),[320]);
 assert.deepEqual(seen(2100),[]);
 assert.deepEqual(seen(1100,-1500),[]);
 assert.deepEqual(seen(1100,0,8),[]);
 assert.deepEqual(seen(1600,201),[320]);
 assert.equal(workdaySnapshot({...packet,workdayWalk:null,sceneLayer:'base'},1000),null);
});
