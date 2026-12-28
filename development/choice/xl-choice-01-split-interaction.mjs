// Optional split section of the existing choice panel. All callbacks are
// original-owner/read-only planning or the exact single-order bridge; there
// is intentionally no aggregate checkout, automatic replacement or retry.
const clone=x=>structuredClone(x);
const queryTerms=q=>JSON.stringify([q?.fulfillment,q?.lines?.map(l=>[l.sku,l.specificationId,l.quantity]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)]);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const validProposalForQuery=(p,q)=>{
 try{
  if(p?.authorizesOrder!==false||p.atomicMultiMerchantCheckout!==false||p.eachRequiresIndependentOriginalConfirmation!==true||
     !Array.isArray(p.orders)||p.orders.length<1||p.orders.length>32||!nat(p.totalCost)||
     queryTerms({fulfillment:p.orders[0].fulfillment,lines:p.requestedLines})!==queryTerms(q))return false;
  const id=l=>JSON.stringify([l.sku,l.specificationId]),left=new Map(q.lines.map(l=>[id(l),l.quantity])),seen=new Set(),sellers=new Set();let total=0;
  for(const o of p.orders){
   if(o.fulfillment!==q.fulfillment||seen.has(o.id)||sellers.has(o.sellerId)||!nat(o.metrics?.totalCost)||!Array.isArray(o.orderLines))return false;
   seen.add(o.id);sellers.add(o.sellerId);total+=o.metrics.totalCost;
   for(const l of o.orderLines){const k=id(l),n=left.get(k);if(!nat(n)||!nat(l.quantity)||l.quantity<1||l.quantity>n)return false;left.set(k,n-l.quantity)}
  }
  return total===p.totalCost&&[...left.values()].every(x=>x===0);
 }catch{return false}
};
const same=(a,b)=>['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a?.[k]===b?.[k]);
const logical=(n,o)=>n&&o&&typeof o.actorScope==='string'&&o.actorScope.length>0&&['epochId','regionId','actorScope'].every(k=>n[k]===o[k])&&nat(n.worldVersion)&&nat(n.worldMs)&&n.worldVersion>=o.worldVersion&&n.worldMs>=o.worldMs;
const lines=x=>x.map(l=>[l.sku,l.specificationId,l.quantity,l.unitPrice]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
const reviewMatches=(r,o)=>r?.id===o.id&&r.version===o.version&&r.query===o.query&&r.source===o.source&&r.fulfillment===o.fulfillment&&r.total===o.metrics.totalCost&&r.goodsSubtotal===o.metrics.goodsSubtotal&&
 ['deliveryFee','taxCost','mandatoryFees'].every(k=>r.fees?.[k]===o.metrics[k])&&Array.isArray(r.lines)&&JSON.stringify(lines(r.lines))===JSON.stringify(lines(o.orderLines));
export function createSplitInteraction({api,initialQuery,recoveryReference=null,onChange=()=>{}}={}){
 if(typeof api?.readPlan!=='function')throw Error('split read owner required');
 let s={query:clone(initialQuery),budget:null,result:null,selected:null,orders:[],busy:false,message:recoveryReference!==null&&typeof api.readRecoveredSplit!=='function'?'原计划恢复服务未接入；禁止重提':'拆单仅供自主比较',history:[],alreadyCommittedCost:0,recoveryReference,recoveryPending:recoveryReference!==null,restored:false,historyScope:null,priorRecoveryReference:null};
 const emit=()=>onChange(clone(s)),state=()=>clone(s);
 const active=o=>['committed','unknown','pending','submitting'].includes(o.status);
 const locked=()=>s.orders.some(active);
 const find=id=>s.orders.find(o=>o.id===id);
 const hideOtherRole=()=>{s.result=null;s.selected=null;s.orders=[];s.history=[];s.alreadyCommittedCost=0;s.historyScope=null;s.priorRecoveryReference=null;s.query=clone(initialQuery);s.budget=null;s.restored=false;s.recoveryPending=true};
 async function search({query=s.query,budget=s.budget}={}){
  if(s.busy||s.recoveryPending||locked()||!(budget===null||nat(budget))||(s.history.length&&queryTerms(query)!==queryTerms(s.query)))return false;
  s.busy=true;s.message='正在读取精确报价';s.query=clone(query);s.budget=budget;emit();
  try{
   if(s.historyScope){const current=await api.readScope?.();if(!logical(current,s.historyScope)){hideOtherRole();s.message='原角色或范围变化；不得跨身份恢复购物';return false}}
   const r=await api.readPlan({query:clone(query),...(s.priorRecoveryReference?{priorRecoveryReference:s.priorRecoveryReference}:{})});
   if(r?.ok!==true||r.authorizesOrder!==false||!Array.isArray(r.proposals)||r.proposals.some(p=>!validProposalForQuery(p,query))||s.historyScope&&!logical(r.scope,s.historyScope)||s.priorRecoveryReference&&r.priorRecoveryReference!==s.priorRecoveryReference){s.message='报价来源未知；旧选择保留，不可确认';s.result=null;s.orders=s.orders.map(o=>({...o,status:'stale',review:null}));return false}
   // Preserve old user's choice but invalidate its old review. Explicitly
   // choose a returned updated proposal, never silently switch choices.
   s.result=r;s.orders=s.orders.map(o=>({...o,status:'stale',review:null}));
   s.message='精确报价已读取；请选择或重新选择方案';return true;
  }catch{s.result=null;s.orders=s.orders.map(o=>({...o,status:'stale',review:null}));s.message='读取失败；旧选择保留，不可确认';return false}
  finally{s.busy=false;emit()}
 }
 function select(index){
  if(s.busy||s.recoveryPending||locked()||!nat(index))return false;
  const p=s.result?.proposals[index];
  if(!p||p.authorizesOrder!==false||p.atomicMultiMerchantCheckout!==false||p.eachRequiresIndependentOriginalConfirmation!==true||!Array.isArray(p.orders)||!p.orders.length)return false;
  s.restored=false;s.selected=clone(p);s.orders=p.orders.map(o=>({id:o.id,status:'not-submitted',review:null,receipt:null}));s.message='已自主选方案；每个商家须独立重新核验和确认';emit();return true;
 }
 const withinBudget=()=>s.budget===null||s.selected.totalCost+s.alreadyCommittedCost<=s.budget;
 const routeReady=()=>s.selected?.route?.status==='independent-delivery-quotes'||s.selected?.route?.status==='verified-current'&&typeof api.validatePickupRoute==='function';
 async function validateRoute(scope){if(s.selected.route.status==='independent-delivery-quotes')return true;const result=await api.validatePickupRoute({scope,proposal:clone(s.selected),remainingOrderIds:s.orders.filter(o=>o.status!=='committed').map(o=>o.id)});return result?.authorized===true&&result.currentRouteScopeVerified===true&&result.status==='verified-current'&&logical(result.scope,scope)&&['worldVersion','worldMs','motionMs','clockRevision'].every(k=>result.scope[k]===scope[k]);}
 function canReview(id){const o=find(id);return !!(o&&!s.busy&&!s.recoveryPending&&!s.restored&&!s.orders.some(x=>['unknown','pending','submitting'].includes(x.status))&&routeReady()&&withinBudget()&&['not-submitted','declined','reviewed'].includes(o.status)&&typeof api.readScope==='function'&&typeof api.prepareExactBasket==='function'&&typeof api.confirmExactBasketSelection==='function')}
 async function review(id){
  if(!canReview(id))return false;
  const slot=find(id),order=s.selected.orders.find(o=>o.id===id);s.busy=true;slot.review=null;emit();
  try{
   const scope=await api.readScope();if(!logical(scope,s.selected.scope)){slot.status='stale';s.message='原角色或范围变化';return false}
   if(!await validateRoute(scope)){slot.status='stale';s.message='原当前取货路线未重新核实';return false}
   const r=await api.prepareExactBasket({domain:'shopping',scope,query:order.query,id,version:order.version});
   if(r?.readyToConfirm!==true||!reviewMatches(r.review,order)||!logical(r.review.scope,s.selected.scope)){slot.status='stale';s.message='原逐行报价失效或原原子能力未接入；保留原选择';return false}
   slot.review=clone(r.review);slot.status='reviewed';s.message='该商家已独立核验；等待本人确认';return true;
  }catch{slot.status='stale';s.message='原报价读取失败；未提交';return false}
  finally{s.busy=false;emit()}
 }
 function cancelReview(id){const slot=find(id);if(s.busy||slot?.status!=='reviewed')return false;slot.status='not-submitted';slot.review=null;s.message='已取消此商家核验确认；未提交原订单';emit();return true}
 function canConfirm(id){const slot=find(id);return canReview(id)&&slot.status==='reviewed'&&!!slot.review}
 async function confirm(id){
  if(!canConfirm(id))return false;
  const slot=find(id),order=s.selected.orders.find(o=>o.id===id),prior=slot.review;
  s.busy=true;emit();let invoked=false;
  try{
   const scope=await api.readScope();if(!logical(scope,prior.scope)){slot.status='stale';slot.review=null;return false}
   // Exact bridge atomically checks same line digest again inside original
   // owner's transaction; no generic confirm callback or batch loop.
   if(!await validateRoute(scope)){slot.status='stale';slot.review=null;s.message='原当前取货路线未重新核实';return false}
   slot.status='submitting';invoked=true;
   const r=await api.confirmExactBasketSelection({domain:'shopping',scope,query:order.query,id,version:order.version,review:clone(prior)});
   if(r?.status==='owner-confirmed'&&typeof r.receipt==='string'&&r.receipt&&!s.orders.some(o=>o!==slot&&o.receipt===r.receipt)&&!s.history.some(h=>h.receipt===r.receipt)){
    slot.status='committed';slot.receipt=r.receipt;s.message='该原订单已确认，其他商家不会自动购买';return true;
   }
   if(r?.status==='owner-declined'){slot.status='declined';slot.review=null;s.message='该原订单拒绝；不会自动换购';return false}
   slot.status='unknown';s.message='原响应或回执未核实；禁止重提，可查询原回执';return false;
  }catch{slot.status=invoked?'unknown':'stale';s.message=invoked?'原结果未知；禁止重提':'源读取失败，未提交';return false}
  finally{s.busy=false;emit()}
 }
 async function recover(id){
  const slot=find(id);if(s.busy||slot?.status!=='unknown'||!slot.review||typeof api.readExactBasketReceipt!=='function')return false;
  s.busy=true;emit();
  try{
   const scope=await api.readScope();if(!logical(scope,slot.review.scope))return false;
   const r=await api.readExactBasketReceipt({scope,review:clone(slot.review)});
   if(r?.status==='owner-confirmed'&&typeof r.receipt==='string'&&r.receipt&&!s.orders.some(o=>o!==slot&&o.receipt===r.receipt)&&!s.history.some(h=>h.receipt===r.receipt)){slot.status='committed';slot.receipt=r.receipt;s.message='原回执已核实；未发起新交易';return true}
   s.message='原结果仍未核实；不可重购';return false;
  }catch{s.message='原回执读取失败；不可重购';return false}
  finally{s.busy=false;emit()}
 }
 function remaining(){
  if(!s.selected)return [];
  const done=new Map();
  for(const x of s.selected.orders){if(find(x.id)?.status==='committed')for(const l of x.orderLines){const k=JSON.stringify([l.sku,l.specificationId]);done.set(k,(done.get(k)??0)+l.quantity)}}
  return s.selected.requestedLines.map(l=>({...l,quantity:l.quantity-(done.get(JSON.stringify([l.sku,l.specificationId]))??0)})).filter(l=>l.quantity>0);
 }
 async function searchRemaining(){
  if(s.recoveryPending||s.busy||!s.orders.some(o=>o.status==='committed')||s.orders.some(o=>['unknown','pending','submitting'].includes(o.status)))return false;
  const lines=remaining();if(!lines.length)return false;
  s.busy=true;emit();let current;try{current=await api.readScope?.()}catch{}
  if(!logical(current,s.selected.scope)){hideOtherRole();s.busy=false;s.message='原角色或范围变化；不能检索旧角色余量';emit();return false}
  s.historyScope=clone(s.selected.scope);
  for(const o of s.orders.filter(o=>o.status==='committed')){const x=s.selected.orders.find(x=>x.id===o.id);s.history.push({id:o.id,receipt:o.receipt,total:x.metrics.totalCost});s.alreadyCommittedCost+=x.metrics.totalCost}
  // User explicitly requests ONLY uncommitted remainder. Previously committed
  // rows permanently retained in this interaction; never query full basket.
  s.priorRecoveryReference=s.recoveryReference??s.priorRecoveryReference;s.selected=null;s.orders=[];s.result=null;s.restored=false;s.recoveryReference=null;s.query={fulfillment:s.query.fulfillment,lines};
  s.busy=false;return search({query:s.query,budget:s.budget});
 }
 async function restoreOriginal(reference=s.recoveryReference){
  if(s.busy||typeof api.readRecoveredSplit!=='function'||typeof api.readScope!=='function'||typeof reference!=='string'||!reference.length||
     (locked()||s.history.length)&&reference!==s.recoveryReference)return false;
  s.recoveryReference=reference;s.recoveryPending=true;s.busy=true;s.message='只读恢复原计划及原回执';emit();
  try{
   const scope=await api.readScope();
   if(s.selected&&!logical(scope,s.selected.scope)||s.historyScope&&!logical(scope,s.historyScope)){hideOtherRole();s.message='原角色或范围变化；旧角色订单隐藏';return false}
   const r=await api.readRecoveredSplit({scope,reference});
   if(r?.ok!==true||r.reference!==reference||!same(r.scope,scope)||!logical(scope,r.proposal?.scope)||r.authorizesOrder!==false||r.authorizesRetry!==false||
      !(r.budget===null||nat(r.budget))||!Array.isArray(r.outcomes)||!Array.isArray(r.proposal.orders)||!r.proposal.orders.length||r.outcomes.length!==r.proposal.orders.length||
      !validProposalForQuery(r.proposal,{fulfillment:r.proposal.orders[0].fulfillment,lines:r.proposal.requestedLines})||
      new Set(r.outcomes.map(o=>o.id)).size!==r.outcomes.length||r.outcomes.some(o=>!r.proposal.orders.some(x=>x.id===o.id)||!['committed','not-submitted','declined','pending','unknown'].includes(o.status)||o.status==='committed'&&(typeof o.receipt!=='string'||!o.receipt)||o.status!=='committed'&&o.receipt!==null)||
      new Set(r.outcomes.filter(o=>o.status==='committed').map(o=>o.receipt)).size!==r.outcomes.filter(o=>o.status==='committed').length||
      r.confirmedTotal!==r.proposal.orders.filter(o=>r.outcomes.find(x=>x.id===o.id)?.status==='committed').reduce((n,o)=>n+o.metrics.totalCost,0)) {
    s.message='原计划或原角色未核实；禁止重提或另购';return false;
   }
   s.result=null;s.selected=clone(r.proposal);s.orders=r.outcomes.map(o=>({id:o.id,status:o.status,receipt:o.receipt??null,review:null}));
   s.query={fulfillment:r.proposal.orders[0].fulfillment,lines:clone(r.proposal.requestedLines)};s.budget=r.budget;
   s.history=[];s.alreadyCommittedCost=0;s.priorRecoveryReference=null;s.historyScope=clone(r.proposal.scope);s.restored=true;s.recoveryPending=false;
   s.message=r.unknown?'原回执仍有未知或待办；禁止重提，可再次只读恢复':'原回执已核实；原报价仅历史记录，需本人主动检索余量';
   return true;
  }catch{s.message='原回执源暂不可用；禁止重提或另购';return false}
  finally{s.busy=false;emit()}
 }
 return {getState:state,search,select,review,cancelReview,confirm,recover,restoreOriginal,searchRemaining,remaining,canReview,canConfirm};
}
