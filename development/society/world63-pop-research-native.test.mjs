import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,posix} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
import {multiSceneVersion,roleWorkstation} from './world63-occupation-pilot-scene-v2.mjs';
import {researchScope as cfg,researchEmployer as employer} from './world63-pop-research-ledger.mjs';
import {createResearchOwner} from './world63-pop-research-owner.mjs';
const locals=['local-10633-10690-0','local-10631-10691-0','local-10635-10690-0'];
import {bootstrapResearchScene,approvedResearchSceneBootstrap} from './world63-pop-research-bootstrap.mjs';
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
 }walk(entry);walk('development/society/world63-pop-research-owner.mjs');walk('development/society/world63-pop-research-gateway.mjs');return modules;
}
const city=1,sector=5,room='district-1-5:1',shift=Date.UTC(2026,11,26,0),districtId='YD-XL-02-D01';
const schemas=['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-pilot-scene-v2.sql','world63-pop-research-ledger.sql'];
const tag={scope,formal:false};
const main=`globalThis.process={env:{CITY_NATIONAL:'1'}};
export default {async fetch(request,env){
 const g=await import('./development/society/world63-pop-research-gateway.mjs');
 const token=request.headers.get('x-fixture-role');
 const uid=token==='researcher'?'researcher':token==='reviewer'?'reviewer':null;
 return g.researchGateway({authorize:()=>uid})(request,env);
}}`;
function split(text){const p=spawnSync('python3',['-c',`import sys,sqlite3,json\ns=sys.stdin.read();start=0;r=[]\nfor i,c in enumerate(s):\n if c==';' and sqlite3.complete_statement(s[start:i+1]):r.append(s[start:i+1].strip());start=i+1\nprint(json.dumps(r))`],{input:text,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout)}
async function seed(db){
 const go=(s,...v)=>db.prepare(s).bind(...v).run();
 await go('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT,mode TEXT)');
 await go('INSERT INTO pop_pilot_meta VALUES(?,?,?)',cfg.pilotId,cfg.epoch,cfg.mode);
 for(const name of schemas)await db.batch(split(readFileSync(new URL(name,import.meta.url),'utf8')).map(s=>db.prepare(s)));
 const b=await bootstrapResearchScene(db,5,approvedResearchSceneBootstrap);assert.ok(b.ok,JSON.stringify(b));assert.equal(b.actors,2);assert.equal(b.attendanceRecords,0);

}
async function fixture(t){
 const modules=graph();modules['fixture.mjs']={type:'esm',contents:main};
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:['fixture.mjs',...Object.keys(modules).filter(k=>k!=='fixture.mjs')].map(path=>({path,type:'ESModule',contents:modules[path].contents})),d1Databases:{POP_RESEARCH_DB:'private-research',XILE_DB:'formal-canary'},bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_POP_RESEARCH_ACTIVE:cfg.mode,WORLD63_POP_RESEARCH_RESEARCHER_UID:'researcher',WORLD63_POP_RESEARCH_REVIEWER_UID:'reviewer'}});
 t.after(()=>mf.dispose());const db=await mf.getD1Database('POP_RESEARCH_DB');assert.equal((await bootstrapResearchScene(db,5,null)).ok,false);await seed(db);
 const canary=await mf.getD1Database('XILE_DB');await canary.prepare('CREATE TABLE users(uid TEXT)').run();await canary.prepare('INSERT INTO users VALUES(?)').bind('synthetic-canary').run();
 return {mf,db,canary};
}
const route='/api/world/world63/pop-research-pilot';
test('native Workerd private research: two home routes, actual attested synthetic samples, unique report review and conserved finance',async t=>{
 const {mf,db,canary}=await fixture(t),origin='http://meal.invalid';
 async function call(role,body,want=200){const r=await mf.dispatchFetch(origin+route,{method:body?'POST':'GET',headers:{'x-fixture-role':role,'content-type':'application/json','X-Xile-Map-Mode':'national-63',origin},...(body?{body:JSON.stringify(body)}:{})});const j=await r.json();assert.equal(r.status,want,JSON.stringify(j));return j.view??j}
 assert.equal((await mf.dispatchFetch(origin+route+'/ui')).status,404);
 for(const role of ['researcher','reviewer']){
  assert.equal((await call(role)).scene,null);
  assert.equal((await mf.dispatchFetch(origin+route+'/ui',{headers:{'x-fixture-role':role}})).status,200);
  let v=(await call(role,{action:'start-commute',requestId:'commute-start-'+role})).scene;
  await call(role,{action:'check-in',requestId:'early-checkin-'+role},409);
  for(let i=0;i<90&&v.phase!=='arrived';i++){const r=await call(role,{action:'advance-commute',requestId:'receipt-'+role+'-walk-'+i});assert.ok(r.scene.walkedMetres-v.walkedMetres<=32*8/24+1e-5);v=r.scene}
  assert.equal(v.phase,'arrived');assert.equal(v.crossedDoors,2);assert.ok(v.routeMetres>20);
  console.log(role,v.routeMetres,v.seq);
  assert.equal((await call(role,{action:'check-in',requestId:'work-checkin-'+role})).scene.confirmedOnDuty,true);
 }
 await call('reviewer',{action:'review'},409);await call('researcher',{action:'submit',answer:8},409);await call('researcher',{action:'review'},403);
 await call('researcher',{action:'submit',answer:8,price:1},403);
 const a=await call('researcher',{action:'collect'});assert.equal(a.stage,'collected');assert.equal(a.syntheticMoney.cost,6);assert.deepEqual(a.samples.map(x=>x.count),[6,10,8]);await call('researcher',{action:'collect'},409);
 assert.equal((await call('reviewer')).samples,null);
 const b=await call('researcher',{action:'submit',answer:8});assert.equal(b.stage,'submitted');assert.equal(b.syntheticMoney.revenue,0);
 assert.equal((await call('reviewer')).samples.length,3);
 const c=await call('reviewer',{action:'review'});assert.equal(c.stage,'approved');assert.equal(c.syntheticMoney.revenue,8);assert.equal(c.syntheticMoney.net,2);await call('reviewer',{action:'review'},409);
 assert.equal((await db.prepare('SELECT count(*) n FROM pop_research_receipt').first()).n,3);
 assert.equal((await db.prepare("SELECT count(*) n FROM pop_pilot_duty_receipt WHERE kind='checkin'").first()).n,2);
 assert.deepEqual((await canary.prepare('SELECT * FROM users').all()).results,[{uid:'synthetic-canary'}]);
});
if(process.env.RESEARCH_BROWSER==='1')test('actual Chromium two independent sessions complete isolated research commission at 390px and desktop',async t=>{
 const {mf,db}=await fixture(t),{chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PACKAGE).href);
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const url=new URL(route+'/ui',await mf.ready).href,contexts=[],tabs={};
 for(const [role,size] of [['researcher',{width:390,height:844}],['reviewer',{width:1440,height:900}]]){
  const context=await browser.newContext({viewport:size,extraHTTPHeaders:{'x-fixture-role':role}});contexts.push(context);const p=await context.newPage();await p.goto(url);await p.getByText(/尚未出发/).waitFor();tabs[role]=p;
  await p.getByRole('button',{name:'从家出发'}).click();await p.getByText(/步行 /).waitFor();
  for(let i=0;i<90&&!(await p.locator('#notice').innerText()).includes('等待签到');i++){
   await p.getByRole('button',{name:'继续步行'}).click();await p.waitForFunction(()=>!document.querySelector('button').disabled);
  }
  await p.getByText(/等待签到/).waitFor();await p.getByRole('button',{name:'签到',exact:true}).click();await p.getByText(/已签到/).waitFor();
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.reload();await p.getByText(/已签到/).waitFor();
 }
 await tabs.researcher.getByRole('button',{name:'采集资料'}).click();await tabs.researcher.getByText(/合成资料：6、10、8/).waitFor();
 await tabs.researcher.getByRole('spinbutton').fill('8');await tabs.researcher.getByRole('button',{name:'提交平均值报告'}).click();await tabs.researcher.getByText(/待审核/).waitFor();
 await tabs.reviewer.getByRole('button',{name:'独立审核'}).click();await tabs.reviewer.getByText(/通过交付/).waitFor();await tabs.reviewer.reload();await tabs.reviewer.getByText(/收入 8 · 成本 6/).waitFor();
 assert.equal((await db.prepare('SELECT count(*) n FROM pop_research_receipt').first()).n,3);
 for(const context of contexts)await context.close();
});

