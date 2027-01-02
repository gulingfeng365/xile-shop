// Opt-in actual Chromium, actual final A archive and original four domain
// adapters. Regional permission/business values are explicit synthetic
// isolated role fixture; no production or real resident/merchant reads.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {choiceDirectoryAuthority as D,createChoicePublicDirectory,originalRegionChildren,bindPrivateChoiceSource} from './xl-choice-01-public-directory.mjs';
import {choiceRegionalAuthority as A,createRegionalChoiceReader} from './xl-choice-01-regional.mjs';
import {createChoicePreview} from './xl-choice-01-preview-server.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const modulePath=process.env.XL_MAP_A_ARCHIVE_MODULE,directory=process.env.XL_MAP_A_ARCHIVE_DIRECTORY,expectedArchiveDigest=process.env.XL_MAP_A_ARCHIVE_DIGEST;
if(!modulePath||!directory||!expectedArchiveDigest)throw Error('Exact A archive input required');
const {openPublicRegistryArchive}=await import(pathToFileURL(path.resolve(modulePath)).href);
const registry=await openPublicRegistryArchive({directory,expectedArchiveDigest,maxCachedBlobs:8,maxCachedBytes:4*1024*1024});
const dir=createChoicePublicDirectory({getRegistry:()=>registry,maxDistricts:8},D);
const a='YD-XL-XLC-YX',b='YD-XL-XLC-SQ',allowed=new Set([a,b]),ctx={epochId:'explicit-isolated-fixture',worldVersion:7,worldMs:3600000,actorScope:'explicit-regional-role'};
let fixture,privateReads=0,currentReads=0,pinReads=0,lastOriginal=null;
const scope=regionId=>({...ctx,regionId}),auth=s=>s?.actorScope===ctx.actorScope&&allowed.has(s.regionId);
const source=bindPrivateChoiceSource({directory:dir,readPrivateSnapshot:async({domain,scope,query,publicDirectory})=>{
 privateReads++;return {authorized:auth(scope),scope,query,version:'fixture-owner-'+fixture.state.version,complete:true,businessScopeComplete:true,catalogueDigest:publicDirectory.districtDigest,options:fixture.readFixtureOptions(domain,scope)};
},readPrivateCurrentOption:async({scope,domain,id})=>{currentReads++;lastOriginal=scope.regionId;return {authorized:auth(scope),option:fixture.readFixtureOptions(domain,scope).find(o=>o.id===id)}}},D);
const queries={shopping:'city-commodity:6',jobs:'fixture-job',housing:'fixture-rent',transport:'fixture-walk'};
const regional=createRegionalChoiceReader({concurrency:8,maxCandidates:4096,readActorContext:async()=>({authorized:true,context:ctx}),
 readRegionAuthority:async({regionId,domain,query,signal})=>{pinReads++;if(!allowed.has(regionId)||query!==queries[domain])return {authorized:false};
  const p=await dir.readPublicPin({regionId,signal},D);return p.ok?{authorized:true,scope:scope(regionId),version:'fixture-owner-'+fixture.state.version}:null},
 readRegionSnapshot:source.readSnapshot,readRegionCurrentOption:source.readCurrentOption},A);
