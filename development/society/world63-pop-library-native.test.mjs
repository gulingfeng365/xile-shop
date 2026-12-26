import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,posix} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
import {multiSceneVersion,roleWorkstation} from './world63-occupation-pilot-scene-v2.mjs';
import {libraryScope as cfg,libraryEmployer as employer} from './world63-pop-library-ledger.mjs';
import {createLibraryOwner} from './world63-pop-library-owner.mjs';
const locals=['local-10633-10690-0','local-10631-10691-0','local-10635-10690-0'];
import {bootstrapLibraryScene,approvedLibrarySceneBootstrap} from './world63-pop-library-bootstrap.mjs';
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
 }walk(entry);walk('development/society/world63-pop-library-owner.mjs');walk('development/society/world63-pop-library-gateway.mjs');return modules;
}
const city=1,sector=5,room='district-1-5:1',shift=Date.UTC(2026,11,26,0),districtId='YD-XL-02-D01';
const schemas=['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-pilot-scene-v2.sql','world63-pop-library-ledger.sql'];
const tag={scope,formal:false};
const main=`globalThis.process={env:{CITY_NATIONAL:'1'}};
export default {async fetch(request,env){
 const g=await import('./development/society/world63-pop-library-gateway.mjs');
 const token=request.headers.get('x-fixture-role');
 const uid=token==='teacher'?'teacher':token==='staff'?'staff':null;
 return g.libraryGateway({authorize:()=>uid})(request,env);
}}`;
function split(text){const p=spawnSync('python3',['-c',`import sys,sqlite3,json\ns=sys.stdin.read();start=0;r=[]\nfor i,c in enumerate(s):\n if c==';' and sqlite3.complete_statement(s[start:i+1]):r.append(s[start:i+1].strip());start=i+1\nprint(json.dumps(r))`],{input:text,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout)}
async function seed(db){
 const go=(s,...v)=>db.prepare(s).bind(...v).run();
 await go('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT,mode TEXT)');
 await go('INSERT INTO pop_pilot_meta VALUES(?,?,?)',cfg.pilotId,cfg.epoch,cfg.mode);
 for(const name of schemas)await db.batch(split(readFileSync(new URL(name,import.meta.url),'utf8')).map(s=>db.prepare(s)));
 const b=await bootstrapLibraryScene(db,5,approvedLibrarySceneBootstrap);assert.ok(b.ok,JSON.stringify(b));assert.equal(b.actors,2);assert.equal(b.attendanceRecords,0);

}
async function fixture(t){
 const modules=graph();modules['fixture.mjs']={type:'esm',contents:main};
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:['fixture.mjs',...Object.keys(modules).filter(k=>k!=='fixture.mjs')].map(path=>({path,type:'ESModule',contents:modules[path].contents})),d1Databases:{POP_LIBRARY_DB:'private-library',XILE_DB:'formal-canary'},bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_POP_LIBRARY_ACTIVE:cfg.mode,WORLD63_POP_LIBRARY_TEACHER_UID:'teacher',WORLD63_POP_LIBRARY_STAFF_UID:'staff'}});
 t.after(()=>mf.dispose());const db=await mf.getD1Database('POP_LIBRARY_DB');assert.equal((await bootstrapLibraryScene(db,5,null)).ok,false);await seed(db);
 const canary=await mf.getD1Database('XILE_DB');await canary.prepare('CREATE TABLE users(uid TEXT)').run();await canary.prepare('INSERT INTO users VALUES(?)').bind('synthetic-canary').run();
 return {mf,db,canary};
}
const route='/api/world/world63/pop-library-pilot';
test('native Workerd library office: real home journeys, loan/return and optional note; catalog copy and material budget conserved',async t=>{
 const {mf,db,canary}=await fixture(t),origin='http://meal.invalid';
 async function call(role,body,want=200){const r=await mf.dispatchFetch(origin+route,{method:body?'POST':'GET',headers:{'x-fixture-role':role,'content-type':'application/json','X-Xile-Map-Mode':'national-63',origin},...(body?{body:JSON.stringify(body)}:{})});const j=await r.json();assert.equal(r.status,want,JSON.stringify(j));return j.view??j}
 assert.equal((await mf.dispatchFetch(origin+route+'/ui')).status,404);
 for(const role of ['teacher','staff']){
  assert.equal((await call(role)).scene,null);
  assert.equal((await mf.dispatchFetch(origin+route+'/ui',{headers:{'x-fixture-role':role}})).status,200);
  let v=(await call(role,{action:'start-commute',requestId:'commute-start-'+role})).scene;
  await call(role,{action:'check-in',requestId:'early-checkin-'+role},409);
  for(let i=0;i<90&&v.phase!=='arrived';i++){const r=await call(role,{action:'advance-commute',requestId:'receipt-'+role+'-walk-'+i});assert.ok(r.scene.walkedMetres-v.walkedMetres<=32*8/24+1e-5);v=r.scene}
  assert.equal(v.phase,'arrived');assert.equal(v.crossedDoors,2);assert.ok(v.routeMetres>20);
  console.log(role,v.routeMetres,v.seq);
  assert.equal((await call(role,{action:'check-in',requestId:'work-checkin-'+role})).scene.confirmedOnDuty,true);
 }
 await call('staff',{action:'issue'},409);await call('teacher',{action:'return'},409);await call('teacher',{action:'inspect'},403);
 await call('teacher',{action:'request',fee:1},403);
 // The independent fixture deliberately withdraws/reinstates the synthetic
 // training attestation after arrival to test current service authorization,
 // not only initial candidate setup. Never perform this against a real pilot.
 async function teacherCertificate(cert){
  await db.batch(['pop_pilot_identity_proofs','pop_pilot_identity_records'].map(table=>db.prepare("UPDATE "+table+" SET qualification_json=json_set(qualification_json,'$.certificates',json(?)) WHERE pilot_id=? AND epoch=? AND actor_index=4380").bind(JSON.stringify(cert),cfg.pilotId,cfg.epoch)));
 }
 await teacherCertificate([]);assert.equal((await call('teacher')).scene.confirmedOnDuty,true);
 await call('teacher',{action:'request'},409);
 assert.equal((await db.prepare('SELECT count(*) n FROM pop_library_receipt').first()).n,0);
 await teacherCertificate(['pilot-teacher']);

 assert.equal((await call('teacher',{action:'request'})).stage,'requested');
 const a=await call('staff',{action:'issue'});assert.equal(a.stage,'loaned');assert.equal(a.inventory.withTeacher,1);await call('staff',{action:'issue'},409);
 const source=cabinetVisit({firm:17,ticket:Math.floor(shift/86400000)%10000+1},Math.floor(shift/14400000));
 await call('teacher',{action:'note',answer:source.options.find(x=>x!==source.options[source.index])},409);
 const b=await call('teacher',{action:'note',answer:source.options[source.index]});assert.equal(b.stage,'noted');assert.equal(b.notesRecorded,true);
 const c=await call('teacher',{action:'return'});assert.equal(c.stage,'awaiting-inspection');assert.equal(c.inventory.inInspection,1);await call('teacher',{action:'return'},409);
 const r=await call('staff',{action:'inspect'});assert.equal(r.stage,'returned');assert.deepEqual(r.inventory,{onShelf:1,withTeacher:0,inInspection:0,protectiveWraps:1});assert.equal(r.syntheticMoney.cost,2);assert.equal(r.syntheticMoney.budget,6);assert.equal(r.syntheticMoney.income,0);await call('staff',{action:'inspect'},409);
 assert.equal((await db.prepare('SELECT count(*) n FROM pop_library_receipt').first()).n,5);
 assert.equal((await db.prepare("SELECT count(*) n FROM pop_pilot_duty_receipt WHERE kind='checkin'").first()).n,2);
 assert.deepEqual((await canary.prepare('SELECT * FROM users').all()).results,[{uid:'synthetic-canary'}]);
});
if(process.env.LIBRARY_BROWSER==='1')test('actual Chromium two independent sessions complete isolated library circulation at 390px and desktop',async t=>{
 const {mf,db}=await fixture(t),{chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PACKAGE).href);
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const url=new URL(route+'/ui',await mf.ready).href,contexts=[],tabs={};
 for(const [role,size] of [['teacher',{width:390,height:844}],['staff',{width:1440,height:900}]]){
  const context=await browser.newContext({viewport:size,extraHTTPHeaders:{'x-fixture-role':role}});contexts.push(context);const p=await context.newPage();await p.goto(url);await p.getByText(/尚未出发/).waitFor();tabs[role]=p;
  await p.getByRole('button',{name:'从家出发'}).click();await p.getByText(/步行 /).waitFor();
  for(let i=0;i<90&&!(await p.locator('#notice').innerText()).includes('等待签到');i++){
   await p.getByRole('button',{name:'继续步行'}).click();await p.waitForFunction(()=>!document.querySelector('button').disabled);
  }
  await p.getByText(/等待签到/).waitFor();await p.getByRole('button',{name:'签到',exact:true}).click();await p.getByText(/已签到/).waitFor();
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.reload();await p.getByText(/已签到/).waitFor();
 }
 await tabs.teacher.getByRole('button',{name:'申请借阅'}).click();await tabs.teacher.getByText(/已申请/).waitFor();
 await tabs.staff.getByRole('button',{name:'核对并借出'}).click();await tabs.staff.getByText(/已借出/).waitFor();
 await tabs.teacher.getByRole('button',{name:'刷新'}).click();await tabs.teacher.getByText(/已借出/).waitFor();
 const source=cabinetVisit({firm:17,ticket:Math.floor(shift/86400000)%10000+1},Math.floor(shift/14400000));
 await tabs.teacher.getByRole('combobox',{name:'读书选答'}).selectOption(source.options[source.index]);await tabs.teacher.getByRole('button',{name:'保存读书笔记'}).click();await tabs.teacher.getByText(/已记读书笔记/).waitFor();
 await tabs.teacher.getByRole('button',{name:'归还图鉴'}).click();await tabs.teacher.getByText(/归还待核验/).waitFor();
 await tabs.staff.getByRole('button',{name:'归还核验'}).click();await tabs.staff.getByText(/已归还入架/).waitFor();await tabs.staff.reload();await tabs.staff.getByText(/材料成本 2 联邦币 · 在架 1/).waitFor();
 assert.equal((await db.prepare('SELECT count(*) n FROM pop_library_receipt').first()).n,5);
 for(const context of contexts)await context.close();
});


