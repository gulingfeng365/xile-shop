// Private protocol for the ORIGINAL transaction owner to implement. This is
// not an atomic writer: without an owner that verifies the line digest and
// source version IN ITS ORIGINAL COMMIT, no payment callback is invoked.
export const exactBasketCommitProtocol='xl-choice-original-atomic-lines-v1';
export const exactBasketCommitAuthority=Symbol('original basket commit capability owner');
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const pos=x=>nat(x)&&x>0;
const same=(a,b)=>['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a?.[k]===b?.[k]);
const logical=(a,b)=>a&&b&&key(a.actorScope)&&['epochId','regionId','actorScope'].every(k=>a[k]===b[k])&&a.worldVersion>=b.worldVersion&&a.worldMs>=b.worldMs;
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const deny=reason=>({ok:false,readyToConfirm:false,status:'owner-declined',reason,authorizesWrite:false});
async function terms(scope,query,option){
 if(!key(scope?.epochId)||!key(scope.regionId)||!key(scope.actorScope)||!nat(scope.worldVersion)||!nat(scope.worldMs)||
    !key(query)||!key(option?.id)||!key(option.version)||!key(option.source)||option.availability!=='available'||
    !['pickup','delivery','virtual-inventory'].includes(option.fulfillment)||!Array.isArray(option.orderLines)||!option.orderLines.length||
    option.orderLines.length>20||!nat(option.expiresAt)||option.expiresAt<=scope.worldMs)return null;
 const lines=[];
 for(const l of option.orderLines){
  if(!key(l?.sku)||!key(l.specificationId)||!pos(l.quantity)||l.quantity>20||!pos(l.unitPrice))return null;
  const subtotal=l.unitPrice*l.quantity;if(!nat(subtotal))return null;
  lines.push({sku:l.sku,specificationId:l.specificationId,quantity:l.quantity,unitPrice:l.unitPrice,subtotal});
 }
 if(new Set(lines.map(x=>x.sku)).size!==lines.length)return null;
 lines.sort((a,b)=>a.sku<b.sku?-1:a.sku>b.sku?1:0);
 let goodsSubtotal=0;for(const l of lines){goodsSubtotal+=l.subtotal;if(!nat(goodsSubtotal))return null}
 const m=option.metrics,virtual=option.fulfillment==='virtual-inventory';
 if(!m||m.goodsSubtotal!==goodsSubtotal||!nat(m.taxCost)||!nat(m.mandatoryFees)||
    (virtual?(m.deliveryFee!==null||m.taxCost!==0||m.mandatoryFees!==0):!nat(m.deliveryFee))||
    (option.fulfillment==='pickup'&&m.deliveryFee!==0))return null;
 const total=goodsSubtotal+(m.deliveryFee??0)+m.taxCost+m.mandatoryFees;
 if(!pos(total)||m.totalCost!==total)return null;
 const fees={deliveryFee:m.deliveryFee,taxCost:m.taxCost,mandatoryFees:m.mandatoryFees};
 const lineDigest=await digest(lines),quoteDigest=await digest([exactBasketCommitProtocol,scope.epochId,scope.regionId,scope.actorScope,
  query,option.id,option.version,option.source,option.fulfillment,lineDigest,goodsSubtotal,fees.deliveryFee,fees.taxCost,fees.mandatoryFees,total]);
 return {protocol:exactBasketCommitProtocol,scope,query,id:option.id,version:option.version,source:option.source,fulfillment:option.fulfillment,
    lines,lineDigest,quoteDigest,goodsSubtotal,fees,total};
}
const matching=(a,b)=>a&&b&&['protocol','query','id','version','source','fulfillment','lineDigest','quoteDigest','goodsSubtotal','total'].every(k=>a[k]===b[k]);
// Read-only verification of a previously reviewed original quote for receipt
// recovery. Original quote expiry is checked against its ORIGINAL scope;
// this never authorizes a new purchase or refreshes an old quote.
export async function verifyOriginalBasketReview({scope,query,option,review}={},authority){
 if(authority!==exactBasketCommitAuthority||!same(scope,review?.scope)||!key(review?.originalRequestId)||!key(review?.ownerKey)||!key(review?.capabilityRevision))return false;
 try{const t=await terms(scope,query,option);return matching(t,review)===true}catch{return false}
}
function capability(c,t,requestId=null){
 return c?.authorityVerified===true&&c.protocol===exactBasketCommitProtocol&&c.atomicLineDigestCheck===true&&
  c.atomicSourceVersionCheck===true&&c.originalIdempotency===true&&same(c.scope,t.scope)&&c.quoteDigest===t.quoteDigest&&c.lineDigest===t.lineDigest&&
  key(c.ownerKey)&&key(c.capabilityRevision)&&key(c.originalRequestId)&&(requestId===null||requestId===c.originalRequestId);
}
export function createExactBasketCommitBridge({readCurrentQuote,readOriginalCommitCapability,commitWithOriginalOwner,readOriginalReceipt}={},authority){
 if(authority!==exactBasketCommitAuthority||typeof readCurrentQuote!=='function'||typeof readOriginalCommitCapability!=='function'||typeof commitWithOriginalOwner!=='function')throw Error('original atomic basket owner dependencies required');
 async function read(input){
  if(input?.domain!=='shopping'||!key(input.id)||!key(input.version)||!key(input.query))return null;
  const r=await readCurrentQuote({domain:input.domain,scope:input.scope,query:input.query,id:input.id});
  if(r?.authorized!==true||!same(input.scope,r.scope)||r.query!==input.query||r.option?.id!==input.id||r.option.version!==input.version)return null;
  return terms(input.scope,input.query,r.option);
 }
 function cap(t,requestId=null){return readOriginalCommitCapability({protocol:t.protocol,scope:t.scope,query:t.query,id:t.id,version:t.version,
  lineDigest:t.lineDigest,quoteDigest:t.quoteDigest,expectedTotal:t.total,originalRequestId:requestId})}
 return Object.freeze({
  async prepareExactBasket(input,auth){
   if(auth!==authority)return deny('unauthorized-review');
   try{
    const t=await read(input);if(!t)return deny('quote-lines-changed-or-unverified');
    const c=await cap(t);
    if(!capability(c,t))return deny('original-owner-exact-atomic-commit-unavailable');
    // No local write/payment reservation. Original owner request identifier
    // belongs to its existing idempotency contract, never minted here.
    const review={...t,ownerKey:c.ownerKey,capabilityRevision:c.capabilityRevision,originalRequestId:c.originalRequestId};
    return {ok:true,readyToConfirm:true,review,authorizesWrite:false};
   }catch{return deny('quote-source-unavailable')}
  },
  async readExactBasketReceipt({scope,review}={},auth){
   if(auth!==authority||typeof readOriginalReceipt!=='function'||!logical(scope,review?.scope)||review.protocol!==exactBasketCommitProtocol||!key(review.originalRequestId)||!key(review.ownerKey)||!key(review.lineDigest)||!key(review.quoteDigest)||!pos(review.total))
     return {status:'owner-unknown',reason:'original-receipt-reader-unavailable',authorizesWrite:false};
   try{
    // Receipt recovery is not a new purchase or a fresh quote. The original
    // owner must authorize the current role for this exact old request.
    const r=await readOriginalReceipt({protocol:review.protocol,scope,ownerKey:review.ownerKey,originalRequestId:review.originalRequestId,lineDigest:review.lineDigest,quoteDigest:review.quoteDigest,total:review.total});
    if(['accepted','replay'].includes(r?.status)&&r.originalRequestId===review.originalRequestId&&r.protocol===review.protocol&&
       r.lineDigest===review.lineDigest&&r.quoteDigest===review.quoteDigest&&r.total===review.total&&key(r.receipt))
       return {status:'owner-confirmed',receipt:r.receipt,replay:true,authorizesWrite:false};
    return {status:'owner-unknown',reason:'original-receipt-unverified',authorizesWrite:false};
   }catch{return {status:'owner-unknown',reason:'receipt-read-unavailable',authorizesWrite:false}}
  },
  async confirmExactBasketSelection(input,auth){
   if(auth!==authority||!input?.review||!logical(input.scope,input.review.scope))return deny('review-scope-changed');
   let invoked=false;
   try{
    const t=await read(input),prior=input.review;
    if(!matching(t,prior)||!key(prior.originalRequestId))return deny('quote-lines-changed-or-unverified');
    const c=await cap(t,prior.originalRequestId);
    if(!capability(c,t,prior.originalRequestId)||c.ownerKey!==prior.ownerKey||c.capabilityRevision!==prior.capabilityRevision)
     return deny('original-owner-exact-atomic-commit-unavailable');
    // REQUIRED OWNER CONTRACT: this exact payload must be checked INSIDE
    // original atomic order+payment CAS, not merely by another read before
    // calling legacy shownTotal checkout. Owner owns receipt/replay.
    const payload={...t,ownerKey:c.ownerKey,capabilityRevision:c.capabilityRevision,originalRequestId:c.originalRequestId};
    invoked=true;
    const r=await commitWithOriginalOwner(payload);
    if(r?.status==='declined'&&r.originalRequestId===payload.originalRequestId)return deny(r.reason??'original-owner-declined');
    if(['accepted','replay'].includes(r?.status)&&r.originalRequestId===payload.originalRequestId&&r.protocol===payload.protocol&&
       r.lineDigest===payload.lineDigest&&r.quoteDigest===payload.quoteDigest&&r.total===payload.total&&key(r.receipt))
     return {status:'owner-confirmed',receipt:r.receipt,replay:r.status==='replay',authorizesWrite:false};
    return {status:'owner-unknown',reason:'original-receipt-unverified',authorizesWrite:false};
   }catch{return invoked?{status:'owner-unknown',reason:'original-response-lost',authorizesWrite:false}:deny('quote-source-unavailable')}
  }
 });
}
