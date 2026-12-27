import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,posix} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createMediaServiceOwner} from './world63-pop-media-owner.mjs';
import {MEDIA_SCOPE as cfg,mediaEmployer as employer} from './world63-pop-media-desk.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {initializeD1OccupationPilot,createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope as scope,occupationCurrency as currency} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {address,cabinetVisit} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),entry='development/society/world63-pop-media-owner.mjs';
const {Miniflare}=process.env.MINIFLARE_PACKAGE?await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href):await import('miniflare');
function graph(){
 const modules={},seen=new Set();
 function walk(key){if(seen.has(key))return;seen.add(key);
  const source=readFileSync(resolve(root,key.split(/[?#]/,1)[0]),'utf8');modules[key]={type:'esm',contents:source};
  for(const m of source.matchAll(/(?:\bimport\s+(?:[^'";]*?\bfrom\s*)?|\bexport\s+[^'";]*?\bfrom\s*)['"]([^'"]+)['"]/g)){
   if(!m[1].startsWith('.'))throw Error('unexpected non-Worker import '+m[1]+' in '+key);
   walk(posix.normalize(posix.join(posix.dirname(key),m[1])));
  }
 }walk(entry);walk('development/society/world63-pop-media-gateway.mjs');return modules;
}
const city=1,sector=11,room='district-1-11:1',shift=Date.UTC(2026,11,26,0),districtId='YD-XL-02-D01';
const schemas=['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-pop-media-desk.sql'];
const tag={scope,formal:false};
// Explicitly exercise the checked-in gateway with synthetic auth for this test.
const main=`globalThis.process={env:{CITY_NATIONAL:'1'}};
export default {async fetch(request,env){
 const [m,g]=await Promise.all([import('./${entry}'),import('./development/society/world63-pop-media-gateway.mjs')]);
 const role=request.headers.get('x-test-role');const authorize=()=>['reporter','editor','reader'].includes(role)?role:null;
 const owner=async db=>{const r=await m.createBoundServiceReaders(db,${JSON.stringify(cfg)},${JSON.stringify(employer)},[0,1]);if(!r)throw Error('fixture unbound');return {...r,roleIndices:[r.roleIndices[0],r.roleIndices[1]]}};
 return g.mediaGateway({authorize,owner})(request,env)
}}`;
function split(text){const p=spawnSync('python3',['-c',`import sys,sqlite3,json\ns=sys.stdin.read();start=0;r=[]\nfor i,c in enumerate(s):\n if c==';' and sqlite3.complete_statement(s[start:i+1]):r.append(s[start:i+1].strip());start=i+1\nprint(json.dumps(r))`],{input:text,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout)}
async function seed(db){
 const go=(s,...v)=>db.prepare(s).bind(...v).run();
 await go('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT,mode TEXT)');
 await go('INSERT INTO pop_pilot_meta VALUES(?,?,?)',cfg.pilotId,cfg.epoch,cfg.mode);
 for(const name of schemas)await db.batch(split(readFileSync(new URL(name,import.meta.url),'utf8')).map(s=>db.prepare(s)));
 await go('INSERT INTO pop_pilot_duty_head VALUES(?,?,?,?,?,?)',cfg.epoch,'private-pop-duty-d1-v1',1,1,shift,0);
 const plan=occupationCapacityPlan(),base=populationGroup(plan,city,districtId);
 const group=populationGroup(plan,city,districtId,{minor:0,retired:0,unemployed:2,otherInactive:0,unclassified:base.counts.unclassified-2});group.pinned={...group.counts,unemployed:0};
 const ids=[];
 for(const [i,localId] of ['local-10633-10690-0','local-10631-10691-0'].entries()){
  const home=readLocalResidentEvidence({city,localId});assert.ok(home.ok);
  const proof={source:'synthetic-independent-civil-register',localId,proofId:'native-fixture-'+i,proofRevision:1,actorIndex:4380+i,generation:1,city,districtId,homePlotId:home.home.plotId,originDistrictId:null,age:31,education:12,experience:3,minWage:12,certificates:[],preferences:Array.from({length:12},(_,i)=>i===sector?1000:0),employmentStatus:'unemployed'};
  assert.ok((await registerApprovedPilotLocalProof(db,cfg,proof,approvedPilotIdentityBootstrap)).ok);
  const a=await activatePilotLocalIdentity(db,{...cfg,localId,proofId:proof.proofId,proofRevision:1,expectedRevision:0,requestId:'native-admit-'+i});assert.ok(a.ok,JSON.stringify(a));
  const id=await readPilotLocalIdentity(db,{...cfg,localId});assert.ok(id.ok);
  ids.push(id);
 }
 const principal='pilot-fixture-media',auth=new Map(),opts={requestedScope:scope,pilotId:cfg.pilotId,epoch:cfg.epoch,plan,serverPrincipal:principal,readAuthority:key=>auth.get(key)};
 const init=await initializeD1OccupationPilot(db,{...opts,seed:{...tag,epoch:cfg.epoch,groups:[group],members:ids.map((p,i)=>({...tag,localId:p.localId,cid:p.cid,generation:p.generation,identityRevision:p.revision,wallet:'pilot-wallet:'+i})),wallets:ids.map((_,i)=>({...tag,id:'pilot-wallet:'+i,balance:0})),employers:[{...tag,id:employer,city,districtId,sector,revision:1,capacity:2,open:true,hiring:true,existing:true,institution:'enterprise',funding:{kind:'operating',sourceRef:'synthetic-media-grant',amount:100,isolated:true},roles:[0,1].map(i=>({key:'base:'+i,capacity:1,verifiedIncumbents:0,wagePerShift:14,currency})),worksite:{city,sector,plotId:'district-1-11',floor:1},desk:{source:'mapped-default-service-point',room,position:[420,250]},shifts:[{startMinute:480,durationMinutes:240}],shiftMs:14400000}]}});
 assert.ok(init.ok,JSON.stringify(init));
 const econ=createD1OccupationEconomy(db,opts),map=pilotSceneMap(),positions=[];
 let worldMs=shift,motionMs=0;
 // In this fixture, materialize walked synthetic arrivals at separate actual
 // desks, then seed the existing scene/check-in rows to exercise the owner.
 // This does not test full home commute or the current two-person scene writer.
 for(const [i,id] of ids.entries()){
  const intent={principal,city,districtId,expectedGroupRevision:i,from:'unemployed',to:'employed:11',count:1,source:null,target:{employerId:employer,roleKey:'base:'+i,expectedRevision:i+1},named:{localId:id.localId,cid:id.cid,generation:id.generation,expectedIdentityRevision:id.revision,assignmentId:'native-job-'+i}};
  const authorityId='permit:'+i,requestId='request:'+i;auth.set(authorityId,{id:authorityId,scope,epoch:cfg.epoch,kind:'transition',approved:true,intent,eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
  const placed=await econ.applyTransition({...intent,authorityId,requestId});assert.ok(placed.ok,JSON.stringify(placed));
  const a=await econ.readAssignmentForSubject({localId:id.localId,cid:id.cid,generation:id.generation,identityRevision:id.revision});assert.ok(a);
  const ad=address(city,sector),door=map.at(ad.i*width,originY(ad.j)).stops[ad.id].slice(0,2),segments=[pilotScenePath(map,'street',city,door,door),pilotScenePath(map,room,city,[420,490],[i?440:400,250])];assert(segments.every(Boolean));
  let v={localId:id.id,actorIndex:id.actorIndex,cid:id.cid,generation:id.generation,identityRevision:id.revision,assignmentId:a.assignmentId,assignmentRevision:a.assignmentRevision,employerId:employer,employerRevision:a.employerContractRevision,roleKey:a.roleKey,city,phase:'street',room:'street',position:door,segments,segment:0,cursor:0,crossedDoors:0,visitedRooms:['street'],seq:0,walked:0,waitMs:0};
  for(let j=0;j<30&&v.phase!=='arrived';j++){v=pilotSceneAdvance(map,v,positions,{worldMs,motionMs});worldMs+=stepMs;motionMs+=stepMs}
  assert.equal(v.phase,'arrived');assert(v.walked>200);positions.push(v);
  await go('INSERT INTO pop_pilot_scene_state VALUES(?,?,?,?,?,?,?,?)',cfg.pilotId,cfg.epoch,id.localId,id.actorIndex,id.cid,id.generation,v.seq,JSON.stringify(v));
  await go('INSERT INTO pop_pilot_duty_binding VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',cfg.epoch,id.actorIndex,id.localId,id.cid,id.generation,id.revision,a.assignmentId,a.assignmentRevision,employer,a.employerContractRevision,a.roleKey,0,'authorized-local-placement');
  await go('INSERT INTO pop_pilot_duty_receipt VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',cfg.epoch,'check-'+i,id.actorIndex,id.cid,id.generation,a.assignmentId,a.assignmentRevision,employer,a.employerContractRevision,a.roleKey,shift,'checkin','desk','proof-'+i,worldMs);
 }
 await go('UPDATE pop_pilot_duty_head SET world_ms=?,motion_ms=?,world_version=world_version+1,scene_rev=scene_rev+1',worldMs,motionMs);
}
test('real Workerd HTTP and native D1 with actual identity and economy readers; review survives new owner, formal data unchanged',async t=>{
 const modules=graph();modules['fixture.mjs']={type:'esm',contents:main};
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:['fixture.mjs',...Object.keys(modules).filter(k=>k!=='fixture.mjs')].map(path=>({path,type:'ESModule',contents:modules[path].contents})),d1Databases:{POP_MEDIA_PILOT_DB:'local-media-only-test',XILE_DB:'formal-canary-do-not-write'},bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_POP_MEDIA_ACTIVE:cfg.mode,WORLD63_POP_MEDIA_REPORTER_UID:'reporter',WORLD63_POP_MEDIA_EDITOR_UID:'editor',WORLD63_POP_MEDIA_READER_UID:'reader'}});
 t.after(()=>mf.dispose());const db=await mf.getD1Database('POP_MEDIA_PILOT_DB');await seed(db); const formal=await mf.getD1Database('XILE_DB');await formal.prepare('CREATE TABLE users(uid TEXT PRIMARY KEY)').run();await formal.prepare('INSERT INTO users VALUES(?)').bind('fixture-canary').run();
 const call=async(role,body,want=200)=>{const p=await mf.dispatchFetch('http://fixture.invalid/api/world/world63/pop-media-pilot',{method:body?'POST':'GET',headers:{'x-test-role':role,'content-type':'application/json',origin:'http://fixture.invalid'},...(body?{body:JSON.stringify(body)}:{})});const r=await p.json();assert.equal(p.status,want,JSON.stringify(r));return r};
 const read0=await createMediaServiceOwner(db).get('reader');assert.ok(read0.ok,JSON.stringify(read0));assert.equal(read0.published,null);
 const src=cabinetVisit({firm:23,ticket:Math.floor(shift/86400000)%10000+1},Math.floor(shift/14400000));const category=src.options[src.index];
 await call('reporter',{action:'file',category},409);await call('reporter',{action:'listen'});await call('reader',{action:'file',category},403);
 const filed=await call('reporter',{action:'file',category});assert.equal(filed.status,'filed');
 assert.equal((await call('reader')).published,null);const pub=await call('editor',{action:'review'});assert.equal(pub.status,'published');
 assert.equal((await call('reader')).published.status,'published');await call('editor',{action:'review'},409);
 assert.equal((await db.prepare('SELECT count(*) n FROM pop_media_tape').first()).n,1);assert.equal((await db.prepare('SELECT count(*) n FROM pop_media_sheet').first()).n,1);assert.deepEqual((await formal.prepare('SELECT * FROM users').all()).results,[{uid:'fixture-canary'}]);assert.equal((await formal.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name LIKE 'pop_media_%'").first()).n,0);
});
