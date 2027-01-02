import {createSplitInteraction} from './xl-choice-01-split-interaction.mjs';
// Mounted INSIDE the existing shopping panel; no parallel page or write path.
export function mountSplitSection(root,dependencies){
 const doc=root.ownerDocument,el=(tag,text,attrs={})=>{const x=doc.createElement(tag);if(text!=null)x.textContent=String(text);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);return x};
 const button=(text,id,fn,disabled=false)=>{const b=el('button',text,{type:'button'});b.dataset.choiceFocus=id;b.disabled=disabled;b.addEventListener('click',fn);return b};
 const money=x=>x==null?'未知':x+' 联邦币';
 const routeName={'historical-unverified':'历史方案，当前路线或报价未核实',unknown:'取货路线未知','static-only':'仅静态地图，动态未核','verified-current':'当前连续取货链已核，未实际到场','independent-delivery-quotes':'各商家独立配送报价，未实际履约'};
 const statusName={'not-submitted':'未提交',reviewed:'已核验，等待本人确认',stale:'已失效，需重新选择当前报价',declined:'原业务拒绝',committed:'原订单回执已确认（非收到货）',unknown:'结果未核，禁止重提',pending:'待原业务完成',submitting:'原业务处理'};
 let c;
 function render(s){
  const focus=doc.activeElement?.dataset?.choiceFocus,title=el('h3','同规格跨商家拆单比较'),query=el('p',(s.query?.fulfillment==='pickup'?'自取':'配送')+' · '+(s.query?.lines??[]).map(l=>l.sku+' / '+l.specificationId+' × '+l.quantity).join('；'));
  const controls=el('div',null,{class:'choice-actions'}),budget=el('input',null,{id:'choice-split-budget',type:'number',min:'0',step:'1',placeholder:'不限'});budget.value=s.budget??'';budget.disabled=s.busy||s.recoveryPending||s.orders.some(o=>['committed','unknown','pending'].includes(o.status));
  controls.append(el('label','总预算（联邦币）',{for:'choice-split-budget'}),budget,button('读取拆单方案','split-search',()=>c.search({budget:budget.value===''?null:Number(budget.value)}),budget.disabled));
  if(s.recoveryReference&&typeof dependencies.api.readRecoveredSplit==='function')controls.append(button('只读恢复原计划和回执','split-restore',()=>c.restoreOriginal(),s.busy));
  const notice=el('p',s.message,{role:'status','aria-live':'polite'});
  const list=el('section',null,{'aria-label':'跨商家比较'});
  if(s.result){const r=s.result;
   list.append(el('p','本查询严格最低：'+money(r.lowestQuotedTotalCost)+'；报价范围：'+(r.sourceComplete?'完整':'不完整')+'；未知候选 '+r.unresolvedQuoteCount+'；组合搜索'+(r.searchLimited?'受限':'未超限')+'；已查路线 '+r.routeChecks+'，确认不可达 '+r.unreachableRouteCount+'。'));
   if(r.bestSuppliedCoverCost!=null)list.append(el('p','所供报价货费合计比较下界：'+money(r.bestSuppliedCoverCost)+'（不代表路线可达或实际成交）'));
   const grid=el('div',null,{class:'choice-grid'});
   r.proposals.forEach((p,i)=>{const card=el('article',null,{class:'choice-card'});card.append(el('h4','方案 '+(i+1)+' · '+money(p.totalCost)),el('p',routeName[p.route.status]??'路线未知'),el('p',p.route.metres==null?'连续距离未知':'连续距离 '+p.route.metres+' 米'),el('p','各商家原订单独立，无整体原子结算'));
    for(const o of p.orders){card.append(el('p',o.label+' · '+money(o.metrics.totalCost)));for(const l of o.orderLines)card.append(el('small',l.name+' / '+(l.specificationLabel??l.specificationId)+' × '+l.quantity+'，单价 '+money(l.unitPrice)));card.append(el('p','商品 '+money(o.metrics.goodsSubtotal)+'；配送 '+money(o.metrics.deliveryFee)+'；税 '+money(o.metrics.taxCost)+'；必要费用 '+money(o.metrics.mandatoryFees)+'；更新版本 '+o.version+'；有效至 '+o.expiresAt));}
    const over=s.budget!==null&&p.totalCost+s.alreadyCommittedCost>s.budget;
    if(over)card.append(el('p','超过当前总预算，可比较但不能确认'));
    card.append(button('自主选择此方案','split-select-'+i,()=>c.select(i),s.busy||s.orders.some(o=>['committed','unknown','pending'].includes(o.status))));grid.append(card)
   });list.append(grid);
  }
  const selected=el('section',null,{'aria-label':'独立商家确认与剩余'});selected.append(el('h4','自主确认（逐商家）'));
  if(s.selected){
   const activeCost=s.selected.orders.filter(o=>s.orders.find(x=>x.id===o.id)?.status==='committed').reduce((n,o)=>n+o.metrics.totalCost,0);
   selected.append(el('p','原已确认订单金额：'+money(activeCost+s.alreadyCommittedCost)+'；剩余预算：'+(s.budget===null?'未设':money(s.budget-activeCost-s.alreadyCommittedCost))+'（未知订单另列，不代表未扣款）。'));
   selected.append(el('p','选择保留：'+s.selected.orders.map(o=>o.label).join('、')+' · '+money(s.selected.totalCost)));
   for(const o of s.selected.orders){const slot=s.orders.find(x=>x.id===o.id),box=el('article',null,{class:'choice-card'});
    box.append(el('h4',o.label+' · '+money(o.metrics.totalCost)),el('p',statusName[slot.status]??'未知'),button('重新核验此商家','split-review-'+o.id,()=>c.review(o.id),!c.canReview(o.id)),button('本人确认此原订单','split-confirm-'+o.id,()=>c.confirm(o.id),!c.canConfirm(o.id)));
    if(slot.status==='reviewed')box.append(button('取消本次确认','split-cancel-'+o.id,()=>c.cancelReview(o.id),s.busy));
    if(slot.status==='unknown'&&!s.restored)box.append(button('仅查询原回执','split-recover-'+o.id,()=>c.recover(o.id),s.busy));
    selected.append(box)
   }
   const remaining=c.remaining();selected.append(el('p','未核实提交：'+(remaining.length?remaining.map(l=>l.sku+' / '+l.specificationId+' × '+l.quantity).join('；'):'无')));
   if(s.orders.some(o=>o.status==='committed')&&remaining.length)selected.append(button('本人仅检索剩余数量','split-remaining',()=>c.searchRemaining(),s.busy||s.recoveryPending||s.orders.some(o=>['unknown','pending','submitting'].includes(o.status))));
  }
  if(s.history.length)selected.append(el('p','以前已确认 '+s.history.length+' 个独立原订单，累计 '+money(s.alreadyCommittedCost)+'；仅余量可再次检索'));
  root.replaceChildren(title,query,controls,notice,list,selected);
  if(focus)for(const x of root.querySelectorAll('[data-choice-focus]'))if(x.dataset.choiceFocus===focus&&!x.disabled){x.focus({preventScroll:true});break}
 }
 c=createSplitInteraction({...dependencies,onChange:render});render(c.getState());return c;
}
