// Real Chromium + local existing UI + explicitly synthetic ORIGINAL owner
// capability contract. No production endpoints, real payments, or credentials.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {createChoicePreview} from './xl-choice-01-preview-server.mjs';
import {readSplitPreview,splitPreviewQuery} from './xl-choice-01-split-preview.mjs';
import {createExactBasketCommitBridge,exactBasketCommitAuthority as A,exactBasketCommitProtocol as P} from './xl-choice-01-exact-basket.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const preview=createChoicePreview();await new Promise(r=>preview.server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+preview.server.address().port;
const result=await readSplitPreview({query:splitPreviewQuery}),proposal=result.proposals[0],scope=result.scope;
const commits=new Map(),calls={prepare:0,post:0,owner:0,receipt:0},seen=[];
const bridge=createExactBasketCommitBridge({
 readCurrentQuote:async({scope,query,id})=>{const o=proposal.orders.find(x=>x.id===id);return {authorized:true,scope,query,option:{...o,scope,availability:'available'}}},
 readOriginalCommitCapability:async q=>({authorityVerified:true,protocol:P,atomicLineDigestCheck:true,atomicSourceVersionCheck:true,originalIdempotency:true,scope:q.scope,quoteDigest:q.quoteDigest,lineDigest:q.lineDigest,ownerKey:'synthetic-'+q.id,capabilityRevision:'1',originalRequestId:'request-'+q.id}),
 commitWithOriginalOwner:async q=>{calls.owner++;const previous=commits.get(q.originalRequestId);if(previous)return {...previous,status:'replay'};const r={status:'accepted',protocol:P,originalRequestId:q.originalRequestId,lineDigest:q.lineDigest,quoteDigest:q.quoteDigest,total:q.total,receipt:'synthetic-receipt-'+q.id};commits.set(q.originalRequestId,r);return r},
 readOriginalReceipt:async q=>{calls.receipt++;return commits.get(q.originalRequestId)}
},A);
let dropResponse=false;const rawSocketDrop=process.env.XL_CHOICE_RAW_SOCKET_DROP==='1';
const server=createServer(async(req,res)=>{
 const headers={'content-type':'application/json','access-control-allow-origin':origin,'access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'content-type','cache-control':'no-store'};
 const send=(status,v)=>{res.writeHead(status,headers);res.end(JSON.stringify(v))};
 try{
  if(req.headers.origin!==origin)return send(403,{ok:false});
  if(req.method==='OPTIONS'){res.writeHead(204,headers);res.end();return}
  const u=new URL(req.url,'http://127.0.0.1');seen.push([req.method,u.pathname]);
  if(req.method==='GET'&&u.pathname==='/scope')return send(200,scope);
  if(req.method==='GET'&&u.pathname==='/prepare'){calls.prepare++;return send(200,await bridge.prepareExactBasket(JSON.parse(u.searchParams.get('q')),A))}
  if(req.method==='GET'&&u.pathname==='/receipt')return send(200,await bridge.readExactBasketReceipt(JSON.parse(u.searchParams.get('q')),A));
  if(req.method==='POST'&&u.pathname==='/confirm'){
   calls.post++;const chunks=[];let length=0;for await(const c of req){length+=c.length;if(length>20000)return send(400,{ok:false});chunks.push(c)}
   const r=await bridge.confirmExactBasketSelection(JSON.parse(Buffer.concat(chunks)),A);
   if(dropResponse){dropResponse=false;if(rawSocketDrop){res.destroy();return}res.writeHead(200,headers);res.write('{');setTimeout(()=>res.destroy(),30);return} // commit happened; response body lost after headers
   return send(200,r);
  }
  return send(404,{ok:false});
 }catch{return send(400,{ok:false})}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const owner='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN??chromium.executablePath(),headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true}),page=await context.newPage();
 const requests=[];page.on('request',r=>requests.push([r.method(),r.url()]));const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(origin+'/');await page.getByRole('region',{name:'检索结果'}).getByRole('article').first().waitFor();
 await page.evaluate(async({owner,query})=>{
  // Same original shopping panel, replace only the detached preview mount's
  // injected owner adapters with the isolated test HTTP capabilities.
  const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);
  const {mountChoicePanel}=await import('/xl-choice-01-panel.mjs');
  const get=async(base,path,q)=>{const r=await fetch(base+path+(q?'?q='+encodeURIComponent(JSON.stringify(q)):''),{cache:'no-store'});if(!r.ok)throw Error('read failed');return r.json()};
  const post=async q=>{const r=await fetch(owner+'/confirm',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(q)});if(!r.ok)throw Error('confirm failed');return r.json()};
  mountChoicePanel(root,{storageKey:'explicit-browser-qa',api:{readScope:domain=>get('','/api/scope',{domain}),searchOptions:q=>get('','/api/search',q),validateSelection:q=>get('','/api/validate',q)},initialQueries:{shopping:'city-commodity:6'},split:{initialQuery:query,api:{readPlan:q=>get('','/api/split-preview',q),readScope:()=>get(owner,'/scope'),prepareExactBasket:q=>get(owner,'/prepare',q),confirmExactBasketSelection:post,readExactBasketReceipt:q=>get(owner,'/receipt',q)}}});
 },{owner,query:splitPreviewQuery});
 const split=page.getByRole('region',{name:'跨商家自主选择'});
 const select=async()=>{await split.getByRole('button',{name:'读取拆单方案'}).click();await split.getByText('本查询严格最低：38 联邦币',{exact:false}).waitFor();await split.getByRole('button',{name:'自主选择此方案'}).first().click()};
 const selected=split.getByRole('region',{name:'独立商家确认与剩余'}),merchant=selected.getByRole('article').filter({hasText:'合成商家 B'});
 const review=merchant.getByRole('button',{name:'重新核验此商家'}),confirm=merchant.getByRole('button',{name:'本人确认此原订单'}),cancel=merchant.getByRole('button',{name:'取消本次确认'});
 await select();assert(await confirm.isDisabled());await review.click();await cancel.waitFor();assert(!await confirm.isDisabled());await cancel.click();assert(await confirm.isDisabled());assert.equal(calls.post,0);
 // Offline before owner call: no POST, previous chosen item stays stale.
 await review.click();await cancel.waitFor();await context.setOffline(true);await confirm.click();await merchant.getByText('已失效，需重新选择当前报价').waitFor();await context.setOffline(false);assert.equal(calls.post,0);
 await select();await review.click();await cancel.waitFor();
 // Explicit single POST commits original synthetic receipt, network response
 // dropped; UI must not retry and must permit ONLY read-only recovery.
 dropResponse=true;await confirm.click();
 if(rawSocketDrop){
  await merchant.getByText(/原订单回执已确认|结果未核，禁止重提/).waitFor();
  // Chromium may retransmit the same HTTP POST below the fetch/application
  // layer if the connection dies before headers. The original idempotency
  // key MUST make the repeated transport delivery one committed order.
  assert.equal(commits.size,1);assert.equal(requests.filter(x=>x[0]==='POST').length,1);assert(calls.post>=1&&calls.post<=2);
  console.log(JSON.stringify({browserVersion:browser.version(),rawSocketDrop:true,calls,browserFetchPosts:requests.filter(x=>x[0]==='POST').length,committed:commits.size,status:await merchant.innerText()}));
  await context.close();
 }else{
 await merchant.getByText('结果未核，禁止重提').waitFor();assert.equal(calls.post,1);assert.equal(calls.owner,1);assert.equal(commits.size,1);assert(await confirm.isDisabled());
 const cMerchant=selected.getByRole('article').filter({hasText:'合成商家 C'});assert(await cMerchant.getByRole('button',{name:'重新核验此商家'}).isDisabled());
 await merchant.getByRole('button',{name:'仅查询原回执'}).click();await merchant.getByText('原订单回执已确认（非收到货）').waitFor();
 assert.equal(calls.receipt,1);assert.equal(calls.post,1);assert.equal(calls.owner,1);assert.equal(commits.size,1);assert.match(await selected.innerText(),/未核实提交：milk/);
 await selected.getByRole('button',{name:'本人仅检索剩余数量'}).click();await selected.getByText('以前已确认 1 个独立原订单',{exact:false}).waitFor();assert.equal(calls.post,1);
 assert.deepEqual(errors,[]);assert.equal(seen.filter(x=>x[0]==='POST').length,1);assert.equal(requests.filter(x=>x[0]==='POST').length,1);
 console.log(JSON.stringify({browserVersion:browser.version(),viewport:{width:390,height:844},calls,requests:requests.length,committed:commits.size,verified:'explicit cancel/no POST; offline preconfirm/no POST; one explicit commit/lost reply; original receipt GET only; remaining by explicit user'}));
 await context.close();
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));await new Promise(r=>preview.server.close(r))}
