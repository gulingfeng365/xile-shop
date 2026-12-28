import test from 'node:test';import assert from 'node:assert/strict';
import {createChoicePreview} from './xl-choice-01-preview-server.mjs';
import {readSplitPreview,splitPreviewQuery} from './xl-choice-01-split-preview.mjs';
import {createSplitInteraction} from './xl-choice-01-split-interaction.mjs';
import {mountChoicePanel} from './xl-choice-01-panel.mjs';
import {createExactBasketCommitBridge,exactBasketCommitAuthority as A,exactBasketCommitProtocol as P} from './xl-choice-01-exact-basket.mjs';
const clone=x=>structuredClone(x);
async function setup(){
 const result=await readSplitPreview({query:splitPreviewQuery}),scope=result.scope,proposal=result.proposals[0],calls=[],searches=[],commits=new Map();
 let stale=null,lost=null;
 // Explicit synthetic merchant capabilities/commit/receipt contract. The
 // actual production merchant exact atomic owner has NOT been implemented.
 const bridge=createExactBasketCommitBridge({
  readCurrentQuote:async({scope,query,id})=>{const o=proposal.orders.find(x=>x.id===id);return {authorized:true,scope,query,option:{...o,availability:'available',scope,version:stale===id?'changed':o.version}}},
  readOriginalCommitCapability:async q=>({authorityVerified:true,protocol:P,atomicLineDigestCheck:true,atomicSourceVersionCheck:true,originalIdempotency:true,scope:q.scope,quoteDigest:q.quoteDigest,lineDigest:q.lineDigest,ownerKey:'synthetic-'+q.id,capabilityRevision:'1',originalRequestId:'request-'+q.id}),
  commitWithOriginalOwner:async q=>{calls.push(q.id);const value={status:'accepted',protocol:P,originalRequestId:q.originalRequestId,lineDigest:q.lineDigest,quoteDigest:q.quoteDigest,total:q.total,receipt:'synthetic-receipt-'+q.id};commits.set(q.id,value);if(lost===q.id)throw Error('lost');return value},
  readOriginalReceipt:async q=>[...commits.values()].find(x=>x.originalRequestId===q.originalRequestId)
 },A);
 const api={readPlan:async q=>{searches.push(clone(q.query));if(q.query.lines.length===1)return {ok:true,authorizesOrder:false,proposals:[],sourceComplete:false};return result},
  readScope:async()=>scope,prepareExactBasket:q=>bridge.prepareExactBasket(q,A),confirmExactBasketSelection:q=>bridge.confirmExactBasketSelection(q,A),readExactBasketReceipt:q=>bridge.readExactBasketReceipt(q,A)};
 const c=createSplitInteraction({api,initialQuery:splitPreviewQuery});
 return {c,result,proposal,scope,calls,searches,stale:id=>stale=id,lost:id=>lost=id};
}
test('explicit independent reviews and commit, stale second order retains user choice; only active search of uncommitted remainder',async()=>{
 const f=await setup(),c=f.c;await c.search({budget:40});assert(c.select(0));
 assert.equal(c.canConfirm('B'),false);await c.confirm('B');assert.deepEqual(f.calls,[]);
 assert(c.canReview('B'));await c.review('B');assert(c.canConfirm('B'));await c.confirm('B');assert.deepEqual(f.calls,['B']);
 await c.review('C');f.stale('C');await c.confirm('C');assert.deepEqual(f.calls,['B']);assert.equal(c.getState().selected.orders[1].id,'C');assert.equal(c.getState().orders[1].status,'declined');
 assert.equal(await c.search({query:splitPreviewQuery}),false);assert.equal(c.select(1),false);assert.equal(f.searches.length,1);
 assert.deepEqual(c.remaining().map(x=>[x.sku,x.quantity]),[['milk',3]]);await c.searchRemaining();assert.equal(f.searches.length,2);
 assert.deepEqual(f.searches[1].lines.map(x=>[x.sku,x.quantity]),[['milk',3]]);assert.equal(c.getState().alreadyCommittedCost,17);assert.equal(c.getState().history.length,1);
 assert.equal(await c.search({query:splitPreviewQuery}),false);
});
test('unknown owner response blocks remaining, duplicate submit or replacement; explicit read original receipt enables remainder',async()=>{
 const f=await setup(),c=f.c;await c.search();c.select(0);await c.review('B');f.lost('B');await c.confirm('B');
 assert.equal(c.getState().orders[0].status,'unknown');assert.equal(await c.searchRemaining(),false);assert.equal(c.select(1),false);assert.equal(await c.confirm('B'),false);
 assert.deepEqual(f.calls,['B']);await c.recover('B');assert.equal(c.getState().orders[0].status,'committed');assert.deepEqual(f.calls,['B']);
 await c.searchRemaining();assert.deepEqual(f.searches[1].lines.map(x=>[x.sku,x.quantity]),[['milk',3]]);
});
test('budget and missing current pickup authority disable review; stale source preserves chosen plan without submitting',async()=>{
 const f=await setup(),c=f.c;await c.search({budget:37});c.select(0);assert.equal(c.canReview('B'),false);
 await c.search({budget:38});c.select(0);assert(c.canReview('B'));await c.review('B');f.stale('B');await c.confirm('B');assert.deepEqual(f.calls,[]);
 assert.equal(c.getState().selected.orders[0].id,'B');assert.equal(c.getState().orders[0].status,'declined');
 const pickup=clone(f.result);pickup.proposals[0].route.status='verified-current';
 const x=createSplitInteraction({initialQuery:splitPreviewQuery,api:{readPlan:async()=>pickup,readScope:async()=>f.scope,prepareExactBasket:async()=>{throw Error('never')},confirmExactBasketSelection:async()=>{throw Error('never')}}});
 await x.search();x.select(0);assert.equal(x.canReview('B'),false);
});
class Element{
 constructor(doc,tag){this.ownerDocument=doc;this.tagName=tag;this.children=[];this.attrs={};this.dataset={};this.listeners={};this.textContent='';this.value='';this.disabled=false}
 setAttribute(k,v){this.attrs[k]=String(v);if(k==='id')this.id=String(v)}
 append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x}addEventListener(k,f){this.listeners[k]=f}
 querySelectorAll(sel){return this.children.flatMap(c=>[...(sel==='[data-choice-focus]'&&c.dataset.choiceFocus?[c]:[]),...c.querySelectorAll(sel)])}
 focus(){this.ownerDocument.activeElement=this}async click(){if(!this.disabled)await this.listeners.click?.({preventDefault(){}})}
 allText(){return [this.textContent,...this.children.map(c=>c.allText())].join(' ')}
}
test('existing HTTP preview + shopping mount renders split comparison, budget & independent disabled confirmations; no write route',async t=>{
 const f=createChoicePreview();await new Promise(r=>f.server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>f.server.close(r)));
 const url='http://127.0.0.1:'+f.server.address().port,read=async(path,q)=>{const r=await fetch(url+path+'?q='+encodeURIComponent(JSON.stringify(q)));assert.equal(r.status,200);return r.json()};
 assert.equal((await fetch(url+'/api/split-preview',{method:'POST'})).status,405);assert.equal((await fetch(url+'/api/split-confirm')).status,404);
 for(const p of ['/xl-choice-01-split-panel.mjs','/xl-choice-01-split-interaction.mjs'])assert.equal((await fetch(url+p)).status,200);
 const doc={createElement(tag){return new Element(this,tag)},activeElement:null},root=new Element(doc,'main');
 const api={readScope:domain=>read('/api/scope',{domain}),searchOptions:q=>read('/api/search',q),getOptionDetails:q=>read('/api/details',q),validateSelection:q=>read('/api/validate',q)};
 const c=mountChoicePanel(root,{api,storageKey:'split-isolated-preview',initialQueries:{shopping:'city-commodity:6'},split:{initialQuery:splitPreviewQuery,api:{readPlan:q=>read('/api/split-preview',q)}}});
 const button=k=>root.querySelectorAll('[data-choice-focus]').find(x=>x.dataset.choiceFocus===k);
 await button('split-search').click();assert.match(root.allText(),/本查询严格最低：38 联邦币/);assert.match(root.allText(),/各商家独立配送报价/);
 await button('split-select-0').click();assert.equal(button('split-review-B').disabled,true);assert.equal(button('split-confirm-B').disabled,true);assert.equal(button('split-confirm-C').disabled,true);
 assert.match(root.allText(),/无整体原子结算/);assert.match(root.allText(),/未核实提交/);
 await button('domain-jobs').click();assert.equal(button('split-search'),undefined);await button('domain-shopping').click();assert(button('split-confirm-B'));assert.equal(c.split.getState().selected.orders[0].id,'B');
});
test('explicit cancel after independent review clears original review and prevents submit',async()=>{
 const f=await setup(),c=f.c;await c.search();c.select(0);await c.review('B');assert(c.canConfirm('B'));
 assert(c.cancelReview('B'));assert.equal(c.getState().orders[0].status,'not-submitted');assert.equal(c.getState().orders[0].review,null);
 assert.equal(c.canConfirm('B'),false);assert.equal(await c.confirm('B'),false);assert.deepEqual(f.calls,[]);
 await c.review('B');assert(c.canConfirm('B'));
});
