// Opt-in real Chromium on existing G panel with actual A public archive,
// original four domain adapters, explicitly synthetic authorized roles/quotes.
// No production endpoint or real actor data.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {choiceDirectoryAuthority as A,createChoicePublicDirectory,originalRegionChildren,bindPrivateChoiceSource} from './xl-choice-01-public-directory.mjs';
import {choiceReadAuthority as C,createChoiceReader} from './xl-choice-01-core.mjs';
import {createChoicePreview} from './xl-choice-01-preview-server.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const modulePath=process.env.XL_MAP_A_ARCHIVE_MODULE,directory=process.env.XL_MAP_A_ARCHIVE_DIRECTORY,expectedArchiveDigest=process.env.XL_MAP_A_ARCHIVE_DIGEST;
if(!modulePath||!directory||!expectedArchiveDigest)throw Error('Exact A archive input required');
const {openPublicRegistryArchive}=await import(pathToFileURL(path.resolve(modulePath)).href);
const registry=await openPublicRegistryArchive({directory,expectedArchiveDigest,maxCachedBlobs:8,maxCachedBytes:4*1024*1024});
const dir=createChoicePublicDirectory({getRegistry:()=>registry,maxDistricts:8},A);
const areas=['YD-XL-XLC-YX','YD-XL-XLC-SQ'],deniedArea='YD-XL-XLC-NW',role='isolated-role-A';
const queries={shopping:'city-commodity:6',jobs:'fixture-job',housing:'fixture-rent',transport:'fixture-walk'};
let fixture,privateReads=0,privateDetails=0;
const scope=id=>({epochId:'explicit-isolated-fixture',worldVersion:7,worldMs:3600000,regionId:id??areas[0],actorScope:role});
const authorized=s=>s?.actorScope===role&&areas.includes(s.regionId)&&['epochId','worldVersion','worldMs'].every(k=>s[k]===scope(s.regionId)[k]);
const privateSource=bindPrivateChoiceSource({directory:dir,readPrivateSnapshot:async({domain,scope,query,publicDirectory})=>{
 privateReads++;return {authorized:authorized(scope),scope,query,version:'isolated-owner-'+fixture.state.version,complete:true,businessScopeComplete:true,catalogueDigest:publicDirectory.districtDigest,options:fixture.readFixtureOptions(domain,scope)};
},readPrivateCurrentOption:async({domain,scope,query,id})=>{privateDetails++;return {authorized:authorized(scope),option:fixture.readFixtureOptions(domain,scope).find(o=>o.id===id)} }},A);
const reader=createChoiceReader(privateSource,C);
fixture=createChoicePreview({focusedReader:async(p,q,signal)=>{
 if(p==='/api/focus-regions')return originalRegionChildren(q.parentId,A);
 if(p==='/api/focus-scope')return (q.regionId==null||areas.includes(q.regionId))&&Object.hasOwn(queries,q.domain)?scope(q.regionId):null;
 if(!authorized(q.scope)||q.query!==queries[q.domain])return {ok:false,code:'private-scope-denied',authorizesWrite:false};
 if(p==='/api/focus-search')return reader.search({...q,signal},C);
 if(p==='/api/focus-details')return reader.getOptionDetails(q,C);
 if(p==='/api/focus-validate')return reader.validateSelection(q,C);
 return {ok:false,code:'read-only-preview'};
}});
await new Promise(r=>fixture.server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+fixture.server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN??chromium.executablePath(),headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true}),page=await context.newPage(),errors=[],traffic=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>traffic.push([r.method(),r.url()]));
 async function mount(){
  await page.goto(url+'/');await page.getByRole('region',{name:'检索结果'}).getByRole('article').first().waitFor();
  await page.evaluate(async()=>{
   const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);
   const {mountChoicePanel}=await import('/xl-choice-01-panel.mjs');
   const read=async(path,q,opts={})=>{const response=await fetch(path+'?q='+encodeURIComponent(JSON.stringify(q)),{cache:'no-store',signal:opts.signal});if(!response.ok)throw Error('read failed');return response.json()};
   mountChoicePanel(root,{storage:sessionStorage,storageKey:'isolated-user-preference-A',limit:2,initialQueries:{shopping:'city-commodity:6',jobs:'fixture-job',housing:'fixture-rent',transport:'fixture-walk'},
    api:{readRegions:parentId=>read('/api/focus-regions',{parentId}),readScope:(domain,opts)=>read('/api/focus-scope',{domain,regionId:opts?.regionId},opts),searchOptions:(q,opts)=>read('/api/focus-search',q,opts),getOptionDetails:q=>read('/api/focus-details',q),validateSelection:q=>read('/api/focus-validate',q)}});
  })
 }
 await mount();
 const area=page.getByRole('region',{name:'原公开行政范围选择'}),results=page.getByRole('region',{name:'检索结果'}),cards=results.getByRole('article');
 async function choose(name){
  await area.getByRole('button',{name:'选择全国行政区'}).click();await area.getByRole('button',{name:'喜乐州',exact:true}).click();await area.getByRole('button',{name:'喜乐城',exact:true}).click();await area.getByRole('button',{name,exact:true}).click()
 }
 const search=()=>page.getByRole('button',{name:'检索当前范围'}).click();
 await choose('银杏区');
 await page.locator('#choice-weight-totalCost').fill('100');await page.locator('#choice-weight-metres').fill('0');await search();await cards.first().waitFor();assert.match(await cards.first().innerText(),/合成餐柜 3/);
 await page.locator('#choice-filter-metres').fill('50');await search();await results.getByText('本范围最低总价：18 联邦币',{exact:false}).waitFor();assert.equal(await cards.count(),2);
 await page.locator('#choice-filter-metres').fill('');await page.locator('#choice-sort').selectOption('metres');await search();await results.getByText('当前单项排序：距离（米）',{exact:false}).waitFor();assert.match(await cards.first().innerText(),/合成餐柜 1/);
 await page.getByRole('button',{name:'加载下一页'}).click();await cards.nth(2).waitFor();assert.equal(await cards.count(),3);
 await page.getByRole('button',{name:'保存当前本人偏好'}).click();await page.getByText('已保存本人设置；未保存原报价、余额或资格').waitFor();
 const stored=await page.evaluate(()=>sessionStorage.getItem('isolated-user-preference-A'));assert.match(stored,/"sortMetric":"metres"/);assert.match(stored,/"focusRegionId":"YD-XL-XLC-YX"/);assert(!stored.includes('availability'));assert(!stored.includes('metrics'));
 // Same exact public area directory, different original private scope. An
 // old area's page cursor can't be reused across scopes or actors.
 const q={domain:'shopping',scope:scope(areas[0]),query:queries.shopping,sortMetric:'metres',limit:1},first=await reader.search(q,C);assert(first.nextCursor);
 const changed=await reader.search({...q,scope:scope(areas[1]),cursor:first.nextCursor},C);assert.equal(changed.code,'cursor-stale');
 const before=privateReads;const forbidden=await fetch(url+'/api/focus-search?q='+encodeURIComponent(JSON.stringify({...q,scope:{...q.scope,actorScope:'other-role'}})));assert.equal((await forbidden.json()).code,'private-scope-denied');assert.equal(privateReads,before);
 await choose('石桥区');await search();await results.getByText('范围：YD-XL-XLC-SQ',{exact:false}).waitFor();assert.equal(await cards.count(),2);
 const deniedBefore=privateReads;await choose('南湾区');await search();await page.getByText('读取失败',{exact:false}).waitFor();assert.equal(await cards.count(),0);assert.equal(privateReads,deniedBefore);
 // Actual browser document navigation and freshly read original prices. The
 // explicit saved user preference returns the public area, not any old option.
 fixture.state.prices[0]=21;fixture.state.version++;
 await mount();await page.getByRole('button',{name:'应用已保存偏好'}).click();await results.getByText('范围：YD-XL-XLC-YX',{exact:false}).waitFor();
 assert.match(await cards.first().innerText(),/21/);assert.match(await cards.first().innerText(),/合成餐柜 1/);
 for(const name of ['求职','租购住房','出行']){
  await page.getByRole('button',{name,exact:true}).click();await search();await cards.first().waitFor();assert.match(await results.innerText(),/未知|不可用/);
  await cards.first().getByRole('button',{name:'选择',exact:true}).click();assert(await page.getByRole('button',{name:'重新核验价格与资格'}).isDisabled());
 }
 const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.equal(layout.width,layout.scroll);
 assert(traffic.every(x=>x[0]==='GET'));assert.deepEqual(errors,[]);
 console.log(JSON.stringify({browser:browser.version(),viewport:{width:390,height:844},registryDigest:registry.pin().registryDigest,scope:'actual A public district + original domain adapters/synthetic role quote',publicStats:dir.stats(A),privateReads,privateDetails,layout,traffic:traffic.length,verified:'weighted and single metric, hard lock, explicit user-only preferences survive actual navigation, stale cursor / different actor / denied district fail closed, four domains no writes'}));
 await context.close();
}finally{await browser?.close();await new Promise(r=>fixture.server.close(r))}
