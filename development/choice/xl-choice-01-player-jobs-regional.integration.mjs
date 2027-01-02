// Actual original G29 authenticated isolated Worker, exact A32 public registry,
// 63-city original native job slots. No formal role/employment/receipt writes.
import test from 'node:test';import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';import path from 'node:path';
import {playerJobsFixture,originId,lowId,highId} from './xl-choice-01-player-jobs-fixture.mjs';
import {originalPlayerJobsQuery} from './xl-choice-01-player-jobs.mjs';
import {createChoicePublicDirectory,originalRegionChildren,choiceDirectoryAuthority as D} from './xl-choice-01-public-directory.mjs';
import {createNativeJobPublicWorksiteReader,createOriginalNationalPlayerJobsReader,playerJobsRegionalAuthority as A} from './xl-choice-01-player-jobs-regional.mjs';
import {baseFirms,shiftMs,address} from '../../site/city2d-jobs.js';
const root=process.env.XL_MAP_A_DIRECTORY,dir=process.env.XL_MAP_A_NEW_ARCHIVE_DIRECTORY;
if(!root||!dir)throw Error('exact original A32 archive required');
const {openPublicRegistryArchive}=await import(pathToFileURL(path.resolve(root,'xl-map-02-a-registry-archive.mjs')).href);
const actual=openPublicRegistryArchive({directory:dir,expectedArchiveDigest:'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772'}),pin=actual.pin();assert.equal(pin.registryDigest,'baf6128e58af88093a407b9948e7b3b1cd4a6fa31915c3ab5369bb6b5cc260fa');
test('actual original nationwide native recruitment 756 firms / 3780 slots, exact same role and A source, no inferred commute or automatic apply',async t=>{
 const f=await playerJobsFixture(t,{routeKnown:false});let actor=f.person,reads=0,hook=null,drop=null,complete=true,publicPages=0;
 const registry={pin:()=>actual.pin(),readDistrictPin:q=>actual.readDistrictPin(q),readDistrictKindPin:q=>actual.readDistrictKindPin(q),readDistrict:q=>{publicPages++;return actual.readDistrict(q)}};
 const directory=createChoicePublicDirectory({getRegistry:()=>registry,maxDistricts:8},D),worksites=createNativeJobPublicWorksiteReader({getRegistry:()=>registry},A);
 const startMap=performance.now(),map=await worksites.read({},A),mapMs=performance.now()-startMap;assert(map);assert.equal(baseFirms,756);assert.equal(map.verifiedBase,756);assert.equal(map.districtPins.size,296);assert.equal(new Set([...map.source.values()].filter(Boolean).map(x=>x.districtId)).size,63);
 const actorScope=f.scope().actorScope,readOriginalFrame=async()=>{
  reads++;const a=actor,packet=await f.read(a),scope=f.scope(),context={epochId:scope.epochId,worldVersion:scope.worldVersion,worldMs:scope.worldMs,actorScope:a===f.person?actorScope:'isolated-native-player-jobs:'+a.id};
  if(drop!==null)packet.firms[drop]=null;
  const frame={source:'original-authenticated-national-player-jobs-frame-v1',authorized:true,context,ownerReceipt:'original-isolated-job-session:'+a.id,originId,version:'native-national-jobs-'+scope.worldVersion,expiresAt:scope.worldMs+30000,totalFirmCount:packet.firms.length,complete,packet,role:{kind:'isolated-native-preview',authorityVerified:true,sessionVerified:true,actorScope:context.actorScope,originalActorId:a.id}};
  if(hook)await hook(reads);
  return frame;
 };
 const api=createOriginalNationalPlayerJobsReader({directory,worksites,readOriginalFrame,actorScope,ttlMs:60000},A),req={domain:'jobs',query:originalPlayerJobsQuery,selection:{kind:'federal',id:'YD'},mode:'self',sortMetric:'wage',limit:100};
 const original=await f.read();assert.equal(original.firms.length,756);
 const before=f.balance(),start=performance.now(),first=await api.search(req,A),elapsed=performance.now()-start;
 assert(first.ok,JSON.stringify(first));assert.equal(first.regions,296);assert(first.regionCoverage.every(x=>x.status==='complete'));assert.equal(first.matched,3780);assert.equal(first.highestWage,14);assert.equal(first.knownAvailableSubsetMaxWage,14);assert.equal(reads,2);assert.equal(first.sourceWorksiteCoverage.unmappedFirms,0);
 const rows=[...first.options],firstPublicPages=publicPages;let cursor=first.nextCursor,pages=1;
 while(cursor){const page=await api.search({...req,cursor},A);assert(page.ok,JSON.stringify(page));assert.equal(page.highestWage,14);assert.equal(page.matched,3780);rows.push(...page.options);cursor=page.nextCursor;pages++}
 assert.equal(rows.length,3780);assert.equal(new Set(rows.map(o=>o.originalId)).size,3780);assert.equal(reads,pages*2);assert.equal(publicPages,firstPublicPages);
 const expected=Array.from({length:756},(_,i)=>Array.from({length:5},(_,j)=>'player-job:'+i+':'+j)).flat().sort();assert.deepEqual(rows.map(o=>o.originalId).sort(),expected);
 assert(rows.every(o=>o.confirmationPolicy==='review-only'&&o.metrics.commuteMetres===null&&o.metrics.commuteMs===null&&o.routeStatus==='unverified'&&o.metrics.workMs===shiftMs));
 const low=rows.find(x=>x.originalId===lowId),high=rows.find(x=>x.originalId===highId);assert.equal(low.metrics.wage,12);assert.equal(high.metrics.wage,14);assert.equal(low.availability,'available');assert.equal(high.availability,'available');
 assert.equal(low.regionId,actual.readObject({...pin,kind:'public-entrance',id:address(0,6).id}).districtIds[0]);
 const checked=await api.validateOriginalSelection({id:low.id,version:low.version},A);assert(checked.ok);assert.equal(checked.authorizesWrite,false);assert.equal(checked.confirmationPolicy,'review-only');
 const filtered=await api.search({...req,filters:{commuteMetres:1000}},A);assert(filtered.ok);assert.equal(filtered.highestWage,null);assert(filtered.uncertainFilterCount>0);assert.equal(filtered.matched,0);
 const named=await api.search({...req,query:'工程师',limit:100},A);assert(named.ok);assert.equal(named.matched,63);assert(named.options.every(o=>o.label.includes('工程师')));assert.equal(named.highestWage,14);
 // Real existing regional panel on desktop and narrow screen; full
 // 38-page exact ID audit was above, here exercise current interactive page,
 // non-max wage choice and hard commute unknown without any writer.
 const {createRequire}=await import('node:module'),{chromium}=createRequire(import.meta.url)('playwright'),{createChoicePreview}=await import('./xl-choice-01-preview-server.mjs');
 const fixture=createChoicePreview({focusedReader:async(path,q,signal)=>{
  if(path==='/api/focus-jobs-regional-regions')return originalRegionChildren(q.parentId,D);
  if(path==='/api/focus-jobs-regional-search')return api.search({...q,signal},A);
  if(path==='/api/focus-jobs-regional-verify')return api.validateOriginalSelection(q,A);
  return {ok:false,authorizesWrite:false};
 }});
 await new Promise(resolve=>fixture.server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN??'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const screens=[],browserVersion=browser.version();
 try{
  for(const width of [1280,390,320]){
   api.clear(A);const page=await browser.newPage({viewport:{width,height:844}}),reqs=[],errors=[];page.on('request',r=>reqs.push([r.method(),new URL(r.url()).pathname]));page.on('pageerror',e=>errors.push(String(e)));
   await page.goto('http://127.0.0.1:'+fixture.server.address().port+'/');await page.getByRole('region',{name:'检索结果'}).waitFor();
   await page.evaluate(async query=>{const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);const {mountChoicePanel}=await import('/xl-choice-01-panel.mjs');
    const read=async(path,q,opts={})=>(await fetch(path+'?q='+encodeURIComponent(JSON.stringify(q)),{signal:opts.signal,cache:'no-store'})).json();
    mountChoicePanel(root,{storageKey:'isolated-national-native-jobs',initialQueries:{jobs:query},api:{readScope:async()=>({authorized:false}),searchOptions:async()=>({ok:false}),validateSelection:async()=>({ok:false})},
     regionalSearch:{limit:20,api:{readRegions:(parentId,opts)=>read('/api/focus-jobs-regional-regions',{parentId},opts),search:(q,opts)=>read('/api/focus-jobs-regional-search',q,opts),validateOriginalSelection:q=>read('/api/focus-jobs-regional-verify',q)}}});
   },originalPlayerJobsQuery);
   await page.getByRole('button',{name:'求职',exact:true}).click();const panel=page.getByRole('region',{name:'跨区智能选择'}),res=panel.getByRole('region',{name:'跨区结果'}),cards=res.getByRole('article');
   await panel.getByRole('button',{name:'全部296行政区（逐区原授权）'}).click();await panel.getByRole('button',{name:'检索所选跨区范围'}).click();await cards.nth(19).waitFor();
   const text=await res.innerText();assert.match(text,/全范围最高已核工资：14/);assert.match(text,/当前匹配 3780/);assert.match(text,/原全国登记单位 756；原公开地点已核 756；未映射 0/);assert.match(text,/不代表实际入职、到岗、工资发放/);
   await res.getByRole('button',{name:'加载跨区下一页'}).click();await cards.nth(39).waitFor();
   const lower=cards.filter({hasText:'当前原候选已核'}).filter({hasText:'工资（联邦币，原报价周期）：12'}).first();assert(await lower.count());assert.match(await lower.innerText(),/当前已核通勤距离（米）：未知/);
   await lower.getByRole('button',{name:'自主选择此原区候选'}).click();await panel.getByRole('button',{name:'重新核验此原区'}).click();await panel.getByText(/只读审阅，须本人返回同一原业务/).waitFor();
   await page.locator('#choice-filter-commuteMetres').fill('1000');await page.getByRole('button',{name:'检索当前范围'}).click();
   await panel.getByRole('button',{name:'检索所选跨区范围'}).click();await res.getByText(/全范围最高已核工资：未知/).waitFor();assert.equal(await cards.count(),0);
   assert(reqs.every(([m])=>m==='GET'));assert.deepEqual(errors,[]);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));screens.push({width,focusedGETs:reqs.filter(([,p])=>p.startsWith('/api/focus-jobs-regional')).length});await page.close();
  }
 }finally{await browser.close();await new Promise(resolve=>fixture.server.close(resolve))}
 actor=f.competitor;assert.equal((await api.search(req,A)).ok,false);actor=f.person;
 drop=7;const missing=await api.search(req,A);assert(missing.ok);assert.equal(missing.complete,false);assert.equal(missing.highestWage,null);assert.equal(missing.sourceWorksiteCoverage.unmappedFirms,1);assert.equal(missing.matched,3775);drop=null;
 const n=reads;hook=i=>{if(i===n+1)f.edit(s=>{s.firms[7].cash=1})};const race=await api.search(req,A);assert.equal(race.ok,false);assert.equal(race.code,'regional-role-changed');hook=null;f.edit(s=>{s.firms[7].cash=100});
 const history=await api.search(req,A);assert(history.ok&&history.nextCursor);
 const founded=await f.read(f.employer,{type:'found',city:0,sector:6,name:'隔离全国登记企业',request:'isolated-regional-native-job-founder'});assert.equal(founded.firms.length,757);
 assert.equal((await api.search({...req,cursor:history.nextCursor},A)).ok,false);
 const extra=await api.search(req,A);assert(extra.ok);assert.equal(extra.complete,false);assert.equal(extra.highestWage,null);assert.equal(extra.sourceWorksiteCoverage.originalRegisteredFirms,757);assert.equal(extra.sourceWorksiteCoverage.sourceMappedFirms,756);assert.equal(extra.sourceWorksiteCoverage.unmappedFirms,1);assert.equal(extra.sourceWorksiteCoverage.unmappedNativePlayerSlots,5);assert.equal(extra.matched,3780);
 assert(extra.regionCoverage.some(x=>x.status==='incomplete'));
 assert.equal(f.receipts().length,0);assert.equal(f.balance(),before);assert.equal((await f.read()).me.firm,null);
 console.log(JSON.stringify({originalNativeFirms:756,originalNativeSlots:3780,nativeMapDistricts:63,declaredRegions:first.regions,completeSourceRegions:first.regionCoverage.filter(x=>x.status==='complete').length,publicEntrancePages:map.pages,publicEntranceRecords:map.records,mapMs,firstSearchMs:elapsed,pages,firstPrivateOriginalReads:2,perPagePrivateOriginalReads:2,paginationPublicPageReads:0,highestReviewedOriginalShift:14,selfSelectedLowerOriginalShift:12,commuteUnknown:true,missingFirmScopeUnknown:true,registeredAdditionalFirmSourceUnmapped:true,additionalSlotsNotMapped:5,localRoleAndSameHeadBudgetRaceDenied:true,noApplyByG:true,actualChromium:browserVersion,screens,originalPlayerReceipts:0,originalDebit:0,formalProductionWrites:0}));
});
