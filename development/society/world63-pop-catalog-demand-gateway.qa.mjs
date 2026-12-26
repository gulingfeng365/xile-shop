// Native local Workerd + two independent D1 bindings + Chromium. No remote
// resources. The test authorization callback uses only local fixture cookies.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {prepareNationalD1Seed,bootstrapPermit} from './world63-pop-national-d1.mjs';
import {catalogFixtures} from './world63-pop-catalog-staffing-gateway.mjs';
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE);
const {build}=await import(process.env.XILE_POP_ESBUILD_MODULE);
const gateway=fileURLToPath(new URL('./world63-pop-catalog-demand-gateway.mjs',import.meta.url));
const code=(await build({entryPoints:[gateway],bundle:true,write:false,format:'esm',platform:'neutral',define:{'globalThis.process':'{ "env": {"CITY_NATIONAL": "1"} }'}})).outputFiles[0].text;
const seed=prepareNationalD1Seed(bootstrapPermit),catalog=JSON.parse(readFileSync(new URL('./world63-pop-catalog-staffing-initial.json',import.meta.url),'utf8'));
const path='/occupation-national-demand-pilot';
const entry=`import{fetchNationalCatalogDemand}from'./gateway.mjs';
export default {fetch(req,env){return fetchNationalCatalogDemand(req,env,r=>r.headers.get('cookie')==='fixture-demand=owner'?'national-owner':r.headers.get('cookie')==='fixture-demand=recruiter'?'catalog-owner':null)}};`;
test('real independent national/market D1 read-only API and browser on the same authorization boundary',async t=>{
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{name:'native-demand-report',compatibilityDate:'2025-04-01',
 modules:[{type:'ESModule',path:'entry.mjs',contents:entry},{type:'ESModule',path:'gateway.mjs',contents:code}],
 bindings:{WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',WORLD63_POP_NATIONAL_UID:'national-owner',WORLD63_POP_NATIONAL_DEMAND_UID:'national-owner',
 WORLD63_POP_NATIONAL_DEMAND_ACTIVE:'isolated-readonly-catalog-projection-v1',WORLD63_POP_NATIONAL_ACTIVE:'isolated-national-pop-v1',WORLD63_POP_NATIONAL_ID:'world63-national-pop-v1',WORLD63_POP_NATIONAL_EPOCH:seed.epoch,
 WORLD63_POP_CATALOG_UID:'catalog-owner',WORLD63_POP_CATALOG_ACTIVE:'isolated-nonplayer-v1',WORLD63_POP_CATALOG_ID:catalog.pilotId,WORLD63_POP_CATALOG_EPOCH:catalog.epoch},
 d1Databases:{XILE_DB:'72121212-7212-4721-8721-721272127212',POP_NATIONAL_DB:'72121212-7212-4721-8721-721272127213',POP_CATALOG_STAFFING_DB:'72121212-7212-4721-8721-721272127214'}}]});
 t.after(()=>mf.dispose());
 const nat=await mf.getD1Database('POP_NATIONAL_DB'),market=await mf.getD1Database('POP_CATALOG_STAFFING_DB'),formal=await mf.getD1Database('XILE_DB');
 const schema=readFileSync(new URL('./world63-pop-national-d1.sql',import.meta.url),'utf8').split(/^-- statement\s*$/m).map(s=>s.trim()).filter(Boolean);
 await nat.batch(schema.map(q=>nat.prepare(q)));
 await nat.prepare('INSERT INTO nb_meta VALUES(1,?,?,1,0,0,296,?)').bind('world63-national-pop-v1',seed.epoch,JSON.stringify(seed.manifest)).run();
 for(let i=0;i<296;i+=8)await nat.batch(seed.shards.slice(i,i+8).map((d,j)=>nat.prepare('INSERT INTO nb_district VALUES(?,?,?,?,?,?,?)').bind(i+j,d.city,d.districtId,0,0,JSON.stringify(d.state),JSON.stringify({population:d.state.career.groups[0].population,counts:d.state.career.groups[0].counts,cohorts:d.state.career.cohorts.length}))));
 await market.batch(catalog.schema.map(q=>market.prepare(q)));
 for(const [table,rows] of Object.entries(catalog.rows))await market.batch(rows.map(row=>market.prepare('INSERT INTO '+table+' ('+Object.keys(row).join(',')+') VALUES ('+Object.keys(row).map(()=>'?').join(',')+')').bind(...Object.values(row))));
 const origin=String(await mf.ready).replace(/\/$/,'');
 const get=(suffix='',cookie='fixture-demand=owner',method='GET')=>fetch(origin+path+suffix,{method,headers:{cookie}});
 const body=async suffix=>{const r=await get(suffix);assert.equal(r.status,200,await r.clone().text());return r.json()};
 for(const sub of ['', '/api','/panel.js'])for(const cookie of ['', 'fixture-demand=recruiter'])assert.equal((await get(sub,cookie)).status,404);
 assert.equal((await get('/api','fixture-demand=owner','POST')).status,405);
 assert.equal((await get('/api?district=x&district=y')).status,400);
 const list=await body('/api');assert.equal(list.districts.length,296);assert.equal(new Set(list.districts.map(d=>d.city)).size,63);assert.equal(list.districts.filter(x=>x.quoteAvailable).length,1);
 const other=list.districts.find(x=>!x.quoteAvailable).district,selected=list.defaultDistrict;
 const opaque=await body('/api?district='+other);assert.equal(opaque.quoteAvailable,false);assert.equal(opaque.projectedPlacements,null);assert.equal(opaque.units,null);assert.equal(opaque.roles.length,204);assert.ok(opaque.roles.every(x=>x.approvedWageOffers===null&&x.modelJobsAfter===null));
 const quoted=await body('/api?district='+selected);assert.equal(quoted.quoteAvailable,true);assert.equal(quoted.projectedPlacements,0);assert.equal(quoted.units.length,12);assert.equal(quoted.supply.age.reduce((n,x)=>n+x.population,0)+quoted.supply.unassignedAge,quoted.population);
 assert.equal(quoted.roles.filter(x=>x.approvedModelDemand!==null).length,12);
 // Explicit synthetic qualification fixture in the local national DB only.
 // Verify positive recommendations do not become actual hires in either DB.
 const row=await nat.prepare('SELECT state FROM nb_district WHERE district=?').bind(selected).first(),state=JSON.parse(row.state);
 for(const x of state.career.cohorts.filter(c=>c.status==='unemployed')){x.certificates=catalogFixtures().compiled.approval.employers.flatMap(e=>e.roles.flatMap(r=>r.policy.certificates));x.education=20;x.experience=20;x.minWage=0}
 await nat.prepare('UPDATE nb_district SET state=? WHERE district=?').bind(JSON.stringify(state),selected).run();
 const live=await body('/api?district='+selected);assert.equal(live.projectedPlacements,11);assert.equal(live.modelUnemployed-live.predictedUnemployed,11);
 assert.equal(live.roles.filter(r=>r.projectedPlacements===1).length,11);assert.equal(live.roles.filter(r=>r.modelJobsAfter!==r.modelJobsBefore).length>11,true);
 const noPayroll=async()=>{
  assert.equal((await nat.prepare('SELECT count(*) n FROM nb_event').first()).n,0);assert.equal((await market.prepare('SELECT count(*) n FROM pop_pilot_economy_receipts').first()).n,0);
  assert.equal((await formal.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name LIKE 'pop_%'").first()).n,0);
 };
 await noPayroll();
 const dir=mkdtempSync(join(tmpdir(),'catalog-demand-browser-')),chrome=spawn(process.env.XILE_POP_CHROMIUM||'/usr/bin/chromium',['--headless','--disable-gpu','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});
 t.after(()=>chrome.kill());let stderr='';chrome.stderr.on('data',d=>stderr+=d);
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 for(let i=0;i<150&&!existsSync(join(dir,'DevToolsActivePort'));i++){if(chrome.exitCode!==null)throw Error(stderr);await wait(100)}
 const [port]=readFileSync(join(dir,'DevToolsActivePort'),'utf8').split('\n'),targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json(),ws=new WebSocket(targets.find(x=>x.type==='page').webSocketDebuggerUrl);t.after(()=>ws.close());
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let seq=0;const pending=new Map();
 ws.onmessage=e=>{const x=JSON.parse(e.data);if(x.id&&pending.has(x.id)){const [r,j]=pending.get(x.id);pending.delete(x.id);x.error?j(Error(JSON.stringify(x.error))):r(x.result)}};
 const send=(method,params={})=>new Promise((r,j)=>{const id=++seq;pending.set(id,[r,j]);ws.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true})).result.value;
 const until=async expression=>{for(let i=0;i<300;i++){if(await ev(expression))return;await wait(100)}throw Error('UI timeout '+expression+' '+await ev('document.body.innerText'))};
 await send('Page.enable');await send('Network.enable');
 await send('Page.navigate',{url:origin+path});await until('document.readyState==="complete"');assert.ok(!(await ev('document.querySelector("h1") !== null')));
 await send('Network.setCookie',{name:'fixture-demand',value:'owner',url:origin});
 await send('Page.navigate',{url:origin+path});await until('document.body.innerText.includes("预计匹配 11 人")');
 assert.equal(await ev('document.querySelector("#district").options.length'),296);assert.equal(await ev('document.querySelector("#sector").options.length'),12);
 assert.equal(await ev('document.querySelector("#roles").children.length'),17);
 const sel=JSON.stringify(other);await ev('document.querySelector("#district").value='+sel+';document.querySelector("#district").dispatchEvent(new Event("change"))');await until('document.querySelector("#status").textContent.includes("无经核验")');
 assert.equal(await ev('document.querySelector("#budgets").children.length'),0);
 await ev('document.querySelector("#district").value='+JSON.stringify(selected)+';document.querySelector("#district").dispatchEvent(new Event("change"))');await until('document.body.innerText.includes("预计匹配 11 人")');
 for(const [width,height] of [[360,800],[800,360],[768,1024],[1440,960]]){await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<800});assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth'));}
 await send('Page.reload');await until('document.body.innerText.includes("预计匹配 11 人")');
 await noPayroll();
 await nat.prepare('UPDATE nb_meta SET cursor=0').run();assert.equal((await get('/api?district='+selected)).status,409);
 console.log(JSON.stringify({districts:296,industries:12,roles:204,nativeD1:true,actualBrowser:true,viewports:4,quoteDistrictPlacements:11,otherDistrictUnverified:true,formalWrites:0,wageWrites:0}));
});

