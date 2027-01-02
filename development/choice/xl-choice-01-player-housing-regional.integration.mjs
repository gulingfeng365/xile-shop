// Actual original isolated native market, original exact rights read and A32
// old native door membership. No C candidate or invented legal area/supply.
import test from 'node:test';import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';import path from 'node:path';
import catalogue from '../society/housing-supply/housing-supply-catalogue.json' with {type:'json'};
import {homeMarketView,homeTerm} from '../society/home-market.mjs';
import {playerHousingFixture} from './xl-choice-01-player-housing-fixture.mjs';
import {createNativeHousingPublicMapReader,nativeHousingMapAuthority as M} from './xl-choice-01-native-housing-map.mjs';
import {createChoicePublicDirectory,originalRegionChildren,choiceDirectoryAuthority as D} from './xl-choice-01-public-directory.mjs';
import {createOriginalNationalPlayerHousingReader,playerHousingRegionalAuthority as A} from './xl-choice-01-player-housing-regional.mjs';
const root=process.env.XL_MAP_A_DIRECTORY,dir=process.env.XL_MAP_A_NEW_ARCHIVE_DIRECTORY;
if(!root||!dir)throw Error('exact original A32 archive required');
const {openPublicRegistryArchive}=await import(pathToFileURL(path.resolve(root,'xl-map-02-a-registry-archive.mjs')).href);
const registry=openPublicRegistryArchive({directory:dir,expectedArchiveDigest:'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772'});assert.equal(registry.pin().registryDigest,'baf6128e58af88093a407b9948e7b3b1cd4a6fa31915c3ab5369bb6b5cc260fa');
test('actual nationwide native original 1890 housing quotes, complete rights and area unknown, stable original CAS selection only explicit',async t=>{
 const mapReader=createNativeHousingPublicMapReader({getRegistry:()=>registry,maxCities:63},M),directory=createChoicePublicDirectory({getRegistry:()=>registry,maxDistricts:8},D);
 const f=await playerHousingFixture(t,{mapReader,deposit:100000});let actor=f.user,reads=0,missingCity=null,omittedUnit=null,hook=null;
 const actorScope=f.scope().actorScope,readOriginalFrame=async()=>{
  reads++;const a=actor,res=await f.http(a);assert.equal(res.status,200);const packet=await res.json(),state=await f.state(),view=homeMarketView(state.state,a.id);assert.deepEqual(packet.homeMarket,view);
  const context={epochId:f.scope().epochId,worldVersion:state.version,worldMs:state.state.now,actorScope:a===f.user?actorScope:'isolated-national-player-housing:'+a.id},receiptId='native-original-market-'+state.version;
  const rightsByCity=catalogue.cities.flatMap((c,city)=>{
   if(city===missingCity)return [];
   const units=new Set(c.listings.map(r=>r[0])),ids=view.quotes.filter(q=>units.has(q[0])).map(q=>q[0]);
   // Explicit isolated original-native mode only: exact independently read
   // original homeMarketView already excludes existing lease/title/birth
   // records. This is not a formal rights authority or candidate geometry.
   return [{authorityVerified:true,context,actorId:a.id,city,tick:state.state.tick,mode:'isolated-original-native',marketReceipt:receiptId,ownerReceipt:'native-original-rights-'+state.version+'-'+city,complete:true,verifiedAvailableUnits:ids.filter(unit=>unit!==omittedUnit),verifiedDeniedUnits:[]}];
  });
  const frame={source:'original-authenticated-national-native-housing-frame-v1',authorized:true,context,actorId:a.id,ownerReceipt:'original-isolated-housing-session:'+a.id,version:'native-housing-world-'+state.version,expiresAt:context.worldMs+1000,packet,
   role:{kind:'isolated-native-preview',authorityVerified:true,sessionVerified:true,actorScope:context.actorScope,originalActorId:a.id},originalMarket:{source:'original-homeMarketView-owner-v1',authorityVerified:true,context,actorId:a.id,tick:packet.tick,receiptId,view,complete:true},rightsByCity};
  if(hook)await hook(reads);return frame;
 };
 const api=createOriginalNationalPlayerHousingReader({directory,mapReader,readOriginalFrame,actorScope,ttlMs:60000},A),req={domain:'housing',query:'租房',selection:{kind:'federal',id:'YD'},mode:'self',sortMetric:'totalCost',limit:100};
 const original=await (await f.http()).json();assert.equal(original.homeMarket.quotes.length,1890);assert.equal(original.homeMarket.term,homeTerm);
 const before=f.balance(f.user),start=performance.now(),first=await api.search(req,A),firstMs=performance.now()-start;
 assert(first.ok,JSON.stringify(first));assert.equal(first.regions,296);assert(first.regionCoverage.every(x=>x.status==='complete'));assert.equal(first.regionCoverage.filter(x=>x.candidateCount===30).length,63);assert.equal(first.regionCoverage.filter(x=>x.candidateCount===0).length,233);assert.equal(first.matched,1890);assert.equal(first.lowestTotalCost,54);assert.equal(first.knownAvailableSubsetMin,54);assert.equal(first.housingSourceCoverage.originalReviewedRightsCities,63);assert.equal(reads,2);
 const stats=mapReader.stats(M);assert.equal(stats.cityLoads,63);assert.equal(stats.objectReads,3780);
 const rows=[...first.options];let cursor=first.nextCursor,pages=1;
 while(cursor){const page=await api.search({...req,cursor},A);assert(page.ok,JSON.stringify(page));assert.equal(page.matched,1890);assert.equal(page.lowestTotalCost,54);rows.push(...page.options);cursor=page.nextCursor;pages++}
 assert.equal(reads,pages*2);assert.equal(mapReader.stats(M).objectReads,stats.objectReads);assert.equal(rows.length,1890);assert.equal(new Set(rows.map(o=>o.originalId)).size,1890);
 assert.deepEqual(rows.map(o=>[Number(o.originalId.split(':')[1]),o.metrics.totalCost]).sort((a,b)=>a[0]-b[0]),original.homeMarket.quotes.map(q=>[q[0],q[1]]));
 assert(rows.every(o=>o.confirmationPolicy==='original-native-housing'&&o.metrics.areaM2===null&&o.metrics.bedCapacity===null&&o.metrics.metres===null));
 const high=rows.find(o=>o.metrics.totalCost===66&&Number(o.originalId.split(':')[1])>=30);assert(high&&high.availability==='available');
 const checked=await api.validateOriginalSelection({id:high.id,version:high.version},A);assert(checked.ok);assert.equal(checked.authorizesWrite,false);assert.equal(checked.option.metrics.totalCost,66);
 const buy=await api.search({...req,query:'买房'},A);assert(buy.ok);assert.equal(buy.matched,1890);assert.equal(buy.lowestTotalCost,6480);assert(buy.options.every(o=>o.metrics.areaM2===null&&o.metrics.bedCapacity===null));
 const filtered=await api.search({...req,filters:{areaM2:30}},A);assert(filtered.ok);assert.equal(filtered.lowestTotalCost,null);assert(filtered.uncertainFilterCount>0);assert.equal(filtered.matched,0);
 // Real same existing G regional UI, not a new housing screen.
 // Browser can only read/review; server-only native prepare is NOT mounted.
 const {createRequire}=await import('node:module'),{chromium}=createRequire(import.meta.url)('playwright'),{createChoicePreview}=await import('./xl-choice-01-preview-server.mjs');
 const fixture=createChoicePreview({focusedReader:async(path,q,signal)=>{
  if(path==='/api/focus-home-regional-regions')return originalRegionChildren(q.parentId,D);
  if(path==='/api/focus-home-regional-search')return api.search({...q,signal},A);
  if(path==='/api/focus-home-regional-verify')return api.validateOriginalSelection(q,A);
  return {ok:false,authorizesWrite:false};
 }});
 await new Promise(resolve=>fixture.server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN??'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const screens=[],browserVersion=browser.version();
 try{
  for(const width of [1280,390,320]){
   api.clear(A);const page=await browser.newPage({viewport:{width,height:844}}),reqs=[],errors=[];page.on('request',r=>reqs.push([r.method(),new URL(r.url()).pathname]));page.on('pageerror',e=>errors.push(String(e)));
   await page.goto('http://127.0.0.1:'+fixture.server.address().port+'/');await page.getByRole('region',{name:'检索结果'}).waitFor();
   await page.evaluate(async()=>{const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);const {mountChoicePanel}=await import('/xl-choice-01-panel.mjs');
    const read=async(path,q,opts={})=>(await fetch(path+'?q='+encodeURIComponent(JSON.stringify(q)),{signal:opts.signal,cache:'no-store'})).json();
    mountChoicePanel(root,{storageKey:'isolated-national-native-housing',initialQueries:{housing:'租房'},api:{readScope:async()=>({authorized:false}),searchOptions:async()=>({ok:false}),validateSelection:async()=>({ok:false})},
     regionalSearch:{limit:20,api:{readRegions:(parentId,opts)=>read('/api/focus-home-regional-regions',{parentId},opts),search:(q,opts)=>read('/api/focus-home-regional-search',q,opts),validateOriginalSelection:q=>read('/api/focus-home-regional-verify',q)}}});
   });
   await page.getByRole('button',{name:'租购住房',exact:true}).click();await page.getByRole('button',{name:'自主选择',exact:true}).click();
   const panel=page.getByRole('region',{name:'跨区智能选择'}),res=panel.getByRole('region',{name:'跨区结果'}),cards=res.getByRole('article');
   await panel.getByRole('button',{name:'全部296行政区（逐区原授权）'}).click();await panel.getByRole('button',{name:'检索所选跨区范围'}).click();await cards.nth(19).waitFor();
   const text=await res.innerText();assert.match(text,/全范围最低已核总价：54/);assert.match(text,/当前匹配 1890/);assert.match(text,/原旧目录 1890；当前原报价 1890；独立原权利完整审阅 63 市/);assert.match(text,/实际合法使用面积、床位及可进入未知/);
   await res.getByRole('button',{name:'加载跨区下一页'}).click();await cards.nth(39).waitFor();
   const higher=cards.filter({hasText:/总价（联邦币，同一报价周期）：(?:5[5-9]|6[0-9])/}).first();assert(await higher.count());assert.match(await higher.innerText(),/使用面积（平方米）：未知/);
   await higher.getByRole('button',{name:'自主选择此原区候选'}).click();await panel.getByRole('button',{name:'重新核验此原区'}).click();await panel.getByText(/仍需本人经同一原业务确认。此处不提交任何交易/).waitFor();
   await page.locator('#choice-filter-areaM2').fill('30');await page.getByRole('button',{name:'检索当前范围'}).click();await panel.getByRole('button',{name:'检索所选跨区范围'}).click();
   await res.getByText(/全范围最低已核总价：未知/).waitFor();assert.equal(await cards.count(),0);
   assert(reqs.every(([m])=>m==='GET'));assert.deepEqual(errors,[]);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));screens.push({width,focusedGETs:reqs.filter(([,p])=>p.startsWith('/api/focus-home-regional')).length});await page.close();
  }
 }finally{await browser.close();await new Promise(resolve=>fixture.server.close(resolve))}
 actor=f.rivals[0];assert.equal((await api.search(req,A)).ok,false);actor=f.user;
 missingCity=62;const partial=await api.search(req,A);assert(partial.ok);assert.equal(partial.complete,false);assert.equal(partial.lowestTotalCost,null);assert.equal(partial.housingSourceCoverage.originalUnreviewedRightsCities,1);assert.equal(partial.matched,1860);missingCity=null;
 omittedUnit=original.homeMarket.quotes.find(q=>q[1]===54)[0];const omit=await api.search(req,A);assert(omit.ok);assert.equal(omit.complete,false);assert.equal(omit.lowestTotalCost,null);assert.equal(omit.housingSourceCoverage.originalUnreviewedRightsCities,1);omittedUnit=null;
 const n=reads;hook=i=>{if(i===n+1)omittedUnit=0};const race=await api.search(req,A);assert.equal(race.ok,false);assert.equal(race.code,'regional-role-changed');hook=null;omittedUnit=null;
 const fresh=await api.search({...req,sortMetric:null},A);assert(fresh.ok&&fresh.nextCursor);
 // Exact original selection must actually be in this scope's sorted session;
 // stable prior ID/version from earlier same source stays valid.
 const prepared=await api.prepareOriginalSelection({id:high.id,version:high.version},A);assert(prepared.ok,JSON.stringify(prepared));assert.equal(prepared.authorizesWrite,false);assert.equal(prepared.originalCommand.price,66);assert.equal(prepared.originalCommand.op,'rent');assert.equal(prepared.originalCommand.unit,Number(high.originalId.split(':')[1]));assert.equal(prepared.requiresOriginalRoleScope,true);
 assert.equal(f.debits(f.user).length,0);assert.equal(f.balance(f.user),before);
 // Explicit isolated original Worker native revision+price CAS, independent
 // of the preview. No automatic callback from regional search or review.
 const cmd={...prepared.originalCommand,request:'isolated-regional-native-housing-explicit'};
 const res=await f.http(f.user,cmd);assert.equal(res.status,200);const rented=await res.json();assert.equal(rented.me.lease.unit,cmd.unit);assert.equal(rented.account.deposit,before-66);assert.equal(rented.homeMarket.quotes.length,0);
 const replay=await f.http(f.user,cmd);assert.equal(replay.status,200);assert.equal((await replay.json()).replay,true);assert.equal(f.debits(f.user).length,1);assert.equal(f.balance(f.user),before-66);
 assert.equal((await api.search({...req,sortMetric:null,cursor:fresh.nextCursor},A)).ok,false);assert.equal((await api.prepareOriginalSelection({id:high.id,version:high.version},A)).ok,false);
 const occupied=await api.search(req,A);assert(occupied.ok);assert.equal(occupied.matched,0);assert.equal(occupied.lowestTotalCost,null);assert.equal(occupied.housingSourceCoverage.hasActiveLease,true);assert.equal(occupied.housingSourceCoverage.originalCurrentQuotedUnits,0);assert.equal(f.debits(f.user).length,1);
 console.log(JSON.stringify({originalCatalog1890:true,originalQuotes:1890,declaredRegions:first.regions,completeSourceRegions:first.regionCoverage.filter(x=>x.status==='complete').length,nonemptyOriginalMarketRegions:63,zeroOldMarketRegions:233,uniqueOriginalNativeOptions:rows.length,firstSearchMs:firstMs,pages,originalPrivateFramesEachSearchOrPage:2,originalPublicObjectReadsFirstSearch:stats.objectReads,paginationObjectReads:0,rentMinimum:54,buyMinimum:6480,chosenExplicitRemoteNativeRent:66,legalAreaAndBedCapacityUnknown:true,missingRightsCityUnknown:true,sameHeadRightsRaceDenied:true,oldCursorDenied:true,explicitOriginalIsolatedCAS:true,originalDebitCount:1,replayNoDuplicate:true,afterOwnLeaseQuotes:0,actualChromium:browserVersion,screens,formalProductionWrites:0}));
});
