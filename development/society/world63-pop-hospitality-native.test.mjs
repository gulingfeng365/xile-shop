import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,posix} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
import {multiSceneVersion,roleWorkstation} from './world63-occupation-pilot-scene-v2.mjs';
import {hospitalityScope as cfg,hospitalityEmployer as employer} from './world63-pop-hospitality-ledger.mjs';
import {createHospitalityOwner} from './world63-pop-hospitality-owner.mjs';
const locals=['local-10633-10690-0','local-10631-10691-0','local-10635-10690-0'];
import {bootstrapHospitalityScene,approvedHospitalitySceneBootstrap} from './world63-pop-hospitality-bootstrap.mjs';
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
 }walk(entry);walk('development/society/world63-pop-hospitality-owner.mjs');walk('development/society/world63-pop-hospitality-gateway.mjs');return modules;
}
const city=1,sector=6,room='district-1-6:1',shift=Date.UTC(2026,11,26,0),districtId='YD-XL-02-D01';
const schemas=['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-pilot-scene-v2.sql','world63-pop-hospitality-ledger.sql'];
const tag={scope,formal:false};
const main=`globalThis.process={env:{CITY_NATIONAL:'1'}};
export default {async fetch(request,env){
 const g=await import('./development/society/world63-pop-hospitality-gateway.mjs');
 const token=request.headers.get('x-fixture-role');
 const uid=token==='baker'?'baker':token==='cashier'?'cashier':null;
 return g.hospitalityGateway({authorize:()=>uid})(request,env);
}}`;
function split(text){const p=spawnSync('python3',['-c',`import sys,sqlite3,json\ns=sys.stdin.read();start=0;r=[]\nfor i,c in enumerate(s):\n if c==';' and sqlite3.complete_statement(s[start:i+1]):r.append(s[start:i+1].strip());start=i+1\nprint(json.dumps(r))`],{input:text,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout)}
async function seed(db){
 const go=(s,...v)=>db.prepare(s).bind(...v).run();
 await go('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT,mode TEXT)');
 await go('INSERT INTO pop_pilot_meta VALUES(?,?,?)',cfg.pilotId,cfg.epoch,cfg.mode);
 for(const name of schemas)await db.batch(split(readFileSync(new URL(name,import.meta.url),'utf8')).map(s=>db.prepare(s)));
 const b=await bootstrapHospitalityScene(db,6,approvedHospitalitySceneBootstrap);assert.ok(b.ok,JSON.stringify(b));assert.equal(b.actors,2);assert.equal(b.attendanceRecords,0);

}
async function fixture(t){
 const modules=graph();modules['fixture.mjs']={type:'esm',contents:main};
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:['fixture.mjs',...Object.keys(modules).filter(k=>k!=='fixture.mjs')].map(path=>({path,type:'ESModule',contents:modules[path].contents})),d1Databases:{POP_HOSPITALITY_DB:'private-hospitality',XILE_DB:'formal-canary'},bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_POP_HOSPITALITY_ACTIVE:cfg.mode,WORLD63_POP_HOSPITALITY_BAKER_UID:'baker',WORLD63_POP_HOSPITALITY_CASHIER_UID:'cashier'}});
 t.after(()=>mf.dispose());const db=await mf.getD1Database('POP_HOSPITALITY_DB');assert.equal((await bootstrapHospitalityScene(db,6,null)).ok,false);await seed(db);
 const canary=await mf.getD1Database('XILE_DB');await canary.prepare('CREATE TABLE users(uid TEXT)').run();await canary.prepare('INSERT INTO users VALUES(?)').bind('synthetic-canary').run();
 return {mf,db,canary};
}
const route='/api/world/world63/pop-hospitality-pilot';
test('native Workerd isolated private catering: two real home routes, unique accepted/prepared/served receipts and conserved finance',async t=>{
 const {mf,db,canary}=await fixture(t),origin='http://meal.invalid';
 async function call(role,body,want=200){const r=await mf.dispatchFetch(origin+route,{method:body?'POST':'GET',headers:{'x-fixture-role':role,'content-type':'application/json','X-Xile-Map-Mode':'national-63',origin},...(body?{body:JSON.stringify(body)}:{})});const j=await r.json();assert.equal(r.status,want,JSON.stringify(j));return j.view??j}
 assert.equal((await mf.dispatchFetch(origin+route+'/ui')).status,404);
 for(const role of ['baker','cashier']){
  assert.equal((await call(role)).scene,null);
  assert.equal((await mf.dispatchFetch(origin+route+'/ui',{headers:{'x-fixture-role':role}})).status,200);
  let v=(await call(role,{action:'start-commute',requestId:'commute-start-'+role})).scene;
  await call(role,{action:'check-in',requestId:'early-checkin-'+role},409);
  for(let i=0;i<90&&v.phase!=='arrived';i++){const r=await call(role,{action:'advance-commute',requestId:'receipt-'+role+'-walk-'+i});assert.ok(r.scene.walkedMetres-v.walkedMetres<=32*8/24+1e-5);v=r.scene}
  assert.equal(v.phase,'arrived');assert.equal(v.crossedDoors,2);assert.ok(v.routeMetres>20);
  console.log(role,v.routeMetres,v.seq);
  assert.equal((await call(role,{action:'check-in',requestId:'work-checkin-'+role})).scene.confirmedOnDuty,true);
 }
 await call('cashier',{action:'deliver'},409);await call('baker',{action:'prepare'},409);await call('baker',{action:'accept'},403);
 await call('cashier',{action:'accept',price:1},403);
 const a=await call('cashier',{action:'accept'});assert.equal(a.stage,'accepted');assert.equal(a.syntheticMoney.cost,0);
 const b=await call('baker',{action:'prepare'});assert.equal(b.stage,'prepared');assert.equal(b.stock.ingredients,2);assert.equal(b.syntheticMoney.cost,6);await call('baker',{action:'prepare'},409);
 const c=await call('cashier',{action:'deliver'});assert.equal(c.stage,'delivered');assert.equal(c.stock.served,2);assert.equal(c.syntheticMoney.revenue,20);assert.equal(c.syntheticMoney.net,14);await call('cashier',{action:'deliver'},409);
 assert.equal((await call('cashier')).receipt,undefined);
 assert.equal((await db.prepare('SELECT count(*) n FROM pop_hospitality_receipt').first()).n,3);
 assert.equal((await db.prepare("SELECT count(*) n FROM pop_pilot_duty_receipt WHERE kind='checkin'").first()).n,2);
 assert.deepEqual((await canary.prepare('SELECT * FROM users').all()).results,[{uid:'synthetic-canary'}]);
});
if(process.env.HOSPITALITY_BROWSER==='1')test('actual Chromium two independent sessions complete isolated meal ordering at 390px and desktop',async t=>{
 const {mf,db}=await fixture(t),{chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PACKAGE).href);
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const url=new URL(route+'/ui',await mf.ready).href,contexts=[],tabs={};
 for(const [role,size] of [['baker',{width:390,height:844}],['cashier',{width:1440,height:900}]]){
  const context=await browser.newContext({viewport:size,extraHTTPHeaders:{'x-fixture-role':role}});contexts.push(context);const p=await context.newPage();await p.goto(url);await p.getByText(/尚未出发/).waitFor();tabs[role]=p;
  await p.getByRole('button',{name:'从家出发'}).click();await p.getByText(/步行 /).waitFor();
  for(let i=0;i<90&&!(await p.locator('#notice').innerText()).includes('等待签到');i++){
   await p.getByRole('button',{name:'继续步行'}).click();await p.waitForFunction(()=>!document.querySelector('button').disabled);
  }
  await p.getByText(/等待签到/).waitFor();await p.getByRole('button',{name:'签到',exact:true}).click();await p.getByText(/已签到/).waitFor();
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.reload();await p.getByText(/已签到/).waitFor();
 }
 await tabs.cashier.getByRole('button',{name:'接待订餐'}).click();await tabs.cashier.getByText(/已受理/).waitFor();
 await tabs.baker.getByRole('button',{name:'制作套餐'}).click();await tabs.baker.getByText(/已制作/).waitFor();
 await tabs.cashier.getByRole('button',{name:'交付套餐'}).click();await tabs.cashier.getByText(/已交付/).waitFor();await tabs.cashier.reload();await tabs.cashier.getByText(/收入 20 · 成本 6/).waitFor();
 assert.equal((await db.prepare('SELECT count(*) n FROM pop_hospitality_receipt').first()).n,3);
 for(const context of contexts)await context.close();
});
