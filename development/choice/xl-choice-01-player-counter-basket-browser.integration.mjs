// Exact A32 public identity and actual isolated original Worker; existing
// G panel structured counter input, no browser purchase or movement.
import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';import path from 'node:path';
import {fixture,B} from './xl-choice-01-original-counter-fixture.mjs';
import {playerCounterFixture} from './xl-choice-01-player-counter-basket-fixture.mjs';
import {createChoicePublicDirectory,choiceDirectoryAuthority as D} from './xl-choice-01-public-directory.mjs';
import {createChoicePreview} from './xl-choice-01-preview-server.mjs';
import {basketQuery} from './xl-choice-01-basket.mjs';import {choiceReadAuthority as C} from './xl-choice-01-core.mjs';
const {chromium}=createRequire(import.meta.url)('playwright'),root=process.env.XL_MAP_A_DIRECTORY,archiveDirectory=process.env.XL_MAP_A_NEW_ARCHIVE_DIRECTORY;
if(!root||!archiveDirectory)throw Error('provide exact A32 source and archive');
const {openPublicRegistryArchive}=await import(pathToFileURL(path.resolve(root,'xl-map-02-a-registry-archive.mjs')).href),registry=openPublicRegistryArchive({directory:archiveDirectory,expectedArchiveDigest:'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772',maxCachedBlobs:8,maxCachedBytes:4*1024*1024});
assert.equal(registry.pin().registryDigest,'baf6128e58af88093a407b9948e7b3b1cd4a6fa31915c3ab5369bb6b5cc260fa');
const directory=createChoicePublicDirectory({getRegistry:()=>registry,maxDistricts:4},D),close=[],f=await fixture({after:x=>close.push(x)});
let browser,server;
try{
 await f.changePrice(B,24);const readers=new Map();
 const build=async({quantity,fulfillment})=>{
  if(!Number.isSafeInteger(quantity)||quantity<1||quantity>20||!['pickup','delivery'].includes(fulfillment))return null;
  const x=playerCounterFixture(f,directory,{quantity,fulfillment}),q=await basketQuery(x.basket);readers.set(q.queryKey,x);return {queryKey:q.queryKey,quantity,fulfillment};
 };
 const initial=await build({quantity:1,fulfillment:'pickup'}),scope=()=>readers.get(initial.queryKey).scope();
 const preview=createChoicePreview({focusedReader:async(p,q,signal)=>{
  if(p==='/api/focus-counter-build')return build(q);
  if(p==='/api/focus-counter-scope')return q.domain==='shopping'?scope():null;
  const reader=readers.get(q.query)?.reader;if(!reader||q.domain!=='shopping')return {ok:false,authorizesWrite:false};
  if(p==='/api/focus-counter-search')return reader.search({...q,signal},C);
  if(p==='/api/focus-counter-validate')return reader.validateSelection(q,C);
  return {ok:false,authorizesWrite:false};
 }});server=preview.server;await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN??chromium.executablePath(),headless:true,args:['--no-sandbox']});
 for(const viewport of [{width:1280,height:820},{width:390,height:844},{width:320,height:640}]){
 const page=await browser.newPage({viewport,hasTouch:viewport.width<500}),traffic=[],errors=[];
 page.on('request',r=>traffic.push([r.method(),r.url()]));page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.getByRole('region',{name:'检索结果'}).getByRole('article').first().waitFor();
 await page.evaluate(async initial=>{const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);const {mountChoicePanel}=await import('/xl-choice-01-panel.mjs');
  const read=async(path,q,opts={})=>{const r=await fetch(path+'?q='+encodeURIComponent(JSON.stringify(q)),{signal:opts.signal,cache:'no-store'});if(!r.ok)throw Error('read');return r.json()};
  mountChoicePanel(root,{storageKey:'isolated-counter-basket-a32',limit:1,initialQueries:{shopping:initial.queryKey},counterQuery:{build:q=>read('/api/focus-counter-build',q)},api:{
   readScope:domain=>read('/api/focus-counter-scope',{domain}),searchOptions:(q,opts)=>read('/api/focus-counter-search',q,opts),validateSelection:q=>read('/api/focus-counter-validate',q)}});
 },initial);
 const results=page.getByRole('region',{name:'检索结果'}),cards=results.getByRole('article'),search=()=>page.getByRole('button',{name:'检索当前范围'}).click();
 assert(await page.getByText('原食品柜台简餐 · 原单份规格（未提供克重）').count());
 await search();await cards.first().waitFor();assert.equal(await cards.count(),1);assert.match(await results.innerText(),/本范围最低总价：18 联邦币/);
 await page.getByRole('button',{name:'加载下一页'}).click();await cards.nth(1).waitFor();const expensive=cards.filter({hasText:B});assert.equal(await expensive.count(),1);assert.match(await expensive.innerText(),/单价 24/);
 await expensive.getByRole('button',{name:'选择',exact:true}).click();await page.getByRole('button',{name:'重新核验价格与资格'}).click();await page.getByText('已核验报价；原逐行原子结算能力未接入，禁止提交').waitFor();
 assert(await page.getByRole('button',{name:'确认并交给原业务入口'}).isDisabled());assert.equal(f.debits().length,0);
 await page.getByLabel('数量（份）').fill('2');await search();await results.getByText(/本范围最低总价：未知/).waitFor();await cards.first().getByText(/原柜台仅支持单份现有交易/).waitFor();assert.match(await cards.first().innerText(),/× 2/);
 await page.getByLabel('数量（份）').fill('1');await page.getByLabel('履约方式',{exact:true}).selectOption('delivery');await search();await cards.first().getByText(/原无消费者配送原报价接口/).waitFor();assert.match(await cards.first().innerText(),/配送费（联邦币）\s+未知/);
 await page.getByLabel('履约方式',{exact:true}).selectOption('pickup');await search();await results.getByText(/本范围最低总价：18 联邦币/).waitFor();
 const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.equal(layout.width,layout.scroll);
 assert(traffic.every(x=>x[0]==='GET'));assert.equal(f.debits().length,0);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({browser:browser.version(),viewport,layout,actualOriginalCounterScope:true,currentRegistryDigest:registry.pin().registryDigest,exactSkuQuantityUi:true,knownScopeMinimum:18,selectedNonLowest:24,quantity2Unsupported:true,deliveryUnknown:true,genericCommitBlocked:true,traffic:traffic.length,actualDebitCount:0}));await page.close();
 }
}finally{await browser?.close();if(server)await new Promise(r=>server.close(r));for(const fn of close)fn()}
