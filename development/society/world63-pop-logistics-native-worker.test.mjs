import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,posix} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createLogisticsServiceOwner} from './world63-pop-logistics-owner.mjs';
import {logisticsScope as cfg,logisticsEmployer as employer,initLogisticsManifest,logisticsBootstrap} from './world63-pop-logistics-depot.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {initializeD1OccupationPilot,createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope as scope,occupationCurrency as currency} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {address,cabinetVisit} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),entry='development/society/world63-pop-logistics-owner.mjs';
const {Miniflare}=process.env.MINIFLARE_PACKAGE?await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href):await import('miniflare');
function graph(){
 const modules={},seen=new Set();
 function walk(key){if(seen.has(key))return;seen.add(key);
  const source=readFileSync(resolve(root,key.split(/[?#]/,1)[0]),'utf8');modules[key]={type:'esm',contents:source};
  for(const m of source.matchAll(/(?:\bimport\s+(?:[^'";]*?\bfrom\s*)?|\bexport\s+[^'";]*?\bfrom\s*)['"]([^'"]+)['"]/g)){
   if(!m[1].startsWith('.'))throw Error('unexpected non-Worker import '+m[1]+' in '+key);
   walk(posix.normalize(posix.join(posix.dirname(key),m[1])));
  }
 }walk(entry);return modules;
}
const city=1,sector=8,room='district-1-8:1',shift=Date.UTC(2026,11,26,0),districtId='YD-XL-02-D01';
const schemas=['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-pop-logistics-depot.sql'];
const tag={scope,formal:false};
const main=`globalThis.process={env:{CITY_NATIONAL:'1'}};
export default {async fetch(request,env){
 const u=new URL(request.url);if(u.pathname!=='/fixture/media')return new Response(null,{status:404});
 const role=request.headers.get('x-test-role');if(!['warehouse','courier','dispatcher'].includes(role))return new Response(null,{status:404});
 const m=await import('./${entry}'),owner=m.createLogisticsServiceOwner(env.MEDIA);
 const out=request.method==='GET'?await owner.get(role):await owner.action(await request.json(),role);
 return Response.json(out,{status:out.ok?200:409})
}}`;
function split(text){const p=spawnSync('python3',['-c',`import sys,sqlite3,json\ns=sys.stdin.read();start=0;r=[]\nfor i,c in enumerate(s):\n if c==';' and sqlite3.complete_statement(s[start:i+1]):r.append(s[start:i+1].strip());start=i+1\nprint(json.dumps(r))`],{input:text,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout)}
async function seed(db){
 const go=(s,...v)=>db.prepare(s).bind(...v).run();
 await go('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT,mode TEXT)');
 await go('INSERT INTO pop_pilot_meta VALUES(?,?,?)',cfg.pilotId,cfg.epoch,cfg.mode);
 for(const name of schemas)await db.batch(split(readFileSync(new URL(name,import.meta.url),'utf8')).map(s=>db.prepare(s)));
 await go('INSERT INTO pop_pilot_duty_head VALUES(?,?,?,?,?,?)',cfg.epoch,'private-pop-duty-d1-v1',1,1,shift,0);
 const plan=occupationCapacityPlan(),base=populationGroup(plan,city,districtId);
 const group=populationGroup(plan,city,districtId,{minor:0,retired:0,unemployed:3,otherInactive:0,unclassified:base.counts.unclassified-3});group.pinned={...group.counts,unemployed:0};
 const ids=[];
 for(const [i,localId] of ['local-10633-10690-0','local-10631-10691-0','local-10635-10690-0'].entries()){
  const home=readLocalResidentEvidence({city,localId});assert.ok(home.ok);
  const proof={source:'synthetic-independent-civil-register',localId,proofId:'native-fixture-'+i,proofRevision:1,actorIndex:4380+i,generation:1,city,districtId,homePlotId:home.home.plotId,originDistrictId:null,age:31,education:12,experience:3,minWage:12,certificates:[],preferences:Array.from({length:12},(_,i)=>i===sector?1000:0),employmentStatus:'unemployed'};
  assert.ok((await registerApprovedPilotLocalProof(db,cfg,proof,approvedPilotIdentityBootstrap)).ok);
  const a=await activatePilotLocalIdentity(db,{...cfg,localId,proofId:proof.proofId,proofRevision:1,expectedRevision:0,requestId:'native-admit-'+i});assert.ok(a.ok,JSON.stringify(a));
  const id=await readPilotLocalIdentity(db,{...cfg,localId});assert.ok(id.ok);
  ids.push(id);
 }
 const principal='pilot-fixture-media',auth=new Map(),opts={requestedScope:scope,pilotId:cfg.pilotId,epoch:cfg.epoch,plan,serverPrincipal:principal,readAuthority:key=>auth.get(key)};
 const init=await initializeD1OccupationPilot(db,{...opts,seed:{...tag,epoch:cfg.epoch,groups:[group],members:ids.map((p,i)=>({...tag,localId:p.localId,cid:p.cid,generation:p.generation,identityRevision:p.revision,wallet:'pilot-wallet:'+i})),wallets:ids.map((_,i)=>({...tag,id:'pilot-wallet:'+i,balance:0})),employers:[{...tag,id:employer,city,districtId,sector,revision:1,capacity:3,open:true,hiring:true,existing:true,institution:'enterprise',funding:{kind:'operating',sourceRef:'synthetic-media-grant',amount:100,isolated:true},roles:[4,2,3].map(i=>({key:'base:'+i,capacity:1,verifiedIncumbents:0,wagePerShift:14,currency})),worksite:{city,sector,plotId:'district-1-8',floor:1},desk:{source:'mapped-default-service-point',room,position:[420,250]},shifts:[{startMinute:480,durationMinutes:240}],shiftMs:14400000}]}});
 assert.ok(init.ok,JSON.stringify(init));
 const econ=createD1OccupationEconomy(db,opts),map=pilotSceneMap(),positions=[];
 let worldMs=shift,motionMs=0;
 // In this fixture, materialize walked synthetic arrivals at separate actual
 // desks, then seed the existing scene/check-in rows to exercise the owner.
 // This does not test full home commute or the current two-person scene writer.
 for(const [i,id] of ids.entries()){
  const intent={principal,city,districtId,expectedGroupRevision:i,from:'unemployed',to:'employed:8',count:1,source:null,target:{employerId:employer,roleKey:'base:'+([4,2,3][i]),expectedRevision:i+1},named:{localId:id.localId,cid:id.cid,generation:id.generation,expectedIdentityRevision:id.revision,assignmentId:'native-job-'+i}};
  const authorityId='permit:'+i,requestId='request:'+i;auth.set(authorityId,{id:authorityId,scope,epoch:cfg.epoch,kind:'transition',approved:true,intent,eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
  const placed=await econ.applyTransition({...intent,authorityId,requestId});assert.ok(placed.ok,JSON.stringify(placed));
  const a=await econ.readAssignmentForSubject({localId:id.localId,cid:id.cid,generation:id.generation,identityRevision:id.revision});assert.ok(a);
  const ad=address(city,sector),door=map.at(ad.i*width,originY(ad.j)).stops[ad.id].slice(0,2),segments=[pilotScenePath(map,'street',city,door,door),pilotScenePath(map,room,city,[420,490],[i===0?400:i===1?440:540,250])];assert(segments.every(Boolean));
  let v={localId:id.id,actorIndex:id.actorIndex,cid:id.cid,generation:id.generation,identityRevision:id.revision,assignmentId:a.assignmentId,assignmentRevision:a.assignmentRevision,employerId:employer,employerRevision:a.employerContractRevision,roleKey:a.roleKey,city,phase:'street',room:'street',position:door,segments,segment:0,cursor:0,crossedDoors:0,visitedRooms:['street'],seq:0,walked:0,waitMs:0};
  for(let j=0;j<30&&v.phase!=='arrived';j++){v=pilotSceneAdvance(map,v,positions,{worldMs,motionMs});worldMs+=stepMs;motionMs+=stepMs}
  assert.equal(v.phase,'arrived');assert(v.walked>200);positions.push(v);
  await go('INSERT INTO pop_pilot_scene_state VALUES(?,?,?,?,?,?,?,?)',cfg.pilotId,cfg.epoch,id.localId,id.actorIndex,id.cid,id.generation,v.seq,JSON.stringify(v));
  await go('INSERT INTO pop_pilot_duty_binding VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',cfg.epoch,id.actorIndex,id.localId,id.cid,id.generation,id.revision,a.assignmentId,a.assignmentRevision,employer,a.employerContractRevision,a.roleKey,0,'authorized-local-placement');
  await go('INSERT INTO pop_pilot_duty_receipt VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',cfg.epoch,'check-'+i,id.actorIndex,id.cid,id.generation,a.assignmentId,a.assignmentRevision,employer,a.employerContractRevision,a.roleKey,shift,'checkin','desk','proof-'+i,worldMs);
 }
 await go('UPDATE pop_pilot_duty_head SET world_ms=?,motion_ms=?,world_version=world_version+1,scene_rev=scene_rev+1',worldMs,motionMs);
 return async()=>{
  let v=positions[1],target=[500,250],p=pilotScenePath(map,room,city,v.position,target);
  assert(p);
  v={...v,phase:'work-interior',segments:[p],segment:0,cursor:0};
  for(let i=0;i<20&&v.phase!=='arrived';i++){v=pilotSceneAdvance(map,v,[positions[0],positions[2]],{worldMs,motionMs});worldMs+=stepMs;motionMs+=stepMs}
  assert.equal(v.phase,'arrived');
  // isolated scene fixture only; actual runtime owner is not modified.
  await go('UPDATE pop_pilot_scene_state SET seq=?,body=? WHERE actor_index=?',v.seq,JSON.stringify(v),v.actorIndex);
  await go('UPDATE pop_pilot_duty_head SET world_ms=?,motion_ms=?,world_version=world_version+1,scene_rev=scene_rev+1',worldMs,motionMs);
 };
}
test('three actual bound D1 duty identities: native Workerd custody and fee settlement, no duplicate',async t=>{
 const modules=graph();modules['fixture.mjs']={type:'esm',contents:main};
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:['fixture.mjs',...Object.keys(modules).filter(k=>k!=='fixture.mjs')].map(path=>({path,type:'ESModule',contents:modules[path].contents})),d1Databases:{MEDIA:'local-logistics-only-test'}});
 t.after(()=>mf.dispose());const db=await mf.getD1Database('MEDIA'),moveCourier=await seed(db);
 assert.ok((await initLogisticsManifest(db,logisticsBootstrap)).ok);
 const call=async(role,action,want=200)=>{const body=action?{action,bill:'LOG-TEST-001',units:4}:null;const p=await mf.dispatchFetch('http://fixture.invalid/fixture/media',{method:body?'POST':'GET',headers:{'x-test-role':role,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const r=await p.json();assert.equal(p.status,want,JSON.stringify(r));return r};
 assert.equal((await call('warehouse')).cargo.inbound,4);
 assert.equal((await call('warehouse','receive')).stage,'received');
 assert.equal((await call('warehouse','sort')).stage,'sorted');
 assert.equal((await call('warehouse','handoff')).stage,'in-custody');
 await call('dispatcher','sign',409);await moveCourier();await call('courier','sign',409);
 const receipt=await call('dispatcher','sign');assert.equal(receipt.cargo.recipient,4);assert.equal(receipt.syntheticMoney.net,8);
 await call('dispatcher','sign',409);const snap=await call('warehouse');assert.equal(snap.stamps,4);
 assert.equal((await db.prepare('SELECT count(*) n FROM pop_logistics_stamp').first()).n,4);
});
