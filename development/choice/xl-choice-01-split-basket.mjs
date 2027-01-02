import {basketQuery,projectPhysicalBasketQuotes,choiceBasketAuthority} from './xl-choice-01-basket.mjs';
// Optional private planning projection over EXACT, already-issued sub-basket
// quotes from original merchant owners. Never extrapolate a quantity, combine
// shared stock, call quote creation or automatically commit several orders.
export const choiceSplitBasketAuthority=Symbol('original quote and navigation owners');
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const validScope=s=>key(s?.epochId)&&nat(s.worldVersion)&&nat(s.worldMs)&&key(s.regionId)&&(s.actorScope===undefined||key(s.actorScope));
const exact=(a,b)=>['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a?.[k]===b?.[k]);
const compare=(a,b)=>a.cost-b.cost||a.orders.length-b.orders.length||(a.ids<b.ids?-1:a.ids>b.ids?1:0);
const deny=code=>({ok:false,code,proposals:[],lowestQuotedTotalCost:null,authorizesOrder:false});
const unknownRoute=()=>({status:'unknown',metres:null,verifiedFullTrip:false});
async function pickupChain({scope,originId,orders,readRouteChain}){
 if(typeof readRouteChain!=='function'||!key(originId)||orders.some(o=>!key(o.doorId)))return unknownRoute();
 try{
  const requested=orders.map(o=>({orderId:o.option.id,doorId:o.doorId}));
  const r=await readRouteChain({scope,originId,orders:structuredClone(requested)});
  if(r?.authorityVerified!==true||!exact(scope,r.scope)||r.originId!==originId||!Array.isArray(r.orderIds)||
     r.orderIds.length!==orders.length||new Set(r.orderIds).size!==orders.length||r.orderIds.some(id=>!requested.some(x=>x.orderId===id)))return unknownRoute();
  if(r.status==='unreachable'&&r.completeSearch===true)return {status:'unreachable',metres:null,verifiedFullTrip:false};
  if(!['verified-current','static-only'].includes(r.status)||r.physicalPathVerified!==true||!key(r.geometryRevision)||
     !Array.isArray(r.legs)||r.legs.length!==orders.length)return unknownRoute();
  let previous=originId,metres=0;
  for(let i=0;i<r.orderIds.length;i++){
   const target=requested.find(x=>x.orderId===r.orderIds[i]),leg=r.legs[i];
   if(!leg||leg.fromId!==previous||leg.toId!==target.doorId||typeof leg.metres!=='number'||!Number.isFinite(leg.metres)||leg.metres<0||
      (previous!==target.doorId&&leg.metres<=0)||leg.pathVerified!==true)return unknownRoute();
   previous=target.doorId;metres+=leg.metres;if(!Number.isFinite(metres))return unknownRoute();
  }
  const verified=r.status==='verified-current'&&r.dynamicVerified===true&&r.currentRouteScopeVerified===true;
  return {status:verified?'verified-current':'static-only',metres,orderIds:[...r.orderIds],verifiedFullTrip:false};
 }catch{return unknownRoute()}
}
export async function planSplitBasket({scope,query,source,originId=null,readRouteChain,maxNodes=20000,maxPlans=64,maxRouteChecks=24}={},authority){
 if(authority!==choiceSplitBasketAuthority||!validScope(scope)||!nat(maxNodes)||maxNodes<1||maxNodes>100000||!nat(maxPlans)||maxPlans<1||maxPlans>128||
    !nat(maxRouteChecks)||maxRouteChecks<1||maxRouteChecks>64)return deny('invalid-owner-budget');
 try{
  const target=await basketQuery(query);
  if(!target||target.fulfillment==='virtual-inventory'||source?.authorityVerified!==true||!exact(scope,source.scope)||source.queryKey!==target.queryKey||
     !Array.isArray(source.partialQuotes)||source.partialQuotes.length>32)return deny('unverified-exact-cover-source');
  const requested=new Map(target.lines.map((l,i)=>[l.sku,{...l,index:i}])),candidates=[],seen=new Set();let unresolved=0;
  for(const entry of source.partialQuotes){
   const partial=await basketQuery(entry?.query);
   if(!partial||partial.fulfillment!==target.fulfillment||!Array.isArray(entry?.snapshot?.offers)||entry.snapshot.offers.length!==1)return deny('malformed-partial-quote');
   // Wrong package, mismatched item or excess quantity is not a sub-order of
   // this exact basket. Do not silently compare it as a cheaper substitute.
   if(partial.lines.some(l=>{const r=requested.get(l.sku);return !r||r.specificationId!==l.specificationId||l.quantity>r.quantity}))continue;
   const p=await projectPhysicalBasketQuotes({scope,query:partial,snapshot:entry.snapshot},choiceBasketAuthority);
   if(!p.ok||p.options.length!==1)return deny('unverified-partial-quote');
   const option=p.options[0],raw=entry.snapshot.offers[0];
   if(seen.has(option.id))return deny('duplicate-partial-quote');seen.add(option.id);
   if(option.availability==='unavailable')continue;
   if(option.availability!=='available'||!nat(option.metrics.totalCost)||option.metrics.totalCost<1||!nat(option.expiresAt)||option.expiresAt<=scope.worldMs||
      entry.inventoryGroupVerified!==true||!key(entry.inventoryGroup)||!key(raw.sellerId)||target.fulfillment==='pickup'&&!key(entry.doorId)){
    unresolved++;continue;
   }
   candidates.push({option,query:partial.queryKey,seller:raw.sellerId,group:entry.inventoryGroup,doorId:entry.doorId??null,coverage:partial.lines.map(l=>[requested.get(l.sku).index,l.quantity])});
  }
  candidates.sort((a,b)=>a.option.id<b.option.id?-1:a.option.id>b.option.id?1:0);
  const remaining=target.lines.map(l=>l.quantity),plans=[];let nodes=0,limited=false,coverTruncated=false;
  function walk(i,left,orders,sellers,groups,cost){
   if(limited)return;
   if(++nodes>maxNodes){limited=true;return}
   if(left.every(n=>n===0)){
    const plan={cost,orders:[...orders],ids:orders.map(o=>o.option.id).join('|')};
    plans.push(plan);plans.sort(compare);
    if(plans.length>maxPlans){coverTruncated=true;plans.pop()}
    return;
   }
   if(i>=candidates.length)return;
   const c=candidates[i];
   if(!sellers.has(c.seller)&&!groups.has(c.group)&&c.coverage.every(([n,q])=>left[n]>=q)&&nat(cost+c.option.metrics.totalCost)){
    const rest=[...left];for(const [n,q] of c.coverage)rest[n]-=q;
    walk(i+1,rest,[...orders,c],new Set([...sellers,c.seller]),new Set([...groups,c.group]),cost+c.option.metrics.totalCost);
   }
   walk(i+1,left,orders,sellers,groups,cost);
  }
  walk(0,remaining,[],new Set(),new Set(),0);
  const sourceComplete=source.completeCover===true&&!limited&&!coverTruncated&&unresolved===0;
  const reviewed=[];let unresolvedCheaperRoute=false,lowestQuotedTotalCost=null;
  for(const plan of plans){
   if(target.fulfillment==='pickup'&&reviewed.length>=maxRouteChecks)break;
   const route=target.fulfillment==='pickup'?await pickupChain({scope,originId,orders:plan.orders,readRouteChain}):{status:'independent-delivery-quotes',metres:null,verifiedFullTrip:false};
   const safe=target.fulfillment==='delivery'||route.status==='verified-current';
   if(safe&&lowestQuotedTotalCost===null&&sourceComplete&&!unresolvedCheaperRoute)lowestQuotedTotalCost=plan.cost;
   if(!safe&&route.status!=='unreachable')unresolvedCheaperRoute=true;
   reviewed.push({status:'proposal-only',scope,query:target.queryKey,requestedLines:target.lines,totalCost:plan.cost,route,orders:plan.orders.map(c=>({
    id:c.option.id,query:c.query,version:c.option.version,source:c.option.source,label:c.option.label,fulfillment:c.option.fulfillment,
    orderLines:c.option.orderLines,metrics:c.option.metrics,expiresAt:c.option.expiresAt,sellerId:c.seller
   })),authorizesOrder:false,eachRequiresIndependentOriginalConfirmation:true,atomicMultiMerchantCheckout:false});
  }
  return {ok:true,scope,query:target.queryKey,sourceComplete,unresolvedQuoteCount:unresolved,searchLimited:limited||coverTruncated,
    visitedNodes:Math.min(nodes,maxNodes),routeChecks:target.fulfillment==='pickup'?reviewed.length:0,
    lowestQuotedTotalCost,bestSuppliedCoverCost:plans[0]?.cost??null,
    unreachableRouteCount:reviewed.filter(p=>p.route.status==='unreachable').length,proposals:reviewed.filter(p=>p.route.status!=='unreachable').slice(0,3),authorizesOrder:false};
 }catch{return deny('split-source-unavailable')}
}

// Report only the individually confirmed ORIGINAL orders. A missing/unknown
// receipt is not safe to repurchase. No checkout, replacement plan or retries
// are issued; the caller may explicitly start a NEW reviewed query later.
export async function readSplitOrderProgress({scope,proposal,readOriginalReceipt}={},authority){
 if(authority!==choiceSplitBasketAuthority||!validScope(scope)||!validScope(proposal?.scope)||!key(scope.actorScope)||
    !['epochId','actorScope','regionId'].every(k=>scope[k]===proposal.scope[k])||scope.worldVersion<proposal.scope.worldVersion||scope.worldMs<proposal.scope.worldMs||
    proposal.authorizesOrder!==false||proposal.atomicMultiMerchantCheckout!==false||!Array.isArray(proposal.orders)||!proposal.orders.length||proposal.orders.length>32||
    typeof readOriginalReceipt!=='function')return deny('unverified-split-progress');
 try{
  const wanted=new Map(),supplied=new Map(),orders=[],received=new Map();
  if(!Array.isArray(proposal.requestedLines)||!proposal.requestedLines.length||proposal.requestedLines.length>20)return deny('invalid-split-plan');
  const keyOf=x=>JSON.stringify([x.sku,x.specificationId]);
  const validLine=x=>key(x?.sku)&&key(x.specificationId)&&nat(x.quantity)&&x.quantity>0;
  for(const l of proposal.requestedLines){if(!validLine(l)||wanted.has(keyOf(l)))return deny('invalid-split-plan');wanted.set(keyOf(l),{...l})}
  if(new Set(proposal.orders.map(o=>o.id)).size!==proposal.orders.length||new Set(proposal.orders.map(o=>o.sellerId)).size!==proposal.orders.length)return deny('invalid-split-plan');
  let total=0;
  for(const order of proposal.orders){
   if(!key(order.id)||!key(order.version)||!key(order.sellerId)||!Array.isArray(order.orderLines)||!nat(order.metrics?.totalCost))return deny('invalid-split-plan');
   total+=order.metrics.totalCost;if(!nat(total))return deny('invalid-split-plan');
   for(const l of order.orderLines){
    if(!validLine(l)||!nat(l.unitPrice)||l.unitPrice===0||!wanted.has(keyOf(l)))return deny('invalid-split-plan');
    supplied.set(keyOf(l),(supplied.get(keyOf(l))??0)+l.quantity)
   }
  }
  if(total!==proposal.totalCost||[...wanted].some(([k,v])=>supplied.get(k)!==v.quantity))return deny('invalid-split-plan');
  const terms=ls=>Array.isArray(ls)?ls.map(l=>[l.sku,l.specificationId,l.quantity,l.unitPrice]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0):null;
  for(const order of proposal.orders){
   let r;try{r=await readOriginalReceipt({scope,orderId:order.id,version:order.version,sellerId:order.sellerId})}catch{}
   const valid=r?.authorityVerified===true&&exact(scope,r.scope)&&r.orderId===order.id&&r.version===order.version&&r.sellerId===order.sellerId;
   let status='unknown',receipt=null;
   if(valid){
    if(['declined','pending','not-submitted'].includes(r.status))status=r.status;
    if(r.status==='committed'&&key(r.receipt)&&r.total===order.metrics.totalCost&&JSON.stringify(terms(r.lines))===JSON.stringify(terms(order.orderLines))){
     status='committed';receipt=r.receipt;
     if(!received.has(receipt))received.set(receipt,[]);
     received.get(receipt).push(order.id);
    }
   }
   orders.push({orderId:order.id,status,receipt});
  }
  // If one receipt is asserted for multiple independent orders, neither is
  // safe to count as fulfilled.
  for(const o of orders)if(o.receipt&&received.get(o.receipt).length!==1){o.status='unknown';o.receipt=null}
  const confirmed=new Map();
  for(const o of orders.filter(o=>o.status==='committed')){
   const original=proposal.orders.find(x=>x.id===o.orderId);
   for(const l of original.orderLines)confirmed.set(keyOf(l),(confirmed.get(keyOf(l))??0)+l.quantity);
  }
  const remaining=[...wanted].map(([k,v])=>({sku:v.sku,specificationId:v.specificationId,requested:v.quantity,confirmed:confirmed.get(k)??0,
    notVerifiedCommitted:v.quantity-(confirmed.get(k)??0)}));
  return {ok:true,orders,remaining,unresolvedReceiptCount:orders.filter(o=>['unknown','pending'].includes(o.status)).length,
   allCommitted:orders.every(o=>o.status==='committed'),authorizesRetry:false,authorizesReplacement:false,authorizesOrder:false};
 }catch{return deny('split-progress-unavailable')}
}
