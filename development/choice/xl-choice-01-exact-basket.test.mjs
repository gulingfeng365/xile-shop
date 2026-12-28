import test from 'node:test';import assert from 'node:assert/strict';
import {createExactBasketCommitBridge,exactBasketCommitAuthority as A,exactBasketCommitProtocol as protocol} from './xl-choice-01-exact-basket.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
import {createChoiceInteraction} from './xl-choice-01-interaction.mjs';
const scope={epochId:'fixture',worldVersion:4,worldMs:100,regionId:'fixture-virtual',actorScope:'opaque-role'};
const query='basket:fixture';
const first={sku:'apples',specificationId:'four-pack',name:'apples',specificationLabel:'four pieces',quantity:2,unitPrice:15,availableStock:null};
const second={sku:'soap',specificationId:'500ml',name:'soap',specificationLabel:'500 ml',quantity:3,unitPrice:12,availableStock:null};
const make=(lines=[first,second],version='r1')=>({id:'store',version,source:'fixture-original-store',label:'fixture store',scope,updatedAt:90,expiresAt:200,
 availability:'available',fulfillment:'virtual-inventory',orderLines:structuredClone(lines),metrics:{goodsSubtotal:66,totalCost:66,deliveryFee:null,taxCost:0,mandatoryFees:0}});
