// Actual shared original native Worker role and A registry, same G panel.
// Only an explicit original housing CAS may write inside this local fixture.
import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {createServer} from 'node:http';import {pathToFileURL} from 'node:url';import path from 'node:path';
import {createChoicePublicDirectory,choiceDirectoryAuthority as D} from './xl-choice-01-public-directory.mjs';
import {createNativeHousingPublicMapReader,nativeHousingMapAuthority as M} from './xl-choice-01-native-housing-map.mjs';
import {unifiedPlayerFixture,A,B} from './xl-choice-01-unified-player-fixture.mjs';
import {createChoicePreview} from './xl-choice-01-preview-server.mjs';
const {chromium}=createRequire(import.meta.url)('playwright'),root=process.env.XL_MAP_A_DIRECTORY,dir=process.env.XL_MAP_A_NEW_ARCHIVE_DIRECTORY;
if(!root||!dir)throw Error('provide exact A public reader and A32 archive');
const {openPublicRegistryArchive}=await import(pathToFileURL(path.resolve(root,'xl-map-02-a-registry-archive.mjs')).href);
const registry=openPublicRegistryArchive({directory:dir,expectedArchiveDigest:'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772'});
const directory=createChoicePublicDirectory({getRegistry:()=>registry,maxDistricts:4},D),mapReader=createNativeHousingPublicMapReader({getRegistry:()=>registry},M),close=[];
const f=await unifiedPlayerFixture({after:x=>close.push(x)},{directory,mapReader}),posts=[],scopes=[];
const preview=createChoicePreview({focusedReader:async(p,q,signal)=>{
 if(p==='/api/focus-unified-build')return f.build(q);
 if(p==='/api/focus-unified-scope'){const s=await f.router.readScope(q.domain,{regionId:q.regionId??null,signal});if(s.actorScope)scopes.push({domain:q.domain,...s});return s}
 if(p==='/api/focus-unified-search')return f.router.searchOptions(q,{signal});
 if(p==='/api/focus-unified-validate')return f.router.validateSelection(q,{signal});
 if(p==='/api/focus-unified-details')return f.router.getOptionDetails(q,{signal});
 if(p==='/api/focus-unified-housing-prepare')return f.router.prepareNativeHousingSelection(q);
 if(p==='/api/focus-unified-housing-receipt')return f.router.readNativeHousingReceipt(q);
 return {ok:false,authorizesWrite:false};
}});
const server=createServer(async(req,res)=>{
 if(req.method==='GET'){preview.server.emit('request',req,res);return}
 if(req.method!=='POST'||req.url!=='/api/isolated-unified-native-housing-confirm'){res.writeHead(405);res.end();return}
 try{const parts=[];for await(const chunk of req){parts.push(chunk);if(parts.reduce((a,x)=>a+x.length,0)>16000)throw Error('size')}
  const q=JSON.parse(Buffer.concat(parts).toString('utf8'));posts.push(q);const r=await f.router.confirmNativeHousingSelection(q);res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(r));
 }catch{res.destroy()}
});
let browser;
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN??chromium.executablePath(),headless:true,args:['--no-sandbox']});
 for(const [i,viewport] of [{width:1280,height:820},{width:390,height:844},{width:320,height:640}].entries()){
  const page=await browser.newPage({viewport,hasTouch:viewport.width<500}),traffic=[],errors=[];
  page.on('request',r=>traffic.push([r.method(),r.url()]));page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.getByRole('region',{name:'检索结果'}).getByRole('article').first().waitFor();
  await page.evaluate(async initial=>{const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);const {mountChoicePanel}=await import('/xl-choice-01-panel.mjs');
   const read=async(path,q,opts={})=>{const r=await fetch(path+'?q='+encodeURIComponent(JSON.stringify(q)),{signal:opts.signal,cache:'no-store'});if(!r.ok)throw Error('read');return r.json()};
   const write=async q=>{const r=await fetch('/api/isolated-unified-native-housing-confirm',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(q)});if(!r.ok)throw Error('native original owner');return r.json()};
   mountChoicePanel(root,{storageKey:'one-isolated-native-role-all-domains',limit:100,initialQueries:{shopping:initial.queryKey,jobs:'全部',housing:'租房',transport:'原当前候车单段'},counterQuery:{build:q=>read('/api/focus-unified-build',q)},api:{
    readScope:(domain,opts)=>read('/api/focus-unified-scope',{domain,regionId:opts?.regionId},opts),searchOptions:(q,opts)=>read('/api/focus-unified-search',q,opts),getOptionDetails:q=>read('/api/focus-unified-details',q),validateSelection:q=>read('/api/focus-unified-validate',q),
    prepareNativeHousingSelection:q=>read('/api/focus-unified-housing-prepare',q),confirmNativeHousingSelection:write,readNativeHousingReceipt:q=>read('/api/focus-unified-housing-receipt',q)}});
  },f.initial);
  const result=page.getByRole('region',{name:'检索结果'}),cards=result.getByRole('article'),search=()=>page.getByRole('button',{name:'检索当前范围'}).click();
  await search();await result.getByText(/本范围最低总价：18/).waitFor();assert.equal(await cards.count(),2);
  const expensive=cards.filter({hasText:B});assert.match(await expensive.innerText(),/单价 40/);await expensive.getByRole('button',{name:'选择',exact:true}).click();await page.getByRole('button',{name:'重新核验价格与资格'}).click();await page.getByText('已核验报价；原逐行原子结算能力未接入，禁止提交').waitFor();assert(await page.getByRole('button',{name:'确认并交给原业务入口'}).isDisabled());
  await page.getByRole('button',{name:'求职',exact:true}).click();await search();await result.getByText(/本范围最高已核工资：12/).waitFor();assert.equal(await cards.count(),60);const job=cards.filter({has:page.getByRole('heading',{name:/面包房 · 店员/})});await job.getByRole('button',{name:'选择',exact:true}).click();await page.getByRole('button',{name:'重新核验价格与资格'}).click();await page.getByText('已重新核验；本预览不提供交易或申请').waitFor();assert(await page.getByRole('button',{name:'确认并交给原业务入口'}).isDisabled());
  await page.getByRole('button',{name:'出行',exact:true}).click();await search();await page.getByText(/尚未核验本人原正式票务角色/).waitFor();assert.equal(await cards.count(),0);assert.equal(f.counts().transportBinding,0);
  await page.getByRole('button',{name:'租购住房',exact:true}).click();await search();await result.getByText(/本范围最低总价：54/).waitFor();assert.equal(await cards.count(),30);const unit=cards.filter({has:page.getByRole('heading',{name:/房源 14$/})});await unit.getByRole('button',{name:'选择',exact:true}).click();await page.getByRole('button',{name:'重新核验价格与资格'}).click();await page.getByText('原租购价格与权利已核，请自行确认交给原原子交易').waitFor();assert.equal(posts.length,0);assert.equal(f.debits().length,0);
  if(i===2){
   await page.getByRole('button',{name:'确认并交给原业务入口'}).click();await page.getByText(/原业务已确认/).waitFor();assert.equal(posts.length,1);assert.equal(f.debits().length,1);assert.equal(f.debits()[0].delta,-66);assert.equal(f.balance(f.buyer),34);
   await page.getByRole('button',{name:'购物',exact:true}).click();await search();await result.getByText(/本范围最低总价：18/).waitFor();assert.match(await expensive.innerText(),/不可用/);assert.match(await expensive.innerText(),/原当前账户、资金或体力条件不符/);
   await page.getByRole('button',{name:'租购住房',exact:true}).click();await search();await page.getByText(/本人原租约仍有效/).waitFor();assert.equal(await cards.count(),0);
  }
  const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.equal(layout.width,layout.scroll);assert.deepEqual(errors,[]);assert.equal(new Set(scopes.map(s=>s.actorScope)).size,1);assert.equal(new Set(scopes.map(s=>s.epochId)).size,1);
  console.log(JSON.stringify({browser:browser.version(),viewport,layout,actualSharedNativeRole:true,actualSameARegistry:registry.pin().registryDigest,actualShoppingOptions:2,actualJobsOptions:60,actualHousingOptions:30,formalTransitDenied:true,nativeTransportOwnerCalls:0,actualApplicationPosts:traffic.filter(x=>x[0]==='POST').length,actualOriginalDebits:f.debits().length,sharedOriginalBalance:f.balance(f.buyer),postRentShoppingBudgetChanged:i===2,actualOriginalPositionUnchanged:f.originId()===A,formalProductionWrites:0}));
  await page.close();
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));for(const fn of close)fn()}
