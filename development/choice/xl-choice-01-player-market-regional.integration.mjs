// Actual native isolated original Worker nationwide market packet + exact
// A32 public 296 district archive. No production account or original writer.
import test from 'node:test';import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';import path from 'node:path';import {createHash} from 'node:crypto';
import {sandbox,guest} from '../society/preview.mjs';
import worker from '../society/worker.mjs';
import {readState} from '../society/storage.mjs';
import {walkingPresenceSince} from '../society/presence.mjs';
import {inCustody} from '../../site/city2d-law.js';
import {address} from '../../site/city2d-jobs.js';import {counters} from '../../site/city2d-market.js';
import {createChoicePublicDirectory,originalRegionChildren,choiceDirectoryAuthority as D} from './xl-choice-01-public-directory.mjs';
import {createOriginalNationalMarketRegionalReader,playerMarketRegionalAuthority as A} from './xl-choice-01-player-market-regional.mjs';
import {nativeMarketBasket} from './xl-choice-01-player-market.mjs';import {basketQuery} from './xl-choice-01-basket.mjs';
const root=process.env.XL_MAP_A_DIRECTORY,dir=process.env.XL_MAP_A_NEW_ARCHIVE_DIRECTORY;
if(!root||!dir)throw Error('exact actual A32 archive required');
const {openPublicRegistryArchive}=await import(pathToFileURL(path.resolve(root,'xl-map-02-a-registry-archive.mjs')).href);
const archive=openPublicRegistryArchive({directory:dir,expectedArchiveDigest:'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772'}),pin=archive.pin();assert.equal(pin.registryDigest,'baf6128e58af88093a407b9948e7b3b1cd4a6fa31915c3ab5369bb6b5cc260fa');
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('actual original nationwide same item 296 district completeness, private source exactly twice per operation and no pagination re-scan',async t=>{
 const env=sandbox();t.after(()=>env.db.close());let worldMs=3600000;env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:50,paused:false});
 const a=await guest(env.db,100),b=await guest(env.db,100),origin='http://127.0.0.1';let actor=a;
 const get=async(p,body=null)=>{const r=await worker.fetch(new Request(origin+'/api/world/society',{method:body?'POST':'GET',headers:{origin,'Content-Type':'application/json',Cookie:'trial_id='+p.token},...(body?{body:JSON.stringify(body)}:{})}),env);assert.equal(r.status,200);return r.json()};
 let init=await get(a,{type:'stride',run:false,request:'regional-native-market-initial'});
 // Original native marketDay creates retained crates with original prior
 // prices. Advance only original isolated clock two shifts (no invented
 // price overrides), then pin ALL offers at the same current tick.
 for(let step=0;step<2;step++){worldMs+=14400000;init=await get(a)}
 await get(b,{type:'stride',run:false,request:'regional-native-market-second-role'});assert.equal(init.tick,2);
 assert.equal(Object.keys(init.bazaars).length,63);assert.equal(Object.values(init.bazaars).flat().length,252);
 const city=0,index=1,here=init.bazaars[city][index],item=here.item,c=counters[index],stand=(room,x,y)=>env.db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(a.id,a.id,room,x,y,0,Date.now());
 const expected=Object.values(init.bazaars).flat().filter(o=>o.item===item);
 assert(expected.length>5&&expected.some(o=>o.price<here.price));
 const hereId='market:'+city+':'+index,regionId=archive.readObject({...pin,kind:'public-entrance',id:address(city,10).id}).districtIds[0];
 stand(address(city,10).id+':1',c.x,c.y);
 const actorKey=p=>'unified-role:'+digest(['isolated-native-role',p.id]),receipt=p=>'isolated-native-original-session:'+p.id;
 let reads=0,dropCity=null,hook=null,claimComplete=true;
 const readOriginalFrame=async()=>{
  reads++;const currentActor=actor,packet=await get(currentActor),r=await readState(env.XILE_DB),p=r.state.people[currentActor.id],actorScope=actorKey(currentActor);
  const context={epochId:'isolated-native-market-regional',worldVersion:r.version,worldMs:r.state.now,actorScope};
  if(dropCity!==null)delete packet.bazaars[dropCity];
  const row=env.db.prepare('SELECT room,x,y,vehicle FROM society_presence WHERE actor=? AND seen>?').get(currentActor.id,walkingPresenceSince());
  const frame={authorized:true,source:'original-authenticated-national-native-market-frame-v1',context,ownerReceipt:receipt(currentActor),version:'native-market-'+r.version,expiresAt:r.state.now+1000,packet,bazaarsScopeComplete:claimComplete,role:{kind:'isolated-native-preview',authorityVerified:true,sessionVerified:true,actorScope,originalActorId:currentActor.id,currentPurchaseEligible:!p.incident&&!p.suspended&&!inCustody(p.armory?.case)},presence:row?{authorityVerified:true,context,ownerReceipt:receipt(currentActor),proofId:'original-isolated-market-presence',...row}:null};
  if(hook)await hook(reads);return frame;
 };
 const directory=createChoicePublicDirectory({getRegistry:()=>archive,maxDistricts:16},D),basket=nativeMarketBasket(item),q=await basketQuery(basket),api=createOriginalNationalMarketRegionalReader({directory,basket,readOriginalFrame,actorScope:actorKey(a),ttlMs:60000},A);
 const request={domain:'shopping',query:q.queryKey,selection:{kind:'federal',id:'YD'},mode:'self',sortMetric:'totalCost',limit:4};
 assert.equal((await api.search({...request,domain:'jobs'},A)).ok,false);assert.equal((await api.search({...request,query:'wrong-exact-spec'},A)).ok,false);assert.equal(reads,0);
 const before=env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,begin=performance.now(),first=await api.search(request,A),elapsed=performance.now()-begin;
 assert(first.ok,JSON.stringify(first));assert.equal(first.regions,296);assert(first.regionCoverage.every(x=>x.status==='complete'));assert.equal(first.matched,expected.length);assert.equal(first.lowestTotalCost,null);assert.equal(first.knownAvailableSubsetMin,here.price);assert.equal(first.scopeReason,'original-native-market-only');assert.equal(reads,2);
 const pageStats=directory.stats(D),rows=[...first.options];let cursor=first.nextCursor,pages=1;
 while(cursor){const page=await api.search({...request,cursor},A);assert(page.ok,JSON.stringify(page));assert.equal(page.matched,expected.length);assert.equal(page.lowestTotalCost,null);rows.push(...page.options);cursor=page.nextCursor;pages++}
 assert.equal(reads,pages*2);assert.equal(directory.stats(D).registryPageReads,pageStats.registryPageReads,'pagination reread full public pages');
 assert.equal(new Set(rows.map(x=>x.originalId)).size,expected.length);assert.deepEqual(rows.map(x=>[x.originalId,x.metrics.totalCost]).sort(),expected.map(x=>['market:'+x.city+':'+x.index,x.price]).sort());
 assert.deepEqual(rows.filter(x=>x.availability==='available').map(x=>x.originalId),[hereId]);assert.equal(rows.find(x=>x.originalId===hereId).regionId,regionId);
 assert(rows.filter(x=>x.originalId!==hereId).every(x=>x.availability==='unknown'||x.availability==='unavailable'));assert(rows.every(x=>x.confirmationPolicy==='review-only'&&x.orderLines[0].availableStock===null&&x.metrics.metres===null&&x.metrics.deliveryMs===null));
 const selected=rows.find(x=>x.originalId===hereId),other=rows.find(x=>x.originalId!==hereId&&x.availability==='unknown');
 const oldReads=reads;assert.equal((await api.validateOriginalSelection({id:other.id,version:other.version},A)).ok,false);assert.equal(reads,oldReads);
 const checked=await api.validateOriginalSelection({id:selected.id,version:selected.version},A);assert(checked.ok);assert.equal(checked.authorizesWrite,false);assert.equal(checked.confirmationPolicy,'review-only');assert.equal(reads,oldReads+2);
 // Role changes are not allowed even though the same native public catalogue
 // and game clock are visible; the originating reader is role-bound.
 actor=b;assert.equal((await api.search(request,A)).ok,false);actor=a;
 // One omitted original source city leaves the remaining district coverage
 // visible but national minimum/complete cannot be asserted.
 dropCity=expected.find(x=>x.city!==city).city;stand(address(city,10).id+':1',c.x,c.y);
 const partial=await api.search(request,A);assert(partial.ok);assert.equal(partial.lowestTotalCost,null);assert.equal(partial.complete,false);assert(partial.regionCoverage.some(x=>x.status==='incomplete'));dropCity=null;
 // Source packet frame digest rechecks independently of unchanged world
 // revision: a receipt/presence change between pre and post read invalidates.
 stand(address(city,10).id+':1',c.x,c.y);const startReads=reads;hook=n=>{if(n===startReads+1)stand('street',1,1)};
 const invalid=await api.search(request,A);assert.equal(invalid.ok,false);assert.equal(invalid.code,'regional-role-changed');hook=null;
 const aborted=new AbortController();aborted.abort();const preCancel=reads;assert.equal((await api.search({...request,signal:aborted.signal},A)).ok,false);assert.equal(reads,preCancel);
 // Real existing G regional UI, not a parallel screen. Current source
 // price7 vs cheaper remote6 remains explicit unknown at all widths.
 const {createRequire}=await import('node:module'),{chromium}=createRequire(import.meta.url)('playwright'),{createChoicePreview}=await import('./xl-choice-01-preview-server.mjs');
 const fixture=createChoicePreview({focusedReader:async(path,q,signal)=>{
  if(path==='/api/focus-native-regional-regions')return originalRegionChildren(q.parentId,D);
  if(path==='/api/focus-native-regional-search')return api.search({...q,signal},A);
  if(path==='/api/focus-native-regional-verify')return api.validateOriginalSelection(q,A);
  return {ok:false,authorizesWrite:false};
 }});
 await new Promise(resolve=>fixture.server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN??'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const screens=[],browserVersion=browser.version();
 try{
  for(const width of [1280,390,320]){
   stand(address(city,10).id+':1',c.x,c.y);api.clear(A);
   const page=await browser.newPage({viewport:{width,height:844}}),reqs=[],errors=[];page.on('request',r=>reqs.push([r.method(),new URL(r.url()).pathname]));page.on('pageerror',e=>errors.push(String(e)));
   await page.goto('http://127.0.0.1:'+fixture.server.address().port+'/');await page.getByRole('region',{name:'检索结果'}).waitFor();
   await page.evaluate(async query=>{const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);const {mountChoicePanel}=await import('/xl-choice-01-panel.mjs');
    const read=async(path,q,opts={})=>(await fetch(path+'?q='+encodeURIComponent(JSON.stringify(q)),{signal:opts.signal,cache:'no-store'})).json();
    mountChoicePanel(root,{storageKey:'isolated-national-market',initialQueries:{shopping:query},api:{readScope:async()=>({authorized:false}),searchOptions:async()=>({ok:false}),validateSelection:async()=>({ok:false})},
     regionalSearch:{limit:4,api:{readRegions:(parentId,opts)=>read('/api/focus-native-regional-regions',{parentId},opts),search:(q,opts)=>read('/api/focus-native-regional-search',q,opts),validateOriginalSelection:q=>read('/api/focus-native-regional-verify',q)}}});
   },q.queryKey);
   const panel=page.getByRole('region',{name:'跨区智能选择'}),res=panel.getByRole('region',{name:'跨区结果'}),cards=res.getByRole('article');
   await panel.getByRole('button',{name:'全部296行政区（逐区原授权）'}).click();await panel.getByRole('button',{name:'检索所选跨区范围'}).click();await cards.nth(3).waitFor();
   assert.match(await res.innerText(),/明确范围 296 区：已核范围 296/);assert.match(await res.innerText(),/全范围最低已核总价：未知；已核可用候选子集已见最低：7/);assert.match(await res.innerText(),/非全商店、配送或虚拟目录最低/);
   while(await res.getByRole('button',{name:'加载跨区下一页'}).count()){const n=await cards.count();await res.getByRole('button',{name:'加载跨区下一页'}).click();await cards.nth(n).waitFor()}
   assert.equal(await cards.count(),expected.length);
   const unknown=cards.filter({hasText:'原ID '+other.originalId+'；'}).first();await unknown.getByRole('button',{name:'自主选择此原区候选'}).click();assert(await panel.getByRole('button',{name:'重新核验此原区'}).isDisabled());
   const known=cards.filter({hasText:'原ID '+hereId+'；'}).first();assert.match(await known.innerText(),/至少一份已核（总库存未知）/);await known.getByRole('button',{name:'自主选择此原区候选'}).click();
   await panel.getByRole('button',{name:'重新核验此原区'}).click();await panel.getByText(/只读审阅，须本人返回同一原业务/).waitFor();
   assert(reqs.every(([method])=>method==='GET'));assert.deepEqual(errors,[]);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));screens.push({width,focusedGETs:reqs.filter(([,p])=>p.startsWith('/api/focus-native-regional')).length});await page.close();
  }
 }finally{await browser.close();await new Promise(resolve=>fixture.server.close(resolve))}
 // Original clock/price transition: pagination cursor cannot be replayed.
 stand(address(city,10).id+':1',c.x,c.y);api.clear(A);const historical=await api.search(request,A);assert(historical.ok&&historical.nextCursor);
 worldMs+=14400000;await get(a);assert.equal((await api.search({...request,cursor:historical.nextCursor},A)).ok,false);
 assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,before);assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND delta<0').get(a.id).n,0);
 console.log(JSON.stringify({nationalDistricts:first.regions,completePublicOriginalRegions:first.regionCoverage.filter(x=>x.status==='complete').length,originalNationalRows:252,exactSameNativeItem:item,nativeMatchingStalls:expected.length,currentOriginalStallPrice:here.price,otherSourcePrices:expected.map(x=>x.price),globalMinimum:first.lowestTotalCost,knownSubset:first.knownAvailableSubsetMin,pages,firstSearchMs:elapsed,originalOwnerReadsFirstSearch:2,originalOwnerReadsEachPage:2,publicFullPageReadsFirstSearch:pageStats.registryPageReads,paginationFullPageReads:0,allOwnerReads:reads,localRoleSwitchAndPresenceRaceDenied:true,actualChromium:browserVersion,screens,staleOriginalClockCursorDenied:true,originalDebitCount:0,formalProductionWrites:0}));
});
