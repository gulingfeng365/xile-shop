import test from 'node:test';import assert from 'node:assert/strict';
import {readSplitPreview,splitPreviewQuery} from './xl-choice-01-split-preview.mjs';
import {choiceRecoveryAuthority as R,persistedSplitPlanDigest,createOriginalSplitRecoveryReader} from './xl-choice-01-split-recovery.mjs';
import {createExactBasketCommitBridge,exactBasketCommitAuthority as A,exactBasketCommitProtocol as P} from './xl-choice-01-exact-basket.mjs';
import {createSplitInteraction} from './xl-choice-01-split-interaction.mjs';
// Explicit synthetic persisted original-owner contract. No G storage and
// no actual persistent plan writer/consumer merchant exists in production.
export async function recoveryFixture(){
 const result=await readSplitPreview({query:splitPreviewQuery}),proposal=result.proposals[0],oldScope=proposal.scope,reference='opaque-original-fixture-reference',budget=40;
 const bridge=createExactBasketCommitBridge({
  readCurrentQuote:async({scope,query,id})=>({authorized:true,scope,query,option:{...proposal.orders.find(o=>o.id===id),scope,availability:'available'}}),
  readOriginalCommitCapability:async q=>({authorityVerified:true,protocol:P,atomicLineDigestCheck:true,atomicSourceVersionCheck:true,originalIdempotency:true,scope:q.scope,quoteDigest:q.quoteDigest,lineDigest:q.lineDigest,ownerKey:'fixture-'+q.id,capabilityRevision:'1',originalRequestId:'request-'+q.id}),
  commitWithOriginalOwner:async()=>{throw Error('recovery must never write')}
 },A),requests=[];
 for(const o of proposal.orders){const p=await bridge.prepareExactBasket({domain:'shopping',scope:oldScope,query:o.query,id:o.id,version:o.version},A);assert(p.readyToConfirm);requests.push({orderId:o.id,review:p.review})}
 let scope={...oldScope,worldVersion:2,worldMs:200},offline=false,wrong=false,unknown=false,successor=false,foreign=false,tampered=false,duplicate=false,planReads=0,outcomeReads=0;
 const planDigest=await persistedSplitPlanDigest(proposal,R,{budget});assert(planDigest);
 const owner=createOriginalSplitRecoveryReader({readOriginalPlanReference:async({scope,reference:ref})=>{
  planReads++;if(offline)throw Error('offline');if(ref!==reference)return null;
  return {authorityVerified:true,completeIntentScope:true,noUntrackedSuccessor:!successor,scope,reference,proposal:{...structuredClone(proposal),...(tampered?{totalCost:999}:{})},planDigest,budget,requests:structuredClone(requests)};
 },readOriginalOrderOutcome:async p=>{
  outcomeReads++;const review=requests.find(x=>x.orderId===p.orderId).review;
  if(p.orderId==='B'||duplicate)return {...p,authorityVerified:true,status:'accepted',protocol:P,total:review.total,receipt:'original-receipt-B',...(wrong?{lineDigest:'bad'}:{}),...(foreign?{scope:{...p.scope,actorScope:'other'}}:{})};
  return {...p,authorityVerified:true,status:unknown?'pending':'not-submitted',definitivelyNoCommit:!unknown,noPendingRequest:!unknown};
 }},R);
 const api={readScope:async()=>scope,readRecoveredSplit:q=>owner.readRecoveredSplit(q,R),readPlan:async()=>{throw Error('only explicit residual test should call')},prepareExactBasket:async()=>{throw Error('old quote must not prepare')},confirmExactBasketSelection:async()=>{throw Error('old plan must not write')}};
 return {result,proposal,reference,budget,requests,owner,api,current:()=>scope,changeRole:()=>scope={...scope,actorScope:'different-role'},offline:x=>offline=x,wrong:x=>wrong=x,unknown:x=>unknown=x,successor:x=>successor=x,foreign:x=>foreign=x,tampered:x=>tampered=x,duplicate:x=>duplicate=x,counts:()=>({planReads,outcomeReads})};
}
test('expired original quote recovery verifies original requestId/line+quote digest, committed and no-submission remainder independently',async()=>{
 const f=await recoveryFixture(),r=await f.api.readRecoveredSplit({scope:f.current(),reference:f.reference});
 assert(r.ok);assert.equal(r.unknown,false);assert.equal(r.confirmedTotal,17);assert.equal(r.budget,40);
 assert.deepEqual(r.outcomes.map(x=>[x.id,x.status]),[['B','committed'],['C','not-submitted']]);assert.deepEqual(r.remaining.map(x=>[x.sku,x.quantity]),[['milk',3]]);
 assert.equal(r.authorizesOrder,false);assert.equal(r.authorizesRetry,false);assert.equal(r.proposal.route.status,'historical-unverified');
 assert(!JSON.stringify(r).includes('originalRequestId'));assert(!JSON.stringify(r).includes('quoteDigest'));assert(!JSON.stringify(r).includes('lineDigest'));
 assert.equal((await f.api.readRecoveredSplit({scope:f.current(),reference:'forged'})).ok,false);
 f.changeRole();assert.equal((await f.api.readRecoveredSplit({scope:f.current(),reference:f.reference})).ok,false);
});
test('unavailable owner, forged plan, untracked successor, wrong exact original receipt and duplicated receipt fail closed',async()=>{
 const f=await recoveryFixture(),read=()=>f.api.readRecoveredSplit({scope:f.current(),reference:f.reference});
 f.offline(true);assert.equal((await read()).ok,false);f.offline(false);
 f.tampered(true);assert.equal((await read()).ok,false);f.tampered(false);
 f.successor(true);assert.equal((await read()).ok,false);f.successor(false);
 f.wrong(true);assert((await read()).unknown);f.wrong(false);
 f.foreign(true);assert((await read()).unknown);f.foreign(false);
 f.duplicate(true);const dup=await read();assert(dup.unknown);assert.equal(dup.confirmedTotal,0);f.duplicate(false);
 f.unknown(true);const p=await read();assert.equal(p.outcomes[1].status,'pending');assert(p.unknown);
});
test('fresh page blocks original intent until authorized restore; no remount storage authority; explicit remaining with cumulative budget and prior ref',async()=>{
 const f=await recoveryFixture(),calls=[],c=createSplitInteraction({initialQuery:splitPreviewQuery,recoveryReference:f.reference,api:{...f.api,readPlan:async q=>{calls.push(q);return {ok:true,scope:f.current(),authorizesOrder:false,priorRecoveryReference:q.priorRecoveryReference,proposals:[]}}}});
 assert.equal(await c.search(),false);assert.equal(calls.length,0);
 f.offline(true);assert.equal(await c.restoreOriginal(),false);assert(c.getState().recoveryPending);assert.equal(await c.search(),false);f.offline(false);
 assert(await c.restoreOriginal());assert.equal(c.getState().restored,true);assert.equal(c.canReview('C'),false);assert.equal(await c.confirm('C'),false);
 assert.equal(c.getState().budget,40);assert.deepEqual(c.remaining().map(x=>[x.sku,x.quantity]),[['milk',3]]);
 await c.searchRemaining();assert.equal(calls.length,1);assert.deepEqual(calls[0].query.lines.map(x=>[x.sku,x.quantity]),[['milk',3]]);assert.equal(calls[0].priorRecoveryReference,f.reference);assert.equal(c.getState().alreadyCommittedCost,17);
 assert.equal(await c.search({query:splitPreviewQuery}),false);assert.equal(calls.length,1);
});
test('pending restored original outcome locks all confirmation and residual; role change disallows residual even after valid restore',async()=>{
 const f=await recoveryFixture(),calls=[],c=createSplitInteraction({initialQuery:splitPreviewQuery,recoveryReference:f.reference,api:{...f.api,readPlan:async q=>{calls.push(q);return {ok:true,scope:f.current(),authorizesOrder:false,priorRecoveryReference:q.priorRecoveryReference,proposals:[]}}}});
 f.unknown(true);await c.restoreOriginal();assert.equal(c.getState().orders[1].status,'pending');assert.equal(await c.searchRemaining(),false);assert.equal(await c.confirm('C'),false);
 f.unknown(false);await c.restoreOriginal();f.changeRole();assert.equal(await c.searchRemaining(),false);assert.equal(calls.length,0);assert.equal(c.getState().selected,null);assert.equal(c.getState().orders.length,0);
});
test('malicious residual source cannot return whole original basket or lose original predecessor binding',async()=>{
 const f=await recoveryFixture(),c=createSplitInteraction({initialQuery:splitPreviewQuery,recoveryReference:f.reference,api:{...f.api,readPlan:async()=>({...f.result,scope:f.current(),priorRecoveryReference:f.reference})}});
 await c.restoreOriginal();assert.equal(await c.searchRemaining(),false);assert.equal(c.getState().result,null);assert.equal(c.select(0),false);assert.equal(c.getState().alreadyCommittedCost,17);
});
