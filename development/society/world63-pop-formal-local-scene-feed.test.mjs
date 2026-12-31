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
 const fixtureReal=Date.now();t.mock.method(Date,'now',()=>fixtureReal); // synthetic functional fixture; explicit stale seen=0 remains tested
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
 const res=await get(),v=await res.json();assert.equal(res.status,200);assert.equal(v.available,true);assert.equal(v.formalPresence,false);assert.equal(v.viewerCid,cid);assert.equal(v.viewerGeneration,1);assert.ok(v.checkedIdentities<=12);assert.ok(v.modelPlans.length<=12);assert.equal(v.writes,0);
 assert.deepEqual(v.modelPlans.map(p=>p.registeredCid),best.v.modelPlans.map(p=>p.registeredCid));
 // Display-only date/clock changes at identical raw and persisted head must
 // not rotate admitted scene identities, routes, timing or household plans.
 for(const label of ['1999-01-01T08:00:00.000+08:00','2009-01-01T08:00:00.000+08:00','1989-01-01T23:00:00.000+08:00']){
  const calendar={revision:'fixture-calendar-rebase',displayInstantMs:Date.parse(label),localIso:label};
  const changed=await (await get('feed=formal-local-scene',{...a,clock:{...a.clock,calendar}})).json();
  assert.equal(changed.available,true);assert.equal(changed.scope.worldMs,v.scope.worldMs);assert.equal(changed.scope.scheduleOffsetMs,v.scope.scheduleOffsetMs);assert.deepEqual(changed.modelPlans,v.modelPlans);
 }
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
 const signedRes=await signed(),signedView=await signedRes.json();assert.equal(signedRes.status,200);assert.equal(signedView.available,true,JSON.stringify(signedView));assert.equal(signedView.viewerCid,cid);assert.ok(signedView.modelPlans.length>0&&signedView.modelPlans.every(p=>!Object.hasOwn(p,'modelHouseholdReference')));assert.equal((await signed('invalid-synthetic-session')).status,401);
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
