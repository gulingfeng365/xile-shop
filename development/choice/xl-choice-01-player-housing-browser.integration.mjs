// Actual A source-only registry + original Worker housing owner in isolated
// SQLite; the only POST is a dedicated local test host to original homeMarket.
import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {createServer} from 'node:http';import {pathToFileURL} from 'node:url';import path from 'node:path';
import {createNativeHousingPublicMapReader,nativeHousingMapAuthority as M} from './xl-choice-01-native-housing-map.mjs';
import {playerHousingFixture,districtId} from './xl-choice-01-player-housing-fixture.mjs';
import {createChoicePreview} from './xl-choice-01-preview-server.mjs';
import {choiceReadAuthority as C} from './xl-choice-01-core.mjs';
const {chromium}=createRequire(import.meta.url)('playwright'),root=process.env.XL_MAP_A_DIRECTORY,dir=process.env.XL_MAP_A_NEW_ARCHIVE_DIRECTORY;
if(!root||!dir)throw Error('provide exact A34 source and A32 archive');
const {openPublicRegistryArchive}=await import(pathToFileURL(path.resolve(root,'xl-map-02-a-registry-archive.mjs')).href);
const registry=openPublicRegistryArchive({directory:dir,expectedArchiveDigest:'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772'});
const mapReader=createNativeHousingPublicMapReader({getRegistry:()=>registry},M);assert.equal(registry.pin().registryDigest,'baf6128e58af88093a407b9948e7b3b1cd4a6fa31915c3ab5369bb6b5cc260fa');
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN??chromium.executablePath(),headless:true,args:['--no-sandbox']});
 for(const [i,viewport] of [{width:1280,height:820},{width:390,height:844},{width:320,height:640},{width:390,height:844}].entries()){
  const close=[],f=await playerHousingFixture({after:x=>close.push(x)},{mapReader,regionId:districtId});let server,page;
  try{
   const preview=createChoicePreview({focusedReader:async(p,q,signal)=>{
    if(p==='/api/focus-native-housing-receipt')return f.api.readNativeHousingReceipt(q);
    if(q.domain!=='housing')return {ok:false,authorizesWrite:false};
    if(p==='/api/focus-native-housing-scope')return f.refresh();
    if(p==='/api/focus-native-housing-search')return f.adapter.reader.search({...q,signal},C);
    if(p==='/api/focus-native-housing-validate')return f.adapter.reader.validateSelection(q,C);
    if(p==='/api/focus-native-housing-prepare')return f.api.prepareNativeHousingSelection(q);
    return {ok:false,authorizesWrite:false};
   }});
   const actualPosts=[];server=createServer(async(req,res)=>{
    if(req.method==='GET'){preview.server.emit('request',req,res);return}
    if(req.method!=='POST'||req.url!=='/api/isolated-original-homeMarket-confirm'){res.writeHead(405);res.end();return}
    try{
     const chunks=[];for await(const chunk of req){chunks.push(chunk);if(chunks.reduce((a,x)=>a+x.length,0)>16000)throw Error('oversized')}
     const q=JSON.parse(Buffer.concat(chunks).toString('utf8'));actualPosts.push(q);
     const r=await f.api.confirmNativeHousingSelection(q);res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(r));
    }catch{
     if(i===1){res.writeHead(200,{'content-type':'application/json','content-length':'100'});res.flushHeaders();res.write('{"status":');setTimeout(()=>res.destroy(),50)}
     else res.destroy(); // Before headers, Chromium may transport-retry.
    }
   });
   await new Promise(r=>server.listen(0,'127.0.0.1',r));
   page=await browser.newPage({viewport,hasTouch:viewport.width<500});const traffic=[],errors=[];
   page.on('request',r=>traffic.push([r.method(),r.url()]));page.on('pageerror',e=>errors.push(String(e)));
   await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.getByRole('region',{name:'检索结果'}).getByRole('article').first().waitFor();
   await page.evaluate(async initial=>{const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);const {mountChoicePanel}=await import('/xl-choice-01-panel.mjs');
    const read=async(path,q,opts={})=>{const r=await fetch(path+'?q='+encodeURIComponent(JSON.stringify(q)),{signal:opts.signal,cache:'no-store'});if(!r.ok)throw Error('read');return r.json()};
    const write=async q=>{const r=await fetch('/api/isolated-original-homeMarket-confirm',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(q)});if(!r.ok)throw Error('native owner response');return r.json()};
    mountChoicePanel(root,{storageKey:'isolated-native-housing-a32',limit:100,initialQueries:{housing:initial},api:{
     readScope:domain=>read('/api/focus-native-housing-scope',{domain}),searchOptions:(q,opts)=>read('/api/focus-native-housing-search',q,opts),validateSelection:q=>read('/api/focus-native-housing-validate',q),
     prepareNativeHousingSelection:q=>read('/api/focus-native-housing-prepare',q),confirmNativeHousingSelection:write,readNativeHousingReceipt:q=>read('/api/focus-native-housing-receipt',q)}});
   },i===1||i===3?'买房':'租房');
   await page.getByRole('button',{name:'租购住房',exact:true}).click();const result=page.getByRole('region',{name:'检索结果'}),cards=result.getByRole('article'),search=()=>page.getByRole('button',{name:'检索当前范围'}).click();
   await search();await result.getByText(new RegExp('本范围最低总价：'+(i===1||i===3?6480:54))).waitFor();assert.equal(await cards.count(),30);
   const unit=n=>cards.filter({has:page.getByRole('heading',{name:new RegExp('房源 '+n+'$')})});
   const choose=async n=>{const card=unit(n);assert.equal(await card.count(),1);assert.match(await card.innerText(),/使用面积（平方米）\s+未知/);await card.getByRole('button',{name:'选择',exact:true}).click();await page.getByRole('button',{name:'重新核验价格与资格'}).click();await page.getByText('原租购价格与权利已核，请自行确认交给原原子交易').waitFor();assert(await page.getByRole('button',{name:'确认并交给原业务入口'}).isEnabled())};
   await choose(14);assert.equal(actualPosts.length,0);assert.equal(f.debits(f.user).length,0);
   if(i===1||i===3)f.loseNextReply();if(i===2)f.beforeNativeSubmit(async()=>{for(let j=0;j<3;j++)await f.rentOrBuy(f.rivals[j],j+1)});
   await page.getByRole('button',{name:'确认并交给原业务入口'}).click();
   if(i===1){await page.getByText(/原业务结果未知/).waitFor();assert.equal(f.debits(f.user).length,1);await page.getByRole('button',{name:'仅查询原租购回执（不重提）'}).click();await page.getByText(/原业务回执已核实/).waitFor()}
   else if(i===3){
    const outcome=page.getByText(/原业务已确认|原业务结果未知/);await outcome.waitFor();
    if(await page.getByText(/原业务结果未知/).count()){await page.getByRole('button',{name:'仅查询原租购回执（不重提）'}).click();await page.getByText(/原业务回执已核实/).waitFor()}
    assert(actualPosts.length>=1&&actualPosts.length<=2);assert(actualPosts.every(x=>JSON.stringify(x)===JSON.stringify(actualPosts[0])));
   }
   else if(i===2){await page.getByText(/原业务拒绝/).waitFor();assert.equal(f.debits(f.user).length,0);assert.equal(actualPosts.length,1);await search();await result.getByText(/本范围最低总价：56/).waitFor();await choose(15);await page.getByRole('button',{name:'确认并交给原业务入口'}).click();await page.getByText(/原业务已确认/).waitFor()}
   else await page.getByText(/原业务已确认/).waitFor();
   assert.equal(f.debits(f.user).length,1);assert.equal(f.commands.filter(x=>x.status===200).length,1);if(i!==3)assert.equal(actualPosts.length,i===2?2:1);
   const last=f.commands.at(-1).body,account=f.balance(f.user);const replay=await f.http(f.user,last);assert.equal((await replay.json()).replay,true);assert.equal(f.balance(f.user),account);assert.equal(f.debits(f.user).length,1);
   await search();await result.getByText(i===1||i===3?/本人已有原产权/:/本人原租约仍有效/).waitFor();assert.equal(await cards.count(),0);
   const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.equal(layout.width,layout.scroll);assert.deepEqual(errors,[]);
   const state=await f.state(),me=state.state.people[f.user.id];assert.equal(i===1||i===3?me.homeTitle.unit:me.lease.unit,i===2?15:14);
   console.log(JSON.stringify({browser:browser.version(),viewport,layout,actualARegistryDigest:registry.pin().registryDigest,actualIsolatedOriginalWorker:true,scopeDistrict:districtId,operation:i===1||i===3?'buy':'rent',nativeMarketOptions:30,legalAreaKnown:false,userConfirmActions:i===2?2:1,applicationPostEvents:traffic.filter(x=>x[0]==='POST').length,browserTransportPosts:actualPosts.length,successfulOriginalReceipts:1,originalDebit:last.price,originalRequestReplayNoDuplicate:true,lostReplyRecoveredReadOnly:i===1,preHeaderTransportReplayScenario:i===3,changedPriceRejectedBeforeAlternate:i===2,existingRightsPreventReplacement:true,traffic:traffic.length,formalWrites:0}));
  }finally{await page?.close();if(server)await new Promise(r=>server.close(r));for(const f of close)f()}
 }
}finally{await browser?.close()}
