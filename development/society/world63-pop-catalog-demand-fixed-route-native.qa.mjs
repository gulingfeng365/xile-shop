// Synthetic local workerd, three temporary D1 stores, and optional Chromium.
// CITY_NATIONAL=1 node --test ...fixed-route-native.qa.mjs
// Set XILE_POP_CHROMIUM to run the additional same-origin browser pass.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {siteImports} from '../../tools/world63-pop-site-imports.mjs';
import {fileURLToPath} from 'node:url';
import {prepareNationalD1Seed,bootstrapPermit} from './world63-pop-national-d1.mjs';
import {catalogFixtures} from './world63-pop-catalog-staffing-gateway.mjs';
assert.equal(process.env.CITY_NATIONAL,'1');
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE??'miniflare');
const {build}=await import(process.env.XILE_POP_ESBUILD_MODULE??'esbuild');
const gateway=fileURLToPath(new URL('./world63-pop-catalog-demand-gateway.mjs',import.meta.url));
const compiled=await build({entryPoints:[gateway],bundle:true,write:false,metafile:true,plugins:[siteImports],format:'esm',
 platform:'neutral',define:{'globalThis.process':'{ "env": {"CITY_NATIONAL": "1"} }'}});
assert.equal(compiled.outputFiles.length,1);
assert.equal(Object.values(compiled.metafile.outputs)[0].imports.length,0);
const code=compiled.outputFiles[0].text;
assert.doesNotMatch(code,/initializeNationalD1|seed-incomplete-or-existing/);
const seed=prepareNationalD1Seed(bootstrapPermit),catalog=JSON.parse(readFileSync(new URL('./world63-pop-catalog-staffing-initial.json',import.meta.url),'utf8'));
const path='/occupation-national-demand-pilot';
const entry=`import{fetchNationalCatalogDemand}from'./gateway.mjs';
export default {fetch(req,env){return fetchNationalCatalogDemand(req,env,r=>r.headers.get('cookie')==='fixture-demand=owner'?'national-owner':r.headers.get('cookie')==='fixture-demand=recruiter'?'catalog-owner':null)}};`;
test('real independent national/market D1 protected local D1 read-only API, fixtures only',async t=>{
 const bindings={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',WORLD63_POP_NATIONAL_UID:'national-owner',WORLD63_POP_NATIONAL_DEMAND_UID:'national-owner',
 WORLD63_POP_NATIONAL_DEMAND_ACTIVE:'isolated-readonly-catalog-projection-v1',WORLD63_POP_NATIONAL_ACTIVE:'isolated-national-pop-v1',WORLD63_POP_NATIONAL_ID:'world63-national-pop-v1',WORLD63_POP_NATIONAL_EPOCH:seed.epoch,
 WORLD63_POP_CATALOG_UID:'catalog-owner',WORLD63_POP_CATALOG_ACTIVE:'isolated-nonplayer-v1',WORLD63_POP_CATALOG_ID:catalog.pilotId,WORLD63_POP_CATALOG_EPOCH:catalog.epoch};
 const env=Object.fromEntries(Object.entries(bindings).map(([k,value])=>[k,{type:'text',value}]));
 for(const name of ['XILE_DB','POP_NATIONAL_DB','POP_CATALOG_STAFFING_DB'])env[name]={type:'d1',id:crypto.randomUUID(),dev:{remote:false}};
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{name:'native-demand-report',compatibilityDate:'2025-04-01',env,manifest:{mainModule:'entry.mjs',modules:{'entry.mjs':{type:'esm',contents:entry},'gateway.mjs':{type:'esm',contents:code}}}}}]});
 t.after(()=>mf.dispose());
 const nat=await mf.getD1Database('POP_NATIONAL_DB'),market=await mf.getD1Database('POP_CATALOG_STAFFING_DB'),formal=await mf.getD1Database('XILE_DB');
 const schema=readFileSync(new URL('./world63-pop-national-d1.sql',import.meta.url),'utf8').split(/^-- statement\s*$/m).map(s=>s.trim()).filter(Boolean);
 await nat.batch(schema.map(q=>nat.prepare(q)));
 await nat.prepare('INSERT INTO nb_meta VALUES(1,?,?,1,0,0,296,?)').bind('world63-national-pop-v1',seed.epoch,JSON.stringify(seed.manifest)).run();
 for(let i=0;i<296;i+=8)await nat.batch(seed.shards.slice(i,i+8).map((d,j)=>nat.prepare('INSERT INTO nb_district VALUES(?,?,?,?,?,?,?)').bind(i+j,d.city,d.districtId,0,0,JSON.stringify(d.state),JSON.stringify({population:d.state.career.groups[0].population,counts:d.state.career.groups[0].counts,cohorts:d.state.career.cohorts.length}))));
 await market.batch(catalog.schema.map(q=>market.prepare(q)));
 for(const [table,rows] of Object.entries(catalog.rows))await market.batch(rows.map(row=>market.prepare('INSERT INTO '+table+' ('+Object.keys(row).join(',')+') VALUES ('+Object.keys(row).map(()=>'?').join(',')+')').bind(...Object.values(row))));
 const origin=String(await mf.ready).replace(/\/$/,'');
 assert.equal(new URL(origin).hostname,'127.0.0.1');
 const get=(suffix='',cookie='fixture-demand=owner')=>fetch(origin+path+suffix,{headers:{cookie},redirect:'error'});
 const post=(district,cookie='fixture-demand=owner',from=origin)=>fetch(origin+path+'/api',{method:'POST',
  headers:{cookie,origin:from,'content-type':'application/json'},body:JSON.stringify({district}),redirect:'error'});
 const body=async district=>{
  const r=await (district===null?get('/api'):post(district));
  assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'private, no-store');
  const data=await r.json();assert.equal(data.synthetic,true);assert.equal(data.formal,false);assert.equal(data.ok,true);
  if(district!==null){
   assert.equal(data.district,district);assert.equal(data.commitAllowed,false);assert.equal(data.formalWorkersChanged,0);
   assert.equal(data.paid,0);assert.equal(data.confirmedFormalWorkers,null);
  }
  return data;
 };
 for(const cookie of ['', 'fixture-demand=recruiter']){
  for(const sub of ['', '/api','/panel.js'])assert.equal((await get(sub,cookie)).status,404);
  assert.equal((await post('S-1',cookie)).status,404);
 }
 assert.equal((await post('S-1','fixture-demand=owner','https://foreign.invalid')).status,403);
 assert.equal((await get('/api?district=x&district=y')).status,400);
 assert.equal((await post('S'.repeat(129))).status,400);
 assert.equal((await post('UNKNOWN-00000')).status,404);
 const list=await body(null);assert.equal(list.districts.length,296);assert.equal(new Set(list.districts.map(d=>d.city)).size,63);assert.equal(list.districts.filter(x=>x.quoteAvailable).length,1);
 const other=list.districts.find(x=>!x.quoteAvailable).district,selected=list.defaultDistrict;
 const opaque=await body(other);assert.equal(opaque.quoteAvailable,false);assert.equal(opaque.projectedPlacements,null);assert.equal(opaque.units,null);assert.equal(opaque.roles.length,204);assert.ok(opaque.roles.every(x=>x.approvedWageOffers===null&&x.modelJobsAfter===null));
 const quoted=await body(selected);assert.equal(quoted.quoteAvailable,true);assert.equal(quoted.projectedPlacements,0);assert.equal(quoted.units.length,12);assert.equal(quoted.supply.age.reduce((n,x)=>n+x.population,0)+quoted.supply.unassignedAge,quoted.population);
 assert.equal(quoted.roles.filter(x=>x.approvedModelDemand!==null).length,12);
 // Explicit synthetic qualification fixture in the local national DB only.
 // Verify positive recommendations do not become actual hires in either DB.
 const row=await nat.prepare('SELECT state FROM nb_district WHERE district=?').bind(selected).first(),state=JSON.parse(row.state);
 for(const x of state.career.cohorts.filter(c=>c.status==='unemployed')){x.certificates=catalogFixtures().compiled.approval.employers.flatMap(e=>e.roles.flatMap(r=>r.policy.certificates));x.education=20;x.experience=20;x.minWage=0}
 await nat.prepare('UPDATE nb_district SET state=? WHERE district=?').bind(JSON.stringify(state),selected).run();
 const live=await body(selected);assert.equal(live.projectedPlacements,11);assert.equal(live.modelUnemployed-live.predictedUnemployed,11);
 assert.equal(live.roles.filter(r=>r.projectedPlacements===1).length,11);assert.equal(live.roles.filter(r=>r.modelJobsAfter!==r.modelJobsBefore).length>11,true);
 const noPayroll=async()=>{
  assert.equal((await nat.prepare('SELECT count(*) n FROM nb_event').first()).n,0);assert.equal((await market.prepare('SELECT count(*) n FROM pop_pilot_economy_receipts').first()).n,0);
  assert.equal((await formal.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name LIKE 'pop_%'").first()).n,0);
 };
 await noPayroll();
 if(process.env.XILE_POP_CHROMIUM){
  await checkBrowser(origin,other,selected);await noPayroll();
 }
 await nat.prepare('UPDATE nb_meta SET cursor=0').run();assert.equal((await post(selected)).status,409);
 console.log(JSON.stringify({runtimeSHA256:createHash('sha256').update(code).digest('hex'),districts:296,industries:12,roles:204,nativeD1:true,quoteDistrictPlacements:11,otherDistrictUnverified:true,formalWrites:0,wageWrites:0}));
});

