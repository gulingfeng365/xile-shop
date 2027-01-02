// Opt-in real A32 candidate public registry and original local authenticated
// Worker/SQLite marketplace. Fictional actors/stand location only.
import test from 'node:test';import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';import path from 'node:path';import {createHash} from 'node:crypto';
import {sandbox,guest} from '../society/preview.mjs';
import worker from '../society/worker.mjs';
import {readState} from '../society/storage.mjs';
import {walkingPresenceSince} from '../society/presence.mjs';
import {inCustody} from '../../site/city2d-law.js';
import {address,towns} from '../../site/city2d-jobs.js';
import {counters,cartBay,cartIndex} from '../../site/city2d-market.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {createChoicePublicDirectory,choiceDirectoryAuthority as D} from './xl-choice-01-public-directory.mjs';
import {createOriginalPlayerMarketReader,nativeMarketBasket,playerMarketAuthority as A} from './xl-choice-01-player-market.mjs';
import {createUnifiedPlayerChoiceRouter,unifiedPlayerChoiceAuthority as U} from './xl-choice-01-unified-player-router.mjs';
import {createChoiceInteraction} from './xl-choice-01-interaction.mjs';
import {basketQuery} from './xl-choice-01-basket.mjs';
const root=process.env.XL_MAP_A_DIRECTORY,dir=process.env.XL_MAP_A_NEW_ARCHIVE_DIRECTORY;
if(!root||!dir)throw Error('exact actual A32 archive required');
const {openPublicRegistryArchive}=await import(pathToFileURL(path.resolve(root,'xl-map-02-a-registry-archive.mjs')).href);
const archive=openPublicRegistryArchive({directory:dir,expectedArchiveDigest:'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772'}),pin=archive.pin();assert.equal(pin.registryDigest,'baf6128e58af88093a407b9948e7b3b1cd4a6fa31915c3ab5369bb6b5cc260fa');
const d=createChoicePublicDirectory({getRegistry:()=>archive,maxDistricts:4},D);
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('all 63 native market hall markers and cart locations match original A32 district source; no public availability inferred',()=>{
 assert.equal(towns.length,63);const regions=new Set();
 for(let city=0;city<63;city++){
  const id=address(city,10).id,building=archive.readObject({...pin,kind:'building',id}),entrance=archive.readObject({...pin,kind:'public-entrance',id}),cart=cartBay(city);
  assert.equal(building?.status,'source-record');assert.equal(entrance?.status,'source-record');assert.deepEqual(building.districtIds,entrance.districtIds);
  assert.equal(entrance.districtIds.length,1);assert.equal(entrance.districtIds[0],districtAtKm([cart.x/pixelsPerKm,cart.y/pixelsPerKm]));assert.equal(entrance.operatingStatus,null);regions.add(entrance.districtIds[0]);
 }assert.equal(regions.size,63);
});
async function fixture(t){
 const env=sandbox();t.after(()=>env.db.close());env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50,paused:false});
 const a=await guest(env.db,100),origin='http://127.0.0.1',roleBindingDigest=digest(['isolated-original-role',a.id]),actorScope='unified-role:'+roleBindingDigest;
 const get=async(body=null,token=a.token)=>{const r=await worker.fetch(new Request(origin+'/api/world/society',{method:body?'POST':'GET',headers:{origin,'Content-Type':'application/json',Cookie:'trial_id='+token},...(body?{body:JSON.stringify(body)}:{})}),env);return {http:r.status,...await r.json()}};
 const init=await get({type:'stride',run:false,request:'market-typed-initial'});assert.equal(init.http,200);assert.equal(Object.keys(init.bazaars).length,63);assert.equal(Object.values(init.bazaars).flat().length,252);
 const city=0,regionId=archive.readObject({...pin,kind:'public-entrance',id:address(city,10).id}).districtIds[0],index=1,item=init.bazaars[city][index].item,price=init.bazaars[city][index].price,c=counters[index];
 const stand=(room,x,y,vehicle=0)=>env.db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(a.id,a.id,room,x,y,vehicle,Date.now());
 stand(address(city,10).id+':1',c.x,c.y);
 const receipt='native-market-fixture-current-session';
 const current=async()=>{const r=await readState(env.XILE_DB);return {scope:{epochId:'isolated-native-market-fixture',worldVersion:r.version,worldMs:r.state.now,actorScope,regionId},state:r.state}};
 let partial=false,drop=false,badPin=false,token=a.token,readHook=null,reads=0;
 const principal=async()=>{const p=await get(null,token);if(p.http!==200||p.preview!==true)return null;return {source:'authenticated-original-player-context-v1',authorized:true,kind:'isolated-native-preview',receipt,sessionVerified:true,previewVerified:true,registeredRoleVerified:false,roleEvidence:'original-sandbox-preview-session',roleBindingDigest,scope:(await current()).scope}};
 const readOwnerSnapshot=async({scope,publicDirectory})=>{
  const packet=await get(null,token);if(packet.http!==200)return null;
  const cur=await current(),p=cur.state.people[a.id];if(!p)return null;
  if(drop)packet.bazaars[city]=packet.bazaars[city].slice(0,3);reads++;
  const out={source:'original-authenticated-native-market-packet-v1',authorized:true,scope:cur.scope,registryDigest:badPin?'0'.repeat(64):publicDirectory.registryDigest,districtDigest:publicDirectory.districtDigest,ownerReceipt:receipt,version:'native-market-'+cur.scope.worldVersion,expiresAt:cur.scope.worldMs+1000,packet,bazaarsScopeComplete:!partial,
   role:{kind:'isolated-native-preview',sessionVerified:true,authorityVerified:true,actorScope,originalActorId:a.id,currentPurchaseEligible:!p.incident&&!p.suspended&&!inCustody(p.armory?.case)}};
  if(readHook)await readHook(reads);
  return out;
 };
 const readPresence=async({scope,ownerReceipt})=>{
  const row=env.db.prepare('SELECT room,x,y,vehicle FROM society_presence WHERE actor=? AND seen>?').get(a.id,walkingPresenceSince());return row?{authorityVerified:true,scope,ownerReceipt,proofId:'original-isolated-native-market-presence',...row}:null;
 };
 const make=async(quantity=1,fulfillment='pickup')=>{
  const basket=nativeMarketBasket(item,quantity,fulfillment),q=await basketQuery(basket),{reader}=createOriginalPlayerMarketReader({directory:d,readOwnerSnapshot,readPresence,basket},A);
  const shopping={principalKinds:['isolated-native-preview'],readBinding:async({principal:p,regionId:asked})=>({authorized:p.scope.actorScope===actorScope&&(!asked||asked===regionId),scope:(await current()).scope,principalReceipt:p.receipt,principalKind:p.kind,ownerReceipt:'original-market-read-owner'}),readerFor:async()=>reader};
  const router=createUnifiedPlayerChoiceRouter({readPrincipal:principal,owners:{shopping}},U);
  const query=async()=>({domain:'shopping',scope:await router.readScope('shopping'),query:q.queryKey});
  return {router,query,c:createChoiceInteraction({api:router,storageKey:'isolated-native-market',initialQueries:{shopping:q.queryKey}}),search:async()=>router.searchOptions(await query())};
 };
 const totals=()=>[env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND delta<0').get(a.id).n];
 return {env,a,city,index,item,price,c,regionId,init,make,get,stand,current,totals,partial:()=>partial=true,complete:()=>partial=false,drop:()=>drop=true,restore:()=>drop=false,badPin:()=>badPin=true,restorePin:()=>badPin=false,revoke:()=>token='wrong-session',readHook:f=>readHook=f,reads:()=>reads};
}
test('actual original Worker current native stall single-portion quote, no quantified stock or duplicate cart, atomic original buy separately',async t=>{
 const f=await fixture(t),before=f.totals(),x=await f.make();let r=await x.search();
 assert(r.ok);assert(r.complete);assert.equal(r.scopeReason,'original-native-market-only');assert.equal(r.matched,1);assert.equal(r.lowestTotalCost,f.price);const o=r.options[0];assert.equal(o.orderLines[0].availableStock,null);assert.equal(o.orderLines[0].stockAtLeastOne,true);assert.equal(o.confirmationPolicy,'review-only');assert.equal(o.metrics.taxCost,0);assert.equal(o.metrics.mandatoryFees,0);assert.equal(o.metrics.deliveryFee,0);
 await x.c.search();x.c.select(o.id);await x.c.validate();assert.equal(x.c.getState().canConfirm,false);await x.c.confirm();assert.deepEqual(f.totals(),before);
 const t2=await f.make(2);r=await t2.search();assert.equal(r.options[0].availability,'unknown');assert.equal(r.options[0].metrics.totalCost,null);assert.equal(r.lowestTotalCost,null);assert.equal(r.options[0].orderLines[0].stockAtLeastOne,undefined);
 const delivery=await f.make(1,'delivery');r=await delivery.search();assert.equal(r.options[0].availability,'unknown');assert.equal(r.options[0].metrics.deliveryFee,null);assert.equal(r.lowestTotalCost,null);
 f.partial();r=await x.search();assert.equal(r.complete,false);assert.equal(r.lowestTotalCost,null);f.complete();
 f.drop();r=await x.search();assert.equal(r.complete,false);assert.equal(r.lowestTotalCost,null);f.restore();
 f.badPin();assert.equal((await x.search()).ok,false);f.restorePin();
 // Original authenticated position changes during the private read window.
 const beforeRace=f.reads();f.readHook(n=>{if(n===beforeRace+2)f.stand('street',1,1)});assert.equal((await x.search()).ok,false);f.readHook(null);f.stand(address(f.city,10).id+':1',f.c.x,f.c.y);
 f.stand('street',1,1);r=await x.search();assert.equal(r.options[0].availability,'unknown');assert.equal(r.lowestTotalCost,null);
 // Cart location and main hall share one vendor ID. Only if this exact
 // original stall is active at the cart can the latter prove current access.
 const bay=cartBay(f.city);f.stand('street',bay.x,bay.y);
 r=await x.search();assert.equal(r.matched,1);assert.equal(r.options[0].availability,cartIndex(f.city,f.init.tick)===f.index?'available':'unknown');
 f.stand(address(f.city,10).id+':1',f.c.x,f.c.y);assert.equal((await x.search()).options[0].id,o.id);
 assert.deepEqual(f.totals(),before);
 const cmd={type:'produce',op:'buy',city:f.city,index:f.index,item:f.item,price:f.price,request:'market-typed-original-buy'};
 const bought=await f.get(cmd);assert.equal(bought.http,200);assert.equal(bought.me.basket[f.item],1);assert.deepEqual(f.totals(),[100-f.price,1]);
 assert.equal((await f.get(cmd)).replay,true);assert.deepEqual(f.totals(),[100-f.price,1]);
 f.revoke();assert.equal((await x.search()).ok,false);
 console.log(JSON.stringify({originalNationalMarketRows:252,originalHallRegions:63,declaredNativeSinglePortionMinimum:f.price,inventoryTotalUnknown:true,onePortionKnown:true,feesExplicitZero:true,bulkUnknown:true,deliveryUnknown:true,cartNoDuplicate:true,genericConfirmationBlocked:true,originalIsolatedDebitCount:1,originalReplayNoDuplicate:true,sourceReads:f.reads(),formalProductionWrites:0}));
});
test('real local Chromium native market scope, one portion, unknown bulk and delivery, no generic confirm',async t=>{
 const {createRequire}=await import('node:module'),{chromium}=createRequire(import.meta.url)('playwright'),{createChoicePreview}=await import('./xl-choice-01-preview-server.mjs');
 const f=await fixture(t),before=f.totals(),one=await f.make(),bulk=await f.make(2),delivery=await f.make(1,'delivery'),routes={one,bulk,delivery};
 const queries=Object.fromEntries(await Promise.all(Object.entries(routes).map(async([k,v])=>[k,(await v.query()).query])));
 const fixtureServer=createChoicePreview({focusedReader:async(path,q)=>{
  if(path==='/api/focus-market-scope')return one.router.readScope('shopping');
  const x=Object.entries(queries).find(([,v])=>v===q.query);if(!x)return {ok:false,authorizesWrite:false};
  const r=routes[x[0]].router;
  if(path==='/api/focus-market-search')return r.searchOptions(q);
  if(path==='/api/focus-market-validate')return r.validateSelection(q);
  return {ok:false,authorizesWrite:false};
 }});
 await new Promise(resolve=>fixtureServer.server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>fixtureServer.server.close(resolve)));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN??'/tmp/chromium',headless:true,args:['--no-sandbox']});t.after(()=>browser.close());
 const recorded=[];
 for(const width of [1280,390,320]){
  f.stand(address(f.city,10).id+':1',f.c.x,f.c.y);
  const p=await browser.newPage({viewport:{width,height:844}}),requests=[],errors=[];p.on('request',r=>requests.push([r.method(),new URL(r.url()).pathname]));p.on('pageerror',e=>errors.push(String(e)));
  await p.goto('http://127.0.0.1:'+fixtureServer.server.address().port+'/');await p.getByRole('region',{name:'检索结果'}).waitFor();
  await p.evaluate(async queries=>{
   const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);const {mountChoicePanel}=await import('/xl-choice-01-panel.mjs');
   const read=async(path,q,opts={})=>(await fetch(path+'?q='+encodeURIComponent(JSON.stringify(q)),{signal:opts.signal,cache:'no-store'})).json();
   const c=mountChoicePanel(root,{storageKey:'isolated-native-market-browser',initialQueries:{shopping:queries.one},api:{readScope:()=>read('/api/focus-market-scope',{}),searchOptions:(q,o)=>read('/api/focus-market-search',q,o),validateSelection:q=>read('/api/focus-market-validate',q)}});
   // This fixture uses existing generic query switching control, not a new
   // market screen or fake native catalogue; query keys are exact baskets.
   const selector=document.createElement('div');for(const [kind,query] of Object.entries(queries)){const b=document.createElement('button');b.textContent='原市场 '+kind;b.onclick=()=>c.configure({query});selector.append(b)}root.before(selector);
   await c.search();
  },queries);
  const results=p.getByRole('region',{name:'检索结果'});await results.getByText(/至少一份已核（总库存未知）/).waitFor();assert.match(await results.innerText(),new RegExp('本范围最低总价：'+f.price));assert.match(await results.innerText(),/非全商店、配送或虚拟目录最低/);
  await results.getByRole('button',{name:'选择',exact:true}).first().click();await p.getByRole('button',{name:'重新核验价格与资格'}).click();
  assert(await p.getByRole('button',{name:'确认并交给原业务入口'}).isDisabled());
  await p.getByRole('button',{name:'原市场 bulk'}).click();await p.getByRole('button',{name:'检索当前范围'}).click();
  await results.getByText(/本范围最低总价：未知/).waitFor();assert.match(await results.innerText(),/没有整篮购买或消费配送接口/);
  await p.getByRole('button',{name:'原市场 delivery'}).click();await p.getByRole('button',{name:'检索当前范围'}).click();
  await results.getByText(/原无消费者配送原报价接口/).waitFor();assert.match(await results.innerText(),/本范围最低总价：未知/);
  assert.deepEqual(errors,[]);assert(requests.every(([method])=>method==='GET'));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));recorded.push({width,gets:requests.filter(([,url])=>url.startsWith('/api/focus-market')).length});await p.close();
 }
 assert.deepEqual(f.totals(),before);console.log(JSON.stringify({actualChromium:browser.version(),recorded,genericConfirmationDisabled:true,allGET:true,originalDebitCount:0}));
});