fixture=createChoicePreview({focusedReader:async(p,q,signal)=>{
 if(p==='/api/focus-regional-regions')return originalRegionChildren(q.parentId,D);
 if(p==='/api/focus-regional-search')return regional.search({...q,signal},A);
 if(p==='/api/focus-regional-validate')return regional.validateOriginalSelection(q,A);
 return {ok:false,authorizesWrite:false};
}});
await new Promise(r=>fixture.server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+fixture.server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN??chromium.executablePath(),headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true}),traffic=[],errors=[];
 page.on('request',r=>traffic.push([r.method(),r.url()]));page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url+'/');await page.getByRole('region',{name:'检索结果'}).getByRole('article').first().waitFor();
 await page.evaluate(async()=>{
  const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);
  const {mountChoicePanel}=await import('/xl-choice-01-panel.mjs');
  const read=async(path,q,opts={})=>{const r=await fetch(path+'?q='+encodeURIComponent(JSON.stringify(q)),{signal:opts.signal,cache:'no-store'});if(!r.ok)throw Error('read failed');return r.json()};
  mountChoicePanel(root,{storageKey:'isolated-regional-read',initialQueries:{shopping:'city-commodity:6',jobs:'fixture-job',housing:'fixture-rent',transport:'fixture-walk'},api:{readScope:d=>read('/api/scope',{domain:d}),searchOptions:q=>read('/api/search',q),validateSelection:q=>read('/api/validate',q)},
   regionalSearch:{limit:2,api:{readRegions:(parentId,opts)=>read('/api/focus-regional-regions',{parentId},opts),search:(q,opts)=>read('/api/focus-regional-search',q,opts),validateOriginalSelection:q=>read('/api/focus-regional-validate',q)}}});
 });
 const multi=page.getByRole('region',{name:'跨区智能选择'}),res=multi.getByRole('region',{name:'跨区结果'}),cards=res.getByRole('article'),search=multi.getByRole('button',{name:'检索所选跨区范围'});
 await multi.getByRole('button',{name:'浏览州、市、区'}).click();await multi.getByRole('button',{name:'喜乐州',exact:true}).click();await multi.getByRole('button',{name:'喜乐城',exact:true}).click();
 await multi.getByRole('button',{name:'选择喜乐城全部区'}).click();await search.click();await res.getByText('全范围最低已核总价：未知',{exact:false}).waitFor();assert.match(await res.innerText(),/原owner未授权 4/);await res.getByRole('button',{name:'显示全部逐区状态'}).click();await res.getByText(/当前原区业务未授权/).first().waitFor();assert.equal(privateReads,2);
 await res.getByRole('button',{name:'加载跨区下一页'}).click();await cards.nth(3).waitFor();assert.equal(privateReads,2); // no snapshot re-read
 await cards.first().getByRole('button',{name:'自主选择此原区候选'}).click();const verify=multi.getByRole('button',{name:'重新核验此原区'});await verify.click();await multi.getByText(/已复核当前候选/).waitFor();assert.equal(currentReads,1);assert(allowed.has(lastOriginal));
 allowed.delete(lastOriginal);await verify.click();await multi.getByText('原区授权/报价已变化；不能确认，请重检').waitFor();assert.equal(currentReads,1);
 allowed.add(lastOriginal);await search.click();await res.getByText('全范围最低已核总价：未知',{exact:false}).waitFor();const snapshots=privateReads;allowed.delete(b);
 await res.getByRole('button',{name:'加载跨区下一页'}).click();await multi.getByText('区域授权、范围或版本已变化；请重新检索，不续用旧页').waitFor();assert.equal(privateReads,snapshots);allowed.add(b);
 // Explicit user multi-select exactly the two authorized districts: complete
 // synthetic owner scope permits known minimum, not claim of actual market.
 await multi.getByRole('button',{name:'加入 银杏区'}).click();await multi.getByRole('button',{name:'加入 石桥区'}).click();await search.click();await res.getByText('全范围最低已核总价：12 联邦币',{exact:false}).waitFor();
 await page.locator('#choice-filter-metres').fill('50');await page.getByRole('button',{name:'检索当前范围'}).click();await page.getByRole('region',{name:'检索结果'}).getByRole('article').first().waitFor();
 await search.click();await res.getByText('全范围最低已核总价：18 联邦币',{exact:false}).waitFor();
 // National scope exact original territory 296, actual authorized owner
 // index only 2 synthetic districts, no other snapshots/resident scanning.
 await multi.getByRole('button',{name:'全部296行政区（逐区原授权）'}).click();const nationalBefore=privateReads;await search.click();await res.getByText('明确范围 296 区',{exact:false}).waitFor();assert.match(await res.innerText(),/原owner未授权 294/);assert.match(await res.innerText(),/全范围最低已核总价：未知/);assert.equal(privateReads-nationalBefore,2);
 // Return to exact authorized two-district selection, other original domain
 // adapters lack real vacancies/rights/dynamic routes, never confirm.
 await multi.getByRole('button',{name:'加入 银杏区'}).click();await multi.getByRole('button',{name:'加入 石桥区'}).click();
 for(const name of ['求职','租购住房','出行']){
  await page.getByRole('button',{name,exact:true}).click();await search.click();await res.getByText('全范围最低已核总价：未知',{exact:false}).waitFor();await cards.first().waitFor();assert.match(await res.innerText(),/未知|不可用/);
  await cards.first().getByRole('button',{name:'自主选择此原区候选'}).click();assert(await verify.isDisabled());
 }
 const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.equal(layout.width,layout.scroll);assert(traffic.every(x=>x[0]==='GET'));assert.deepEqual(errors,[]);
 console.log(JSON.stringify({browser:browser.version(),viewport:{width:390,height:844},registryDigest:registry.pin().registryDigest,privateReads,currentReads,pinReads,publicStats:dir.stats(D),traffic:traffic.length,layout,
  verified:'city all6 subset; precise two-district min and hard lock; original district recheck; revoked page and selected owner reject; 296 scope with294 denied and only2 private reads; other three domains unknown; no write'}));
}finally{await browser?.close();await new Promise(r=>fixture.server.close(r))}