test('independent reviewer rejects wrong synthetic mean, returns escrow, records cost once and does not invent revenue',async t=>{
 const {mf,db}=await fixture(t),origin='http://research.invalid';
 async function call(role,body,want=200){const r=await mf.dispatchFetch(origin+route,{method:body?'POST':'GET',headers:{'x-fixture-role':role,'content-type':'application/json','X-Xile-Map-Mode':'national-63',origin},...(body?{body:JSON.stringify(body)}:{})});const j=await r.json();assert.equal(r.status,want,JSON.stringify(j));return j.view??j}
 for(const role of ['researcher','reviewer']){
  let v=(await call(role,{action:'start-commute',requestId:'bad-sample-start-'+role})).scene;
  for(let i=0;i<90&&v.phase!=='arrived';i++){v=(await call(role,{action:'advance-commute',requestId:'bad-sample-walk-'+role+'-'+i})).scene}
  assert.equal(v.phase,'arrived');assert.equal((await call(role,{action:'check-in',requestId:'bad-sample-check-'+role})).scene.confirmedOnDuty,true);
 }
 await call('researcher',{action:'collect'});await call('researcher',{action:'submit',answer:9});
 const r=await call('reviewer',{action:'review'});assert.equal(r.stage,'rejected');assert.equal(r.syntheticMoney.customerRefund,8);assert.equal(r.syntheticMoney.cost,6);assert.equal(r.syntheticMoney.revenue,0);assert.equal(r.syntheticMoney.net,-6);await call('reviewer',{action:'review'},409);
 assert.equal((await db.prepare('SELECT count(*) n FROM pop_research_receipt').first()).n,3);
});