test('valid return never requires a reading note; staff uniquely restores copy after free loan',async t=>{
 const {mf,db}=await fixture(t),origin='http://library.invalid';
 async function call(role,body,want=200){const r=await mf.dispatchFetch(origin+route,{method:body?'POST':'GET',headers:{'x-fixture-role':role,'content-type':'application/json','X-Xile-Map-Mode':'national-63',origin},...(body?{body:JSON.stringify(body)}:{})});const j=await r.json();assert.equal(r.status,want,JSON.stringify(j));return j.view??j}
 for(const role of ['teacher','staff']){
  let v=(await call(role,{action:'start-commute',requestId:'unread-start-'+role})).scene;
  for(let i=0;i<90&&v.phase!=='arrived';i++)v=(await call(role,{action:'advance-commute',requestId:'unread-walk-'+role+'-'+i})).scene;
  assert.equal(v.phase,'arrived');assert.equal((await call(role,{action:'check-in',requestId:'unread-checkin-'+role})).scene.confirmedOnDuty,true);
 }
 await call('teacher',{action:'request'});await call('staff',{action:'issue'});await call('teacher',{action:'return'});
 const c=await call('staff',{action:'inspect'});assert.equal(c.notesRecorded,false);assert.equal(c.stage,'returned');assert.equal(c.loanFee,0);assert.equal(c.inventory.onShelf,1);assert.equal(c.syntheticMoney.cost,2);
 await call('staff',{action:'inspect'},409);assert.equal((await db.prepare('SELECT count(*) n FROM pop_library_receipt').first()).n,4);
});