async function checkBrowser(origin,other,selected){
 const {chromium}=await import(process.env.XILE_PLAYWRIGHT_MODULE??'playwright');
 const browser=await chromium.launch({executablePath:process.env.XILE_POP_CHROMIUM,headless:true});
 try{
  const ctx=await browser.newContext({viewport:{width:360,height:800},serviceWorkers:'block',locale:'zh-CN'});
  const api=origin+path+'/api',errors=[],methods=[],bodies=[];
  await ctx.route('**/*',route=>{
   const req=route.request(),url=req.url(),verb=req.method();
   if((verb==='GET'&&[origin+path,origin+path+'/panel.js'].includes(url))||
     (url===api&&['GET','POST'].includes(verb))){
    if(url===api){
     methods.push(verb);
     if(verb==='POST'){
      const {district}=req.postDataJSON();
      if(![other,selected].includes(district)||req.postData()!==JSON.stringify({district})||
         req.headers().origin!==origin||req.headers()['content-type']!=='application/json'){
       errors.push('invalid selection');return route.abort();
      }
      bodies.push(district);
     }
    }
    return route.continue();
   }
   errors.push('unexpected network request');return route.abort();
  });
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.name));
  page.setDefaultTimeout(17000);
  assert.equal((await page.goto(origin+path)).status(),404);
  await ctx.addCookies([{name:'fixture-demand',value:'owner',url:origin,httpOnly:true,sameSite:'Strict'}]);
  assert.equal((await page.goto(origin+path)).status(),200);
  const $=s=>page.locator(s),ready=()=>$('#summary').filter({hasText:'预计匹配 11 人'}).waitFor();
  await ready();assert.equal(await $('#district option').count(),296);
  assert.equal(await $('#sector option').count(),12);assert.equal(await $('#roles article').count(),17);
  const viewports=[[360,800],[800,360],[768,1024],[1440,960]];
  for(const [width,height] of viewports){
   await page.setViewportSize({width,height});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await $('#district').selectOption(other);await $('#status').filter({hasText:'无经核验'}).waitFor();
  assert.equal(await $('#budgets article').count(),0);
  await $('#district').selectOption(selected);await ready();
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
  assert.equal(await $('#district option').count(),0);assert.equal(await $('#summary').innerText(),'');
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await ready();
  await ctx.clearCookies();await $('#district').selectOption(other);
  await $('#status').filter({hasText:'未能核验'}).waitFor();
  assert.equal(await $('#district option').count(),0);assert.equal(await $('#budgets article').count(),0);
  assert.equal(await $('#summary').innerText(),'');assert.deepEqual(errors,[]);
  assert.deepEqual(methods,['GET','POST','POST','POST','GET','POST','POST']);
  assert.deepEqual(bodies,[selected,other,selected,selected,other]);
  console.log(JSON.stringify({chromium:browser.version(),viewports,methods,clearOnPageHide:true,clearOnDenial:true,externalRequests:0}));
 }finally{await browser.close()}
}
