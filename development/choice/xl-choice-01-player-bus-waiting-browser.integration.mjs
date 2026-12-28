// Real local Chromium, actual original paid-owner SQLite fixture and exact
// original five-line static survey. One current wait; no G wait/quote POST.
import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {createServer} from 'node:http';
import {playerBusWaitingFixture} from './xl-choice-01-player-bus-waiting-fixture.mjs';
import {playerBusWaitingQuery} from './xl-choice-01-player-bus-waiting.mjs';
import {createChoicePreview} from './xl-choice-01-preview-server.mjs';
import {choiceReadAuthority as C} from './xl-choice-01-core.mjs';
const {chromium}=createRequire(import.meta.url)('playwright'),close=[],f=await playerBusWaitingFixture({after:x=>close.push(x)});
await f.door();const before=f.totals(),oldOffers=f.count('bus_wait_offer'),transportPosts=[];
const preview=createChoicePreview({focusedReader:async(p,q,signal)=>{
 if(p==='/api/focus-paid-wait-receipt')return f.api.readPaidWaitingReceipt(q);
 if(q.domain!=='transport')return {ok:false,authorizesWrite:false};
 if(p==='/api/focus-paid-wait-scope')return f.scope();
 if(p==='/api/focus-paid-wait-search')return f.adapter.reader.search({...q,signal},C);
 if(p==='/api/focus-paid-wait-validate')return f.adapter.reader.validateSelection(q,C);
 if(p==='/api/focus-paid-wait-prepare')return f.api.preparePaidWaitingSelection(q);
 return {ok:false,authorizesWrite:false};
}});
const server=createServer(async(req,res)=>{
 if(req.method==='GET'){preview.server.emit('request',req,res);return}
 if(req.method!=='POST'||req.url!=='/api/isolated-original-paid-wait-confirm'){res.writeHead(405);res.end();return}
 try{
  const chunks=[];for await(const chunk of req){chunks.push(chunk);if(chunks.reduce((a,x)=>a+x.length,0)>16000)throw Error('oversized')}
  const q=JSON.parse(Buffer.concat(chunks).toString('utf8'));transportPosts.push(q);
  const r=await f.api.confirmPaidWaitingSelection(q);res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(r));
 }catch{res.writeHead(200,{'content-type':'application/json','content-length':'100'});res.flushHeaders();res.write('{"status":');setTimeout(()=>res.destroy(),50)}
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
   const write=async q=>{const r=await fetch('/api/isolated-original-paid-wait-confirm',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(q)});if(!r.ok)throw Error('paid owner response');return r.json()};
   mountChoicePanel(root,{storageKey:'isolated-native-player-paid-wait',limit:10,initialQueries:{transport:initial},api:{readScope:domain=>read('/api/focus-paid-wait-scope',{domain}),searchOptions:(q,opts)=>read('/api/focus-paid-wait-search',q,opts),validateSelection:q=>read('/api/focus-paid-wait-validate',q),
    preparePaidWaitingSelection:q=>read('/api/focus-paid-wait-prepare',q),confirmPaidWaitingSelection:write,readPaidWaitingReceipt:q=>read('/api/focus-paid-wait-receipt',q)}});
  },playerBusWaitingQuery);
  await page.getByRole('button',{name:'出行',exact:true}).click();const result=page.getByRole('region',{name:'检索结果'}),cards=result.getByRole('article'),search=()=>page.getByRole('button',{name:'检索当前范围'}).click();
  await search();await result.getByText(/本范围最低总价：未知/).waitFor();assert.equal(await cards.count(),5);
  const active=cards.filter({has:page.getByRole('heading',{name:/杏花北苑 6 路/})}),alternative=cards.filter({has:page.getByRole('heading',{name:/杏花北苑 1 路/})});
  assert.equal(await active.count(),1);assert.match(await active.innerText(),new RegExp('总费用（联邦币）\\s+'+(i===2?3:2)));assert.match(await active.innerText(),/耗时（毫秒）\s+未知/);
  assert.match(await alternative.innerText(),/总费用（联邦币）\s+未知/);assert.match(await alternative.innerText(),/原同起终站单段静态地图来源/);
  await alternative.getByRole('button',{name:'选择',exact:true}).click();assert(await page.getByRole('button',{name:'重新核验价格与资格'}).isDisabled());assert(await page.getByRole('button',{name:'确认并交给原业务入口'}).isDisabled());assert.equal((await f.state()).route,f.route);
  await active.getByRole('button',{name:'选择',exact:true}).click();await page.getByRole('button',{name:'重新核验价格与资格'}).click();await page.getByText('原当前候车票价及座位门控已核，请自行确认交给原票务').waitFor();assert(await page.getByRole('button',{name:'确认并交给原业务入口'}).isEnabled());assert.equal(f.count('bus_wait_offer'),oldOffers+(i===2?1:0));assert.equal(transportPosts.length,0);
  if(i===1){
   await f.fare(3);await page.getByRole('button',{name:'确认并交给原业务入口'}).click();await page.getByText(/确认条件已变化/).waitFor();assert.equal(transportPosts.length,0);assert.deepEqual(f.totals(),before);
   await search();await active.getByText(/原当前候车尚无可核原明确报价/).waitFor();assert.equal(f.count('bus_wait_offer'),oldOffers);
   // Explicit original owner quote transition occurs outside G.
   await f.explicitQuote();await search();await active.getByText(/原等待意图对应的单段票价/).waitFor();assert.match(await active.innerText(),/总费用（联邦币）\s+3/);
  }
  if(i===2){
   f.loseNextReply();f.time(f.base+2080);await page.getByRole('button',{name:'确认并交给原业务入口'}).click();await page.getByText(/原业务结果未知/).waitFor();assert.equal(transportPosts.length,1);assert.deepEqual(f.totals(),[97,3,1,1,2,1]);
   await page.getByRole('button',{name:'仅查询原车票回执（不重提）'}).click();await page.getByText(/原业务回执已核实/).waitFor();assert.equal(transportPosts.length,1);assert.equal(f.attempts.length,1);
   await search();await result.getByText(/原已出票／正在乘车或待出站/).waitFor();assert.equal(await cards.count(),0);
   const replay=await f.ticket(f.newToken,f.attempts[0].body);assert(replay.ok&&replay.replay);assert.deepEqual(f.totals(),[97,3,1,1,2,1]);
  }
  const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.equal(layout.width,layout.scroll);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({browser:browser.version(),viewport,layout,actualOriginalPairSurveyDigest:f.source.sourceDigest,staticOriginalAlternatives:4,currentQuotedRoutes:i===2?0:1,actualApplicationPosts:traffic.filter(x=>x[0]==='POST').length,actualTransportPosts:transportPosts.length,currentGatePrice:i===0?2:3,priceChangeRejectedWithoutPost:i===1,explicitOriginalQuoteExternal:i===1,originalTicketCount:f.count('bus_ticket'),originalReadOnlyReceiptRecovery:i===2,originalNextTripProtected:i===2,actualFarePaid:i===2?3:0,actualFareOrEtaForStaticAlternatives:false,formalProductionWrites:0}));
  await page.close();
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));for(const fn of close)fn()}
