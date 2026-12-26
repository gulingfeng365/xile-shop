import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {join} from 'node:path';import {performance} from 'node:perf_hooks';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {wards} from '../../site/city2d-atlas.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {day} from '../../site/city2d-routine.js';
import {sampleFormalVisualPlan} from '../../site/city2d-formal-local-scene-render.js';
import {formalPopAdmissionProofDescriptor,materializeFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,activateGeneratedAdmission,readGeneratedAdmission} from './world63-pop-formal-generated-admission.mjs';
import {formalPopSceneAuthority as S,readLocalFormalPopScene,formalDistrictAtScene,formalSceneGeographyCoverage,mergeFormalPopScene,FORMAL_SCENE_LIMIT,FORMAL_SCENE_BUDGETS,chooseFormalLocalSceneBudget} from './world63-pop-formal-local-scene.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1700000000000,worldVersion=7;
const local=fileURLToPath(new URL('.',import.meta.url)),schemas=['world63-pop-formal-durable-candidate.sql','world63-pop-formal-generated-admission-candidate.sql'].flatMap(f=>readFileSync(join(local,f),'utf8').match(/CREATE TRIGGER [\s\S]*?\nEND;|CREATE (?:TABLE|INDEX|VIEW) [\s\S]*?;/g));
const fixtures=['CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))'];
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
test('12/24/48/96 actual dense regional map budget, stable original identities, bounded SQL and zero writes',async t=>{
 const native=new DatabaseSync(':memory:'),db=adapter(native);t.after(()=>native.close());await init(native,db);
 const time=midnight+9*3600000,areas=[wards.find(x=>x.city===0),wards.find(x=>x.city===1),wards.find(x=>x.city===26)];
 const writes=native.prepare('SELECT total_changes() n').get().n,summary=[];
 for(const area of areas){
  let previous=null;
  for(const budget of [12,24,48,96]){
   const w=map(),v=viewAt(w,area,time);v.budget=budget;
   const reads=db.reads,start=performance.now(),r=await readLocalFormalPopScene(db,v,S),cold=performance.now()-start;
   assert.ok(r.ok,JSON.stringify(r));assert.equal(r.identityBudget,budget);assert.ok(r.checkedIdentities<=budget);assert.ok(r.districtReads<=4);assert.ok(r.modelPlans.length<=budget);assert.equal(r.writes,0);
   const planIds=r.modelPlans.map(p=>p.registeredCid);assert.equal(new Set(planIds).size,planIds.length);
   if(previous)for(const id of previous)assert.ok(planIds.includes(id),'widening must preserve original selected model plan CID');
   previous=planIds;
   const warmReads=db.reads,beg=performance.now(),again=await readLocalFormalPopScene(db,v,S),warm=performance.now()-beg;
   assert.deepEqual(again.modelPlans.map(p=>p.registeredCid),planIds);
   const visibleKeys=new Set(v.visibleTiles.map(x=>x.key)),counts=[];
   for(let minute=0;minute<1440;minute+=5){
    const at=midnight+minute*60000,visible=new Set();
    for(const p of r.modelPlans){const e=sampleFormalVisualPlan(p,scope(at));if(e&&visibleKeys.has(w.at(e.x,e.y)?.key))visible.add(e.id)}
    counts.push(visible.size);
   }
   const days=counts.filter((_,i)=>i>=6*12&&i<22*12);
   summary.push({city:area.city,budget,checked:r.checkedIdentities,plans:r.modelPlans.length,coldMs:Math.round(cold),warmMs:Math.round(warm),reads:warmReads-reads,warmReads:db.reads-warmReads,currentVisible:r.entities.filter(e=>!e.formalPresence).length,dayActiveSamples:days.filter(n=>n>0).length,daySamples:days.length,dayMax:Math.max(...days),dayMean:Number((days.reduce((a,b)=>a+b,0)/days.length).toFixed(3))});
  }
 }
 const dense=map(),regionalPolicy=areas.map(a=>{const v=viewAt(dense,a,time);return chooseFormalLocalSceneBudget(dense,v.observer.position,v.visibleTiles)});
 assert.deepEqual(regionalPolicy,[48,24,12]);
 const activeSamples=[];
 for(const hm of [[7,30],[8,0],[9,15],[10,15],[12,0],[15,0],[17,30],[19,0]]){
  const at=midnight+hm[0]*3600000+hm[1]*60000;
  for(const budget of [12,48]){
   const v={...viewAt(dense,areas[0],at),budget};const started=performance.now(),reads=db.reads,r=await readLocalFormalPopScene(db,v,S);
   assert.ok(r.ok);assert.ok(r.checkedIdentities<=budget);const again=await readLocalFormalPopScene(db,v,S);assert.deepEqual(again.modelPlans.map(x=>x.registeredCid),r.modelPlans.map(x=>x.registeredCid));
   const visible=r.entities.filter(x=>!x.formalPresence);
   assert.equal(new Set(visible.map(x=>x.id)).size,visible.length);
   activeSamples.push({hour:hm.join(':'),budget,visible:visible.length,plans:r.modelPlans.length,checks:r.checkedIdentities,ms:Math.round(performance.now()-started),reads:db.reads-reads});
  }
 }
 assert.equal((await readLocalFormalPopScene(db,{...viewAt(map(),areas[0],time),budget:999},S)).ok,false);
 assert.equal(native.prepare('SELECT total_changes() n').get().n,writes);
 console.log(JSON.stringify({actualDenseMap:true,budgets:[12,24,48,96],samples:summary,regionalPolicy,activeSamples,checkedLimit:true,originalCohortPreserved:true,zeroWrites:true,actualDuty:0}));
});
