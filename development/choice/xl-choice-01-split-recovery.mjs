import {basketQuery} from './xl-choice-01-basket.mjs';
import {exactBasketCommitAuthority,exactBasketCommitProtocol,verifyOriginalBasketReview} from './xl-choice-01-exact-basket.mjs';
// NO G persistent storage, no order creation. The original authorized owner
// retains the original plan reference and exact merchant request proofs.
// A receipt lookup is legal even after quote expiry; never commits anything.
export const choiceRecoveryAuthority=Symbol('original persisted plan and receipt owners');
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b)=>['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a?.[k]===b?.[k]);
const validScope=s=>key(s?.epochId)&&key(s.regionId)&&key(s.actorScope)&&nat(s.worldVersion)&&nat(s.worldMs);
const logical=(current,previous)=>validScope(current)&&validScope(previous)&&['epochId','regionId','actorScope'].every(k=>current[k]===previous[k])&&current.worldVersion>=previous.worldVersion&&current.worldMs>=previous.worldMs;
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const deny=code=>({ok:false,code,authorizesOrder:false,authorizesRetry:false});
const lineKey=l=>JSON.stringify([l.sku,l.specificationId]);
export async function persistedSplitPlanDigest(proposal,authority,{budget=null}={}){
 if(authority!==choiceRecoveryAuthority||!(budget===null||nat(budget))||!validScope(proposal?.scope)||proposal.authorizesOrder!==false||proposal.atomicMultiMerchantCheckout!==false||proposal.eachRequiresIndependentOriginalConfirmation!==true||
    !Array.isArray(proposal.orders)||proposal.orders.length<1||proposal.orders.length>32||!Array.isArray(proposal.requestedLines)||!nat(proposal.totalCost))return null;
 try{
  const mode=proposal.orders[0]?.fulfillment;if(!['pickup','delivery'].includes(mode))return null;
  const q=await basketQuery({fulfillment:mode,lines:proposal.requestedLines});
  if(!q||q.queryKey!==proposal.query||q.lines.length!==proposal.requestedLines.length)return null;
  const quantity=new Map(q.lines.map(l=>[lineKey(l),l.quantity])),seen=new Set(),sellers=new Set(),rows=[];let total=0;
  for(const o of proposal.orders){
   if(!key(o.id)||!key(o.sellerId)||!key(o.version)||!key(o.source)||!key(o.label)||seen.has(o.id)||sellers.has(o.sellerId)||o.fulfillment!==mode||!Array.isArray(o.orderLines)||!nat(o.expiresAt)||o.expiresAt<=proposal.scope.worldMs)return null;
   seen.add(o.id);sellers.add(o.sellerId);
   const sub=await basketQuery({fulfillment:mode,lines:o.orderLines});if(!sub||sub.queryKey!==o.query||sub.lines.length!==o.orderLines.length)return null;
   const sort=o.orderLines.map(l=>[l.sku,l.specificationId,l.quantity,l.unitPrice]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);let goods=0;
   for(const l of o.orderLines){
    const k=lineKey(l),n=quantity.get(k);if(!key(l.name)||!(l.specificationLabel===null||typeof l.specificationLabel==='string'&&l.specificationLabel.length<=500)||!nat(l.unitPrice)||l.unitPrice<1||!nat(l.quantity)||!nat(n)||l.quantity>n)return null;
    quantity.set(k,n-l.quantity);goods+=l.unitPrice*l.quantity;
   }
   const m=o.metrics;if(!nat(goods)||m?.goodsSubtotal!==goods||!['totalCost','deliveryFee','taxCost','mandatoryFees'].every(k=>nat(m[k]))||mode==='pickup'&&m.deliveryFee!==0||m.totalCost!==goods+m.deliveryFee+m.taxCost+m.mandatoryFees)return null;
   total+=m.totalCost;if(!nat(total))return null;
   rows.push([o.id,o.sellerId,o.version,o.query,o.source,o.label,o.fulfillment,o.expiresAt,sort,o.orderLines.map(l=>[l.sku,l.name,l.specificationLabel]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0),goods,m.deliveryFee,m.taxCost,m.mandatoryFees,m.totalCost]);
  }
  if(total!==proposal.totalCost||[...quantity.values()].some(n=>n!==0))return null;
  const p=proposal.scope;
  return hash([[p.epochId,p.worldVersion,p.worldMs,p.regionId,p.actorScope,p.motionMs??null,p.clockRevision??null],q.queryKey,q.lines,total,budget,rows]);
 }catch{return null}
}
export function createOriginalSplitRecoveryReader({readOriginalPlanReference,readOriginalOrderOutcome}={},authority){
 if(authority!==choiceRecoveryAuthority||typeof readOriginalPlanReference!=='function'||typeof readOriginalOrderOutcome!=='function')throw Error('original persisted plan and receipt owners required');
 return Object.freeze({
  async readRecoveredSplit({scope,reference}={},auth){
   if(auth!==authority||!validScope(scope)||!key(reference))return deny('unverified-original-reference');
   try{
    const data=await readOriginalPlanReference({scope,reference});
    if(data?.authorityVerified!==true||data.completeIntentScope!==true||data.noUntrackedSuccessor!==true||data.reference!==reference||!same(scope,data.scope)||!logical(scope,data.proposal?.scope)||
       !(data.budget===null||nat(data.budget))||!Array.isArray(data.requests)||data.requests.length!==data.proposal?.orders?.length)return deny('original-plan-unverified');
    const proposal=data.proposal,digest=await persistedSplitPlanDigest(proposal,authority,{budget:data.budget});
    if(!digest||digest!==data.planDigest||new Set(data.requests.map(x=>x?.orderId)).size!==proposal.orders.length)return deny('original-plan-digest-mismatch');
    const outcomes=[],receipts=new Map(),requestIds=new Set();
    for(const order of proposal.orders){
     const request=data.requests.find(x=>x?.orderId===order.id);
     if(!request||!Object.hasOwn(request,'review'))return deny('original-request-missing');
     const review=request.review;
     if(review!==null){
      const verified=await verifyOriginalBasketReview({scope:proposal.scope,query:order.query,option:{...order,availability:'available'},review},exactBasketCommitAuthority);
      if(!verified||requestIds.has(review.originalRequestId))return deny('original-request-digest-mismatch');
      requestIds.add(review.originalRequestId);
     }
     const proof={scope,reference,planDigest:digest,orderId:order.id,version:order.version,
      originalRequestId:review?.originalRequestId??null,lineDigest:review?.lineDigest??null,quoteDigest:review?.quoteDigest??null};
     let r;try{r=await readOriginalOrderOutcome(proof)}catch{}
     const matches=r?.authorityVerified===true&&same(r.scope,scope)&&['reference','planDigest','orderId','version','originalRequestId','lineDigest','quoteDigest'].every(k=>r[k]===proof[k]);
     let status='unknown',receipt=null;
     if(matches){
      if(review&&['accepted','replay'].includes(r.status)&&r.protocol===exactBasketCommitProtocol&&key(r.receipt)&&r.total===order.metrics.totalCost){status='committed';receipt=r.receipt;if(!receipts.has(receipt))receipts.set(receipt,[]);receipts.get(receipt).push(order.id)}
      else if(r.status==='pending')status='pending';
      else if(['not-submitted','declined'].includes(r.status)&&r.definitivelyNoCommit===true&&r.noPendingRequest===true&&(review!==null||r.neverIssuedRequest===true))status=r.status;
     }
     // No review/request secret is copied to the UI; only exact original
     // owner reference can refresh the complete current proof later.
     outcomes.push({id:order.id,status,receipt});
    }
    for(const o of outcomes)if(o.receipt&&receipts.get(o.receipt).length!==1){o.status='unknown';o.receipt=null}
    const committed=new Map();let confirmedTotal=0;
    for(const o of outcomes.filter(x=>x.status==='committed')){
     const order=proposal.orders.find(x=>x.id===o.id);confirmedTotal+=order.metrics.totalCost;
     for(const l of order.orderLines)committed.set(lineKey(l),(committed.get(lineKey(l))??0)+l.quantity);
    }
    const remaining=proposal.requestedLines.map(l=>({sku:l.sku,specificationId:l.specificationId,quantity:l.quantity-(committed.get(lineKey(l))??0)})).filter(l=>l.quantity>0);
    const unknown=outcomes.some(o=>['unknown','pending'].includes(o.status));
    // return only explicitly projected plan fields already displayed before;
    // never owner raw request objects, proof tokens, or arbitrary metadata.
    const safeProposal={scope:Object.fromEntries(['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].filter(k=>proposal.scope[k]!==undefined).map(k=>[k,proposal.scope[k]])),query:proposal.query,requestedLines:proposal.requestedLines.map(l=>({sku:l.sku,specificationId:l.specificationId,quantity:l.quantity})),
     totalCost:proposal.totalCost,route:{status:'historical-unverified',metres:null,verifiedFullTrip:false},orders:proposal.orders.map(o=>({
      id:o.id,sellerId:o.sellerId,version:o.version,query:o.query,source:o.source,label:o.label,fulfillment:o.fulfillment,expiresAt:o.expiresAt,orderLines:o.orderLines.map(l=>({sku:l.sku,specificationId:l.specificationId,quantity:l.quantity,name:l.name,specificationLabel:l.specificationLabel,unitPrice:l.unitPrice,availableStock:null})),
      metrics:{totalCost:o.metrics.totalCost,goodsSubtotal:o.metrics.goodsSubtotal,deliveryFee:o.metrics.deliveryFee,taxCost:o.metrics.taxCost,mandatoryFees:o.metrics.mandatoryFees}})),
     authorizesOrder:false,atomicMultiMerchantCheckout:false,eachRequiresIndependentOriginalConfirmation:true};
    return {ok:true,reference,scope,planDigest:digest,proposal:safeProposal,budget:data.budget,outcomes,remaining,confirmedTotal,
     unknown,allCommitted:outcomes.every(o=>o.status==='committed'),authorizesOrder:false,authorizesRetry:false};
   }catch{return deny('original-recovery-unavailable')}
  }
 });
}
