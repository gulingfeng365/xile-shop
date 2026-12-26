import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,posix} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
import {multiSceneVersion,roleWorkstation} from './world63-occupation-pilot-scene-v2.mjs';
import {logisticsScope as cfg,logisticsEmployer as employer,initLogisticsManifest,logisticsBootstrap} from './world63-pop-logistics-depot.mjs';
const locals=['local-10633-10690-0','local-10631-10691-0','local-10635-10690-0'];
import {bootstrapSectorScene,approvedSectorSceneBootstrap} from './world63-pop-media-bootstrap.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {initializeD1OccupationPilot,createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope as scope,occupationCurrency as currency} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {address,cabinetVisit} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),entry='development/society/world63-occupation-pilot-scene.mjs';
const {Miniflare}=process.env.MINIFLARE_PACKAGE?await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href):await import('miniflare');
function graph(){
 const modules={},seen=new Set();
 function walk(key){if(seen.has(key))return;seen.add(key);
  const source=readFileSync(resolve(root,key.split(/[?#]/,1)[0]),'utf8');modules[key]={type:'esm',contents:source};
  for(const m of source.matchAll(/(?:\bimport\s+(?:[^'";]*?\bfrom\s*)?|\bexport\s+[^'";]*?\bfrom\s*)['"]([^'"]+)['"]/g)){
   if(!m[1].startsWith('.'))throw Error('unexpected non-Worker import '+m[1]+' in '+key);
   walk(posix.normalize(posix.join(posix.dirname(key),m[1])));
  }
 }walk(entry);walk('development/society/world63-pop-logistics-owner.mjs');return modules;
}
const city=1,sector=8,room='district-1-8:1',shift=Date.UTC(2026,11,26,0),districtId='YD-XL-02-D01';
const schemas=['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-pilot-scene-v2.sql','world63-pop-logistics-depot.sql'];
const tag={scope,formal:false};
const main=`globalThis.process={env:{CITY_NATIONAL:'1'}};
export default {async fetch(request,env){
 const u=new URL(request.url);if(!['/fixture/scene','/fixture/freight'].includes(u.pathname))return new Response(null,{status:404});
 const choices=${JSON.stringify(locals)},role=Number(request.headers.get('x-test-role'));
 if(!Number.isInteger(role)||!choices[role])return new Response(null,{status:404});
 const m=await import('./development/society/world63-pop-logistics-owner.mjs'),owner=m.createLogisticsServiceOwner(env.MEDIA);
 const input=request.method==='GET'?null:await request.json(),op=input?.action;
 if(u.pathname==='/fixture/freight'){
   const l=await import('./development/society/world63-pop-logistics-owner.mjs'),svc=l.createLogisticsServiceOwner(env.MEDIA),r=['warehouse','courier','dispatcher'][role];
   const out=input?await svc.action(input,r):await svc.get(r);
   return Response.json(out,{status:out.ok?200:409});
 }
 const method={start:'start-commute',step:'advance-commute',check:'check-in',task:'service-task'}[op];
 const r=['warehouse','courier','dispatcher'][role];
 const out=request.method==='GET'?await owner.get(r):method?await owner.action({action:method,requestId:input.requestId,...(op==='task'?{task:input.task}:{})},r):{ok:false};
 return Response.json(out,{status:out.ok?200:409})
}}`;
function split(text){const p=spawnSync('python3',['-c',`import sys,sqlite3,json\ns=sys.stdin.read();start=0;r=[]\nfor i,c in enumerate(s):\n if c==';' and sqlite3.complete_statement(s[start:i+1]):r.append(s[start:i+1].strip());start=i+1\nprint(json.dumps(r))`],{input:text,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout)}
async function seed(db){
 const go=(s,...v)=>db.prepare(s).bind(...v).run();
 await go('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT,mode TEXT)');
 await go('INSERT INTO pop_pilot_meta VALUES(?,?,?)',cfg.pilotId,cfg.epoch,cfg.mode);
 for(const name of schemas)await db.batch(split(readFileSync(new URL(name,import.meta.url),'utf8')).map(s=>db.prepare(s)));
 const b=await bootstrapSectorScene(db,8,approvedSectorSceneBootstrap);assert.ok(b.ok,JSON.stringify(b));assert.equal(b.actors,3);assert.equal(b.attendanceRecords,0);

}
test('true complete freight: three verified home-to-work commutes, actual counter movement, receive/sort/handoff/sign and isolated revenue',async t=>{
 const modules=graph();modules['fixture.mjs']={type:'esm',contents:main};
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:['fixture.mjs',...Object.keys(modules).filter(k=>k!=='fixture.mjs')].map(path=>({path,type:'ESModule',contents:modules[path].contents})),d1Databases:{MEDIA:'local-freight-real-scene-test'}});
 t.after(()=>mf.dispose());const db=await mf.getD1Database('MEDIA');await seed(db);assert.ok((await initLogisticsManifest(db,logisticsBootstrap)).ok);
 const call=async(role,action,req,want=200,task=null)=>{const body=action?{action,requestId:req,...(action==='task'?{task}:{})}:null;const p=await mf.dispatchFetch('http://fixture.invalid/fixture/scene',{method:body?'POST':'GET',headers:{'x-test-role':String(role),'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const r=await p.json();assert.equal(p.status,want,JSON.stringify(r));return r};
 const map=pilotSceneMap(),dest={city,sector,plotId:'district-1-8',floor:1},done=[];
 for(let i=0;i<3;i++){
  let v=(await call(i,'start','start-'+i)).scene;
  assert.equal(v.phase,'home-interior');assert.equal((await call(i,'start','start-'+i)).replayed,true);
  await call(i,'check','bad-'+i,409);await call(i,'task','bad-task-'+i,409,i===2?'receive':'issue');
  for(let j=0;j<90&&v.phase!=='arrived';j++){
   const r=await call(i,'step','walk-'+i+'-'+j);assert.ok(r.scene.walkedMetres-v.walkedMetres<=32*8/24+1e-5);
   v=r.scene;if(j===1){assert.equal((await call(i,'step','walk-'+i+'-'+j)).replayed,true);assert.equal((await call(i)).scene.seq,v.seq)}
  }
  assert.equal(v.phase,'arrived',JSON.stringify(v));assert.equal(v.crossedDoors,2);assert.ok(v.walkedMetres>20);
  const point=roleWorkstation(map,dest,'base:'+([4,2,3][i])).position;assert.deepEqual([v.x,v.y],point);
  assert.ok(done.every(p=>Math.hypot(v.x-p[0],v.y-p[1])>16.5));done.push(point);
  assert.equal((await call(i,'check','check-'+i)).scene.confirmedOnDuty,true);
  assert.equal((await call(i,'check','check-'+i)).replayed,true);
  console.log('role',i,'route metres',v.routeMetres,'steps',v.seq,'workstation',point);
 }
 // Start per-role service walks after existing real checkins. No new attendance
 // or new arrival is fabricated: same scene writer emits each bounded frame.
 async function visit(i,goal,task){
  let v=(await call(i,'task','service-'+i+'-'+task,200,task)).scene;
  assert.equal((await call(i,'task','service-'+i+'-'+task,200,task)).replayed,true);
  for(let n=0;n<30&&v.phase!=='arrived';n++)v=(await call(i,'step','service-step-'+i+'-'+task+'-'+n)).scene;
  assert.equal(v.phase,'arrived');assert.deepEqual([v.x,v.y],goal);assert.equal(v.crossedDoors,2);assert.equal((await call(i)).scene.confirmedOnDuty,true)
 }
 await call(0,'task','wrong-role',409,'receive');
 async function freight(role,action,want=200){
 const body=action?{action,bill:'LOG-TEST-001',units:4}:null;
 const r=await mf.dispatchFetch('http://fixture.invalid/fixture/freight',{method:body?'POST':'GET',headers:{'x-test-role':String(role),'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 const j=await r.json();assert.equal(r.status,want,JSON.stringify(j));return j
 }
 await freight(0,'receive',409);
 await visit(0,[400,250],'issue');
 assert.equal((await freight(0,'receive')).stage,'received');assert.equal((await freight(0,'sort')).stage,'sorted');
 await freight(0,'handoff',409);await visit(1,[440,250],'issue');
 assert.equal((await freight(0,'handoff')).stage,'in-custody');
 await visit(2,[540,250],'receive');await freight(2,'sign',409);
 await visit(1,[500,250],'receive');await freight(1,'sign',409);
 const signed=await freight(2,'sign');assert.equal(signed.stage,'signed');assert.equal(signed.cargo.recipient,4);assert.equal(signed.syntheticMoney.net,8);
 await freight(2,'sign',409);
 assert.equal((await db.prepare('SELECT count(*) AS n FROM pop_logistics_stamp').first()).n,4);
 assert.equal((await db.prepare('SELECT count(*) AS n FROM pop_pilot_scene_state').first()).n,3);
 assert.equal((await db.prepare("SELECT count(*) AS n FROM pop_pilot_duty_receipt WHERE kind='checkin'").first()).n,3);
 assert.equal((await db.prepare("SELECT count(*) AS n FROM pop_pilot_duty_receipt WHERE kind='service'").first()).n,0);
});