const input={domain:'shopping',scope,id:'store',query,version:'r1'};
function fakeExistingOwner({installed=true}={}){
 let current=make(),atomicCurrent=null,responseLost=false,capRevision='cap-r1',writes=0,commitCalls=0;
 const receipts=new Map();
 const read=async()=>({authorized:true,scope,query,option:current});
 const capability=async q=>installed?{authorityVerified:true,protocol,scope:q.scope,quoteDigest:q.quoteDigest,lineDigest:q.lineDigest,
  atomicLineDigestCheck:true,atomicSourceVersionCheck:true,originalIdempotency:true,ownerKey:'existing-owner',capabilityRevision:capRevision,originalRequestId:'orig-fixture-request'}:null;
 // Synthetic existing-owner capability test ONLY: no actual checkout, ledger
 // or bank code in this test. The original live checkout lacks this protocol.
 const commit=async p=>{
  commitCalls++;
  const old=receipts.get(p.originalRequestId);if(old)return {...old,status:'replay'};
  if(atomicCurrent&&!atomicCurrent(p))return {status:'declined',originalRequestId:p.originalRequestId,reason:'atomic-lines-changed'};
  writes++;const result={status:'accepted',protocol,originalRequestId:p.originalRequestId,lineDigest:p.lineDigest,quoteDigest:p.quoteDigest,total:p.total,receipt:'owner-receipt'};
  receipts.set(p.originalRequestId,result);
  if(responseLost)throw Error('fixture response after commit lost');
  return result
 };
 const bridge=createExactBasketCommitBridge({readCurrentQuote:read,readOriginalCommitCapability:capability,commitWithOriginalOwner:commit,readOriginalReceipt:async ({originalRequestId})=>receipts.get(originalRequestId)},A);
 return {bridge,get writes(){return writes},get commitCalls(){return commitCalls},setCurrent:x=>{current=x},setAtomic:x=>{atomicCurrent=x},
  setResponseLost:x=>{responseLost=x},disable:()=>{installed=false},changeCap:()=>{capRevision='cap-r2'},read};
}
test('no original atomic capability: prepare and confirm fail closed, no legacy call',async()=>{
 const f=fakeExistingOwner({installed:false});
 const p=await f.bridge.prepareExactBasket(input,A);assert.equal(p.readyToConfirm,false);assert.equal(p.reason,'original-owner-exact-atomic-commit-unavailable');assert.equal(f.commitCalls,0);
 const wrong=await f.bridge.confirmExactBasketSelection({...input,review:{scope}},A);assert.equal(wrong.status,'owner-declined');assert.equal(f.commitCalls,0);
});
test('equal-total line price swap and cached source version change both require fresh review; scope change blocked',async()=>{
 const f=fakeExistingOwner(),r=await f.bridge.prepareExactBasket(input,A);assert(r.readyToConfirm);
 // 2*18 + 3*10 = 66, as with 2*15 + 3*12. Even a broken source
 // retaining r1 cannot hide this change from the exact line digest.
 f.setCurrent(make([{...first,unitPrice:18},{...second,unitPrice:10}]));
 const denied=await f.bridge.confirmExactBasketSelection({...input,review:r.review},A);assert.equal(denied.reason,'quote-lines-changed-or-unverified');assert.equal(f.commitCalls,0);
 f.setCurrent(make([first,second],'r2'));
 assert.equal((await f.bridge.confirmExactBasketSelection({...input,review:r.review},A)).status,'owner-declined');assert.equal(f.commitCalls,0);
 f.setCurrent(make());
 assert.equal((await f.bridge.confirmExactBasketSelection({...input,scope:{...scope,actorScope:'other'},review:r.review},A)).reason,'review-scope-changed');
 f.changeCap();assert.equal((await f.bridge.confirmExactBasketSelection({...input,review:r.review},A)).reason,'original-owner-exact-atomic-commit-unavailable');
 assert.equal(f.writes,0);
});
test('owner must enforce exact lines inside atomic action; declined race or accepted original receipt, response loss not retried',async()=>{
 const denied=fakeExistingOwner(),review=(await denied.bridge.prepareExactBasket(input,A)).review;
 // Simulated owner atomic comparison changes AFTER the adapter fresh read.
 denied.setAtomic(()=>false);
 const fail=await denied.bridge.confirmExactBasketSelection({...input,review},A);assert.equal(fail.status,'owner-declined');assert.equal(denied.writes,0);assert.equal(denied.commitCalls,1);
 const f=fakeExistingOwner(),p=(await f.bridge.prepareExactBasket(input,A)).review;
 f.setResponseLost(true);
 const result=await f.bridge.confirmExactBasketSelection({...input,review:p},A);assert.equal(result.status,'owner-unknown');assert.equal(f.writes,1);assert.equal(f.commitCalls,1);
 // No automatic retry. A deliberate same original request is resolved by the
 // hypothetical owner idempotency contract, not a new receipt/parallel ledger.
 f.setCurrent(make([first,second],'r2'));
 const replay=await f.bridge.readExactBasketReceipt({scope,review:p},A);assert.equal(replay.status,'owner-confirmed');assert.equal(replay.replay,true);assert.equal(f.writes,1);assert.equal(f.commitCalls,1);
});
test('G general basket cannot fall back to legacy shownTotal callback; explicit exact handshake and confirmation only',async()=>{
 const f=fakeExistingOwner(),read=f.read;
 const choice=createChoiceReader({readSnapshot:async()=>{const r=await read();return {authorized:true,scope,query,complete:true,version:'v1',options:[r.option]}},readCurrentOption:read},choiceReadAuthority);
 let legacy=0,exact=0;
 const common={readScope:async()=>scope,searchOptions:q=>choice.search(q,choiceReadAuthority),validateSelection:q=>choice.validateSelection(q,choiceReadAuthority),confirmSelection:async()=>{legacy++;return {status:'owner-confirmed',receipt:'wrong-fallback'}}};
 const noBridge=createChoiceInteraction({api:common,storageKey:'role',initialQueries:{shopping:query}});
 await noBridge.search();noBridge.select('store');await noBridge.validate();assert.equal(noBridge.getState().canConfirm,false);await noBridge.confirm();assert.equal(legacy,0);
 const api={...common,prepareExactBasket:q=>f.bridge.prepareExactBasket(q,A),confirmExactBasketSelection:q=>{exact++;return f.bridge.confirmExactBasketSelection(q,A)}};
 const c=createChoiceInteraction({api,storageKey:'role',initialQueries:{shopping:query}});
 await c.search();c.select('store');await c.validate();assert(c.getState().canConfirm);await c.confirm();assert(c.getState().confirmed);
 assert.equal(exact,1);assert.equal(legacy,0);assert.equal(f.writes,1);await c.confirm();assert.equal(exact,1);
});
test('G unknown result can only explicitly read exact original receipt, even after quote changed; no repeat commit',async()=>{
 const f=fakeExistingOwner(),read=f.read;f.setResponseLost(true);
 const choice=createChoiceReader({readSnapshot:async()=>{const r=await read();return {authorized:true,scope,query,complete:true,version:'v1',options:[r.option]}},readCurrentOption:read},choiceReadAuthority);
 const c=createChoiceInteraction({api:{readScope:async()=>scope,searchOptions:q=>choice.search(q,choiceReadAuthority),validateSelection:q=>choice.validateSelection(q,choiceReadAuthority),
 prepareExactBasket:q=>f.bridge.prepareExactBasket(q,A),confirmExactBasketSelection:q=>f.bridge.confirmExactBasketSelection(q,A),readExactBasketReceipt:q=>f.bridge.readExactBasketReceipt(q,A)},storageKey:'role',initialQueries:{shopping:query}});
 await c.search();c.select('store');await c.validate();await c.confirm();assert(c.getState().uncertainOutcome&&c.getState().canRecoverReceipt);assert.equal(f.commitCalls,1);
 await c.confirm();assert.equal(f.commitCalls,1);
 f.setCurrent(make([first,second],'r2'));await c.recoverExactReceipt();assert(c.getState().confirmed);assert.equal(c.getState().uncertainOutcome,false);assert.equal(f.commitCalls,1);assert.equal(f.writes,1);
});
