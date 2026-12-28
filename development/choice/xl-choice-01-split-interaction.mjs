// Optional split section of the existing choice panel. All callbacks are
// original-owner/read-only planning or the exact single-order bridge; there
// is intentionally no aggregate checkout, automatic replacement or retry.
const clone=x=>structuredClone(x);
const queryTerms=q=>JSON.stringify([q?.fulfillment,q?.lines?.map(l=>[l.sku,l.specificationId,l.quantity]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)]);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const logical=(n,o)=>n&&o&&typeof o.actorScope==='string'&&o.actorScope.length>0&&['epochId','regionId','actorScope'].every(k=>n[k]===o[k])&&nat(n.worldVersion)&&nat(n.worldMs)&&n.worldVersion>=o.worldVersion&&n.worldMs>=o.worldMs;
const lines=x=>x.map(l=>[l.sku,l.specificationId,l.quantity,l.unitPrice]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
const reviewMatches=(r,o)=>r?.id===o.id&&r.version===o.version&&r.query===o.query&&r.source===o.source&&r.fulfillment===o.fulfillment&&r.total===o.metrics.totalCost&&r.goodsSubtotal===o.metrics.goodsSubtotal&&
 ['deliveryFee','taxCost','mandatoryFees'].every(k=>r.fees?.[k]===o.metrics[k])&&Array.isArray(r.lines)&&JSON.stringify(lines(r.lines))===JSON.stringify(lines(o.orderLines));
export function createSplitInteraction({api,initialQuery,onChange=()=>{}}={}){
 if(typeof api?.readPlan!=='function')throw Error('split read owner required');
 let s={query:clone(initialQuery),budget:null,result:null,selected:null,orders:[],busy:false,message:'拆单仅供自主比较',history:[],alreadyCommittedCost:0};
 const emit=()=>onChange(clone(s)),state=()=>clone(s);
 const active=o=>['committed','unknown','pending','submitting'].includes(o.status);
 const locked=()=>s.orders.some(active);
 const find=id=>s.orders.find(o=>o.id===id);
 async function search({query=s.query,budget=s.budget}={}){
  if(s.busy||locked()||!(budget===null||nat(budget))||(s.history.length&&queryTerms(query)!==queryTerms(s.query)))return false;
  s.busy=true;s.message='正在读取精确报价';s.query=clone(query);s.budget=budget;emit();
  try{
   const r=await api.readPlan({query:clone(query)});
   if(r?.ok!==true||r.authorizesOrder!==false||!Array.isArray(r.proposals)){s.message='报价来源未知；旧选择保留，不可确认';s.result=null;s.orders=s.orders.map(o=>({...o,status:'stale',review:null}));return false}
   // Preserve old user's choice but invalidate its old review. Explicitly
   // choose a returned updated proposal, never silently switch choices.
   s.result=r;s.orders=s.orders.map(o=>({...o,status:'stale',review:null}));
   s.message='精确报价已读取；请选择或重新选择方案';return true;
  }catch{s.result=null;s.orders=s.orders.map(o=>({...o,status:'stale',review:null}));s.message='读取失败；旧选择保留，不可确认';return false}
  finally{s.busy=false;emit()}
 }
 function select(index){
  if(s.busy||locked()||!nat(index))return false;
  const p=s.result?.proposals[index];
  if(!p||p.authorizesOrder!==false||p.atomicMultiMerchantCheckout!==false||p.eachRequiresIndependentOriginalConfirmation!==true||!Array.isArray(p.orders)||!p.orders.length)return false;
  s.selected=clone(p);s.orders=p.orders.map(o=>({id:o.id,status:'not-submitted',review:null,receipt:null}));s.message='已自主选方案；每个商家须独立重新核验和确认';emit();return true;
 }
 const withinBudget=()=>s.budget===null||s.selected.totalCost+s.alreadyCommittedCost<=s.budget;
 const routeReady=()=>s.selected?.route?.status==='independent-delivery-quotes'||s.selected?.route?.status==='verified-current'&&typeof api.validatePickupRoute==='function';
 async function validateRoute(scope){if(s.selected.route.status==='independent-delivery-quotes')return true;const result=await api.validatePickupRoute({scope,proposal:clone(s.selected),remainingOrderIds:s.orders.filter(o=>o.status!=='committed').map(o=>o.id)});return result?.authorized===true&&result.currentRouteScopeVerified===true&&result.status==='verified-current'&&logical(result.scope,scope)&&['worldVersion','worldMs','motionMs','clockRevision'].every(k=>result.scope[k]===scope[k]);}
 function canReview(id){const o=find(id);return !!(o&&!s.busy&&!s.orders.some(x=>['unknown','pending','submitting'].includes(x.status))&&routeReady()&&withinBudget()&&['not-submitted','declined','reviewed'].includes(o.status)&&typeof api.readScope==='function'&&typeof api.prepareExactBasket==='function'&&typeof api.confirmExactBasketSelection==='function')}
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
  if(s.busy||!s.orders.some(o=>o.status==='committed')||s.orders.some(o=>['unknown','pending','submitting'].includes(o.status)))return false;
  const lines=remaining();if(!lines.length)return false;
  for(const o of s.orders.filter(o=>o.status==='committed')){const x=s.selected.orders.find(x=>x.id===o.id);s.history.push({id:o.id,receipt:o.receipt,total:x.metrics.totalCost});s.alreadyCommittedCost+=x.metrics.totalCost}
  // User explicitly requests ONLY uncommitted remainder. Previously committed
  // rows permanently retained in this interaction; never query full basket.
  s.selected=null;s.orders=[];s.result=null;s.query={fulfillment:s.query.fulfillment,lines};
  return search({query:s.query,budget:s.budget});
 }
 return {getState:state,search,select,review,cancelReview,confirm,recover,searchRemaining,remaining,canReview,canConfirm};
}
