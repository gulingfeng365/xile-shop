// Real Chromium + local existing UI + explicitly synthetic ORIGINAL owner
// capability contract. No production endpoints, real payments, or credentials.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {createChoicePreview} from './xl-choice-01-preview-server.mjs';
import {readSplitPreview,splitPreviewQuery} from './xl-choice-01-split-preview.mjs';
import {choiceRecoveryAuthority as R,persistedSplitPlanDigest,createOriginalSplitRecoveryReader} from './xl-choice-01-split-recovery.mjs';
import {createExactBasketCommitBridge,exactBasketCommitAuthority as A,exactBasketCommitProtocol as P} from './xl-choice-01-exact-basket.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const preview=createChoicePreview();await new Promise(r=>preview.server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+preview.server.address().port;
const result=await readSplitPreview({query:splitPreviewQuery}),proposal=result.proposals[0],scope=result.scope;
const commits=new Map(),reviews=new Map(),calls={prepare:0,post:0,owner:0,receipt:0},seen=[];
const bridge=createExactBasketCommitBridge({
 readCurrentQuote:async({scope,query,id})=>{const o=proposal.orders.find(x=>x.id===id);return {authorized:true,scope,query,option:{...o,scope,availability:'available'}}},
 readOriginalCommitCapability:async q=>({authorityVerified:true,protocol:P,atomicLineDigestCheck:true,atomicSourceVersionCheck:true,originalIdempotency:true,scope:q.scope,quoteDigest:q.quoteDigest,lineDigest:q.lineDigest,ownerKey:'synthetic-'+q.id,capabilityRevision:'1',originalRequestId:'request-'+q.id}),
 commitWithOriginalOwner:async q=>{calls.owner++;const previous=commits.get(q.originalRequestId);if(previous)return {...previous,status:'replay'};const r={status:'accepted',protocol:P,originalRequestId:q.originalRequestId,lineDigest:q.lineDigest,quoteDigest:q.quoteDigest,total:q.total,receipt:'synthetic-receipt-'+q.id};commits.set(q.originalRequestId,r);return r},
 readOriginalReceipt:async q=>{calls.receipt++;return commits.get(q.originalRequestId)}
},A);
let currentScope=scope,recoveryOffline=false;
const persistedRef='opaque-isolated-original-plan-ref',budget=40,planDigest=await persistedSplitPlanDigest(proposal,R,{budget});
const recovery=createOriginalSplitRecoveryReader({readOriginalPlanReference:async({scope,reference})=>{
 if(recoveryOffline)throw Error('original owner offline');if(reference!==persistedRef)return null;
 return {authorityVerified:true,completeIntentScope:true,noUntrackedSuccessor:true,scope,reference,proposal,budget,planDigest,requests:proposal.orders.map(o=>({orderId:o.id,review:reviews.get(o.id)??null}))}
},readOriginalOrderOutcome:async proof=>{
 const r=proof.originalRequestId?commits.get(proof.originalRequestId):null;
 return r?{...proof,...r,authorityVerified:true}:{...proof,authorityVerified:true,status:'not-submitted',definitivelyNoCommit:true,noPendingRequest:true,neverIssuedRequest:proof.originalRequestId===null};
}},R);
let dropResponse=false;const reloadRecovery=process.env.XL_CHOICE_RECOVERY_RELOAD==='1',rawSocketDrop=process.env.XL_CHOICE_RAW_SOCKET_DROP==='1';
const server=createServer(async(req,res)=>{
 const headers={'content-type':'application/json','access-control-allow-origin':origin,'access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'content-type','cache-control':'no-store'};
 const send=(status,v)=>{res.writeHead(status,headers);res.end(JSON.stringify(v))};
 try{
  if(req.headers.origin!==origin)return send(403,{ok:false});
  if(req.method==='OPTIONS'){res.writeHead(204,headers);res.end();return}
  const u=new URL(req.url,'http://127.0.0.1');seen.push([req.method,u.pathname]);
  if(req.method==='GET'&&u.pathname==='/scope')return send(200,currentScope);
  if(req.method==='GET'&&u.pathname==='/prepare'){calls.prepare++;const q=JSON.parse(u.searchParams.get('q')),p=await bridge.prepareExactBasket(q,A);if(p.readyToConfirm)reviews.set(q.id,p.review);return send(200,p)}
  if(req.method==='GET'&&u.pathname==='/recover-plan')return send(200,await recovery.readRecoveredSplit(JSON.parse(u.searchParams.get('q')),R));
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
 const mount=async(ref=null)=>{await page.goto(origin+'/'+(ref?'?originalPlanRef='+encodeURIComponent(ref):''));await page.getByRole('region',{name:'检索结果'}).getByRole('article').first().waitFor();
 await page.evaluate(async({owner,query})=>{
  // Same original shopping panel, replace only the detached preview mount's
  // injected owner adapters with the isolated test HTTP capabilities.
  const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);
  const {mountChoicePanel}=await import('/xl-choice-01-panel.mjs');
  const get=async(base,path,q)=>{const r=await fetch(base+path+(q?'?q='+encodeURIComponent(JSON.stringify(q)):''),{cache:'no-store'});if(!r.ok)throw Error('read failed');return r.json()};
  const post=async q=>{const r=await fetch(owner+'/confirm',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(q)});if(!r.ok)throw Error('confirm failed');return r.json()};
  mountChoicePanel(root,{storageKey:'explicit-browser-qa',api:{readScope:domain=>get('','/api/scope',{domain}),searchOptions:q=>get('','/api/search',q),validateSelection:q=>get('','/api/validate',q)},initialQueries:{shopping:'city-commodity:6'},split:{initialQuery:query,recoveryReference:new URL(location.href).searchParams.get('originalPlanRef'),api:{readRecoveredSplit:q=>get(owner,'/recover-plan',q),readPlan:q=>get('','/api/split-preview',q),readScope:()=>get(owner,'/scope'),prepareExactBasket:q=>get(owner,'/prepare',q),confirmExactBasketSelection:post,readExactBasketReceipt:q=>get(owner,'/receipt',q)}}});
 },{owner,query:splitPreviewQuery});};
 await mount();
 const split=page.getByRole('region',{name:'跨商家自主选择'});
 const select=async()=>{await page.locator('#choice-split-budget').fill('40');await split.getByRole('button',{name:'读取拆单方案'}).click();await split.getByText('本查询严格最低：38 联邦币',{exact:false}).waitFor();await split.getByRole('button',{name:'自主选择此方案'}).first().click()};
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
  if(reloadRecovery){
   const posted=calls.post,ownerCalls=calls.owner;
   // Browser navigation/restart uses ONLY opaque original ref, not reviews,
   // quantities, receipt claims or role identity from local storage.
   currentScope={...scope,worldVersion:2,worldMs:200};await mount(persistedRef);
   const restore=split.getByRole('button',{name:'只读恢复原计划和回执'}),search=split.getByRole('button',{name:'读取拆单方案'});
   assert(await search.isDisabled());recoveryOffline=true;await restore.click();await split.getByText('原计划或原角色未核实；禁止重提或另购').waitFor();assert(await search.isDisabled());assert.equal(calls.post,posted);
   recoveryOffline=false;await restore.click();await merchant.getByText('原订单回执已确认（非收到货）').waitFor();
   assert.match(await selected.innerText(),/原已确认订单金额：17 联邦币；剩余预算：23 联邦币/);assert.match(await selected.innerText(),/未核实提交：milk/);assert(await confirm.isDisabled());
   // A genuinely new browser document with a different original role cannot
   // recover even a valid ref. Forged original reference also fails closed.
   currentScope={...currentScope,actorScope:'different-role'};await mount(persistedRef);await restore.click();await split.getByText('原计划或原角色未核实；禁止重提或另购').waitFor();assert.equal(await selected.getByRole('article').count(),0);assert(await search.isDisabled());
   currentScope={...scope,worldVersion:2,worldMs:200};await mount('forged-reference');await restore.click();await split.getByText('原计划或原角色未核实；禁止重提或另购').waitFor();assert.equal(await selected.getByRole('article').count(),0);
   await mount(persistedRef);await restore.click();await merchant.getByText('原订单回执已确认（非收到货）').waitFor();await selected.getByRole('button',{name:'本人仅检索剩余数量'}).click();await selected.getByText('以前已确认 1 个独立原订单',{exact:false}).waitFor();
   const residual=requests.filter(x=>x[1].includes('/api/split-preview')).at(-1),q=JSON.parse(new URL(residual[1]).searchParams.get('q'));
   assert.deepEqual(q.query.lines.map(l=>[l.sku,l.quantity]),[['milk',3]]);assert.equal(q.priorRecoveryReference,persistedRef);
   assert.equal(calls.post,posted);assert.equal(calls.owner,ownerCalls);assert.equal(commits.size,1);
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify({browserVersion:browser.version(),reloadRecovery:true,expiredWorldMs:200,ownerPostsBeforeAndAfter:posted,originalCommits:commits.size,verified:'opaque ref only; offline locked; other role/forged denied; confirmed 17 and budget remainder23; explicit milk-only search no new POST'}));
  }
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
