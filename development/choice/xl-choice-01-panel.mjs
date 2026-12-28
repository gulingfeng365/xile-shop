import {mountRegionalChoiceSection} from './xl-choice-01-regional-panel.mjs';
import {mountChoiceRegionPicker} from './xl-choice-01-region-panel.mjs';
import {mountSplitSection} from './xl-choice-01-split-panel.mjs';
import {choiceDomains,createChoiceInteraction} from './xl-choice-01-interaction.mjs';
// Accessible, independent mount. Original host supplies authorized adapters and
// a per-role storage key; this module never mounts a route, accesses a ledger
// or fetches any endpoint on its own.
export function mountChoicePanel(root,dependencies){
 if(!root?.ownerDocument)throw Error('choice mount element required');
 const d=root.ownerDocument;
 const el=(tag,txt,props={})=>{const x=d.createElement(tag);if(txt!=null)x.textContent=String(txt);for(const [k,v] of Object.entries(props))x.setAttribute(k,v);return x};
 const add=(parent,...children)=>{parent.append(...children);return parent};
 const button=(title,act,{disabled=false,key=null,pressed=null}={})=>{
  const b=el('button',title,{type:'button'});b.disabled=disabled;if(key)b.dataset.choiceFocus=key;
  if(pressed!==null)b.setAttribute('aria-pressed',String(pressed));b.addEventListener('click',act);return b;
 };
 const line=(name,value)=>{const x=el('div',null,{class:'choice-line'});return add(x,el('span',name),el('strong',value??'未知'))};
 const disabled=s=>s.busy||s.uncertainOutcome;
 const metricText=(o,k)=>o.fulfillment==='virtual-inventory'&&['deliveryFee','deliveryMs','metres'].includes(k)?'不适用（虚拟到账）':o.metrics[k]??'未知';
 const orderView=o=>{
  if(!o.fulfillment||!Array.isArray(o.orderLines))return null;
  const wrapper=el('div',null,{class:'choice-order-lines'});wrapper.append(el('p','履约方式：'+({pickup:'自取',delivery:'配送','virtual-inventory':'虚拟商品入账户'})[o.fulfillment]));
  for(const x of o.orderLines){const spec=x.specificationLabel??x.specificationId;
   wrapper.append(el('p',x.name+' · '+spec+' × '+x.quantity+'；单价 '+(x.unitPrice??'未知')+'；实际库存 '+(o.fulfillment==='virtual-inventory'?'实体库存不适用（目录无库存字段）':x.availableStock??'未知')));
  }return wrapper;
 };
 const statusName=o=>({available:'当前已核可供选择，仍需确认',unknown:'未知／未验证',unavailable:'不可用'})[o.availability];
 const reasonLabels={'expired-or-unbounded':'报价过期或有效期未知','independent-vacancy-and-qualification-required':'尚无独立空缺及资格证明','independent-applicant-review-required':'需申请人独立核验','review-only-writer-not-connected':'业务写入尚未接入','static-approach-only-dynamic-coverage-required':'仅静态路径，动态通行未核验','proposed':'原餐柜已核验候选','verified-nonbinding-application-only':'资格、工作点及预算收据已核；仅可提交非绑定申请候选，未录用、未到岗、未发薪','qualification-not-verified':'原资格条件未核验','worksite-reservation-not-verified':'原工作点预留未核验','wage-budget-proof-changed':'原工资／预算证明有变化','paid-waiting-quote':'原等待意图对应的单段票价及当前门控；票与座仍须原原子事务确认','paid-waiting-frame-unknown':'已有等待票价，动态门／座未核验','paid-waiting-full':'当前原座位门控已满','virtual-order-only-no-physical-stock':'仅原虚拟商品账户结算，不代表实体库存、自取或配送','virtual-owner-exact-lines-unavailable':'原目录有价；逐行原子确认尚未接入，禁止直接提交','catalogue-no-stock-or-fulfillment':'原目录仅提供商品价，物理库存和履约费用未知','physical-quote-complete':'原同规格数量、库存、营业及必要费用已核；仍需原业务确认','original-single-market-pickup':'原摊前可买单份食材，不代表精确总库存或送货上门','no-original-bulk-or-consumer-delivery':'原摊位没有整篮购买或消费配送接口','actual-market-counter-not-verified':'尚未核验实际摊前位置','b-static-route-only-dynamic-unknown':'原B静态完整道路证据；动态通行与实际到场未知','b-original-route-unverified':'原当前位置、目标或路网连接未核，路线未知','b-cross-district-connector-unverified':'跨区原完整连接未核，不能据局部边界估计距离','b-current-route-proof':'原动态通行证据已核，预计耗时非实际到场'};
 let controller;
 const multiRoot=dependencies.regionalSearch?el('section',null,{class:'choice-region','aria-label':'跨区智能选择'}):null;
 const multi=multiRoot?mountRegionalChoiceSection(multiRoot,dependencies.regionalSearch):null;
 const regionRoot=typeof dependencies.api.readRegions==='function'?el('section',null,{class:'choice-region','aria-label':'原公开行政范围选择'}):null;
 const regionPicker=regionRoot?mountChoiceRegionPicker(regionRoot,{readRegions:parent=>dependencies.api.readRegions(parent),onChoose:id=>controller.configure({focusRegionId:id})}):null;
 const splitRoot=dependencies.split?el('section',null,{class:'choice-split','aria-label':'跨商家自主选择'}):null;
 const split=splitRoot?mountSplitSection(splitRoot,dependencies.split):null;
 function render(s){
  if(!controller)return;
  const focused=d.activeElement?.dataset?.choiceFocus;
  const title=el('h2','智能选择中心');
  const domainNav=el('nav',null,{'aria-label':'选择业务',class:'choice-actions'});
  for(const [domain,x] of Object.entries(choiceDomains))domainNav.append(button(x.label,()=>controller.setDomain(domain),{disabled:disabled(s),key:'domain-'+domain,pressed:domain===s.domain}));
  const modes=el('div',null,{class:'choice-actions','aria-label':'排序视图'});
  for(const [mode,name] of [['recommended','推荐'],['self','自主选择']])modes.append(button(name,()=>{controller.configure({mode,sortMetric:null});if(s.query)controller.search()},{disabled:disabled(s),key:'mode-'+mode,pressed:s.mode===mode}));
  const f=el('form',null,{class:'choice-query'}),queryLabel=el('label',choiceDomains[s.domain].queryLabel,{for:'choice-query'}),query=el('input',null,{id:'choice-query',type:'search',name:'query',maxlength:'180',required:''});
  query.value=s.query;query.disabled=disabled(s);query.dataset.choiceFocus='query';
  add(f,queryLabel,query);
  const sort=el('select',null,{id:'choice-sort','aria-label':'排序方式'});
  for(const [id,name] of [['','按当前模式（多权重或稳定ID）'],...Object.entries(choiceDomains[s.domain].metrics).map(([k,[label,dir]])=>[k,label+' · '+(dir==='max'?'从小到大':'从大到小')])]){const option=el('option',name);option.value=id;sort.append(option)}
  sort.value=s.sortMetric??'';sort.disabled=disabled(s);sort.dataset.choiceFocus='sort-metric';f.append(el('label','单项排序（可选）',{for:'choice-sort'}),sort,el('small','单项排序暂不应用多权重；硬条件始终生效。'));
  const routeFilter=el('select',null,{id:'choice-route-filter','aria-label':'路线证据筛选'});
  for(const [id,label] of [['any','全部（明确路线未知）'],['current-verified','只看当前原动态通行已核'],['static-evidence','有原静态路径（含当前已核）'],['static-only','仅原静态路径，当前通行未知'],['unverified','缺原路径证据']]){const option=el('option',label);option.value=id;routeFilter.append(option)}
  routeFilter.value=s.routeFilter;routeFilter.disabled=disabled(s);routeFilter.dataset.choiceFocus='route-filter';
  f.append(el('label','路线证据筛选（不代替原业务资格）',{for:'choice-route-filter'}),routeFilter);
  const fields=el('fieldset',null);fields.disabled=disabled(s);fields.append(el('legend','可选硬条件和权重'));
  const filters={},weights={};
  for(const [metric,[label,dir]] of Object.entries(choiceDomains[s.domain].metrics)){
   const row=el('div',null,{class:'choice-field'});
   const filter=el('input',null,{type:'number',min:'0',step:['metres','areaM2','walkingMetres','rideMetres','commuteMetres','staticRouteMetres'].includes(metric)?'any':'1',id:'choice-filter-'+metric,placeholder:'不限'});
   const weight=el('input',null,{type:'number',min:'0',max:'100',step:'1',id:'choice-weight-'+metric,placeholder:'默认'});
   filter.value=s.filters[metric]??'';weight.value=s.preferences[metric]??'';filter.dataset.choiceFocus='filter-'+metric;weight.dataset.choiceFocus='weight-'+metric;
   filters[metric]=filter;weights[metric]=weight;
   add(row,el('label',label+' · '+(dir==='max'?'不超过':'不少于'),{for:filter.id}),filter,el('label','推荐权重 0–100',{for:weight.id}),weight);fields.append(row);
  }
  f.append(fields);
  const controls=el('div',null,{class:'choice-actions'}),search=el('button','检索当前范围',{type:'submit'});search.disabled=disabled(s);search.dataset.choiceFocus='search';
  controls.append(search,button('清除筛选和权重',()=>{controller.configure({query:query.value,filters:{},preferences:{},sortMetric:null,routeFilter:'any'});if(query.value.trim())controller.search()},{disabled:disabled(s),key:'clear'}));f.append(controls);
  f.addEventListener('submit',event=>{event.preventDefault();const values=x=>Object.fromEntries(Object.entries(x).filter(([,v])=>v.value!=='').map(([k,v])=>[k,Number(v.value)]));
   if(controller.configure({query:query.value,sortMetric:sort.value||null,routeFilter:routeFilter.value,filters:values(filters),preferences:values(weights)}))controller.search()});
  const profile=el('div',null,{class:'choice-actions','aria-label':'本人偏好保存'});
  profile.append(button('保存当前本人偏好',()=>{const values=x=>Object.fromEntries(Object.entries(x).filter(([,v])=>v.value!=='').map(([k,v])=>[k,Number(v.value)]));if(controller.configure({sortMetric:sort.value||null,routeFilter:routeFilter.value,filters:values(filters),preferences:values(weights)}))controller.savePreferences()},{disabled:disabled(s),key:'save-preference'}),
   button('应用已保存偏好',()=>{if(controller.applyPreferences()&&s.query)controller.search()},{disabled:disabled(s)||!s.savedProfile,key:'apply-preference'}),button('删除已保存偏好',()=>controller.clearSavedPreferences(),{disabled:disabled(s)||!s.savedProfile,key:'delete-preference'}));
  if(s.focusRegionId!==null&&!regionRoot)profile.append(button('恢复原业务默认范围',()=>controller.configure({focusRegionId:null}),{disabled:disabled(s),key:'clear-focus'}));
  const notice=el('p',s.status+(s.error?'：'+s.error:''),{role:s.error?'alert':'status','aria-live':'polite',class:'choice-status'});
  const results=el('section',null,{'aria-label':'检索结果'});
  if(s.result){
   const r=s.result;
   results.append(el('p','范围：'+r.scope.regionId+'；世界版本 '+r.scope.worldVersion+'；数据时间 '+r.scope.worldMs+' 游戏毫秒。'+(r.snapshotStale?'当前列表已是旧快照；仅刚核验的已选项有效，请刷新后再选择其他项。':r.complete?'本范围来源已声明完整。':'本范围来源不完整，不代表全国最低价。')));
   if(r.routeCoverage){const q=r.routeCoverage;results.append(el('p','路线证据：当前已核 '+q.currentVerified+'；仅静态 '+q.staticOnly+'；未核 '+q.unverified+'；无原路线字段 '+q.missing+'；路线不适用 '+q.notApplicable+'（不代表可达或不可达）。'));if(r.noCurrentRoute)results.append(el('p','没有同时已核当前路线及原业务的候选。可主动改看静态／未核证据；不会替换本人原起点或目的地。',{role:'status'}))}
   if(r.sort?.kind==='single-metric')results.append(el('p','当前单项排序：'+(choiceDomains[s.domain].metrics[r.sort.metric]?.[0]??r.sort.metric)+'；已核可用优先，未知不冒充最低。'));
   results.append(el('p','当前匹配 '+r.matched+' 项；硬条件未核验 '+(r.uncertainFilterCount??0)+' 项。'+(['shopping','housing','transport'].includes(s.domain)?(r.snapshotStale?'旧快照最低总价：':'本范围最低总价：')+(r.lowestTotalCost==null?'未知':r.lowestTotalCost+' 联邦币'):'') ));
   const grid=el('div',null,{class:'choice-grid'});
   for(const o of r.options){
    const card=el('article',null,{class:'choice-card','aria-label':o.label});
    add(card,el('h3',o.label),el('p',statusName(o)),el('small','来源：'+o.source+'；更新 '+o.updatedAt+'；有效至 '+(o.expiresMotionMs!==undefined?o.expiresMotionMs+' 原运动毫秒':(o.expiresAt??'未知')+' 游戏毫秒')+'。'));
    if(o.routeStatus)card.append(el('p','路线证据：'+({'unverified':'未核','static-only':'仅原静态完整路径，实际通行未知','current-verified':'原当前动态通行已核，未实际到场'})[o.routeStatus]));
    if(o.reason)card.append(el('p',reasonLabels[o.reason]??o.reason,{class:'choice-muted'}));
    const order=orderView(o);if(order)card.append(order);
    for(const [metric,[label]] of Object.entries(choiceDomains[s.domain].metrics))card.append(line(label,metricText(o,metric)));
    if(s.mode==='recommended'&&r.sort?.kind!=='single-metric'){
     if(o.score==null)card.append(el('p','推荐评分未知'));
     else card.append(el('p','推荐评分 '+o.score.toFixed(2)+'（仅按当前已提供候选归一化排序，不是价格）'));
     if(Array.isArray(o.reasons)&&o.reasons.length){const reasons=el('ul',null);for(const x of o.reasons)reasons.append(el('li',(choiceDomains[s.domain].metrics[x.metric]?.[0]??x.metric)+'：权重 '+x.weight+'；贡献 '+(x.contribution==null?'未知':x.contribution.toFixed(2))));card.append(reasons)}
    }
    const actions=el('div',null,{class:'choice-actions'});
    const sameId=s.selected?.id===o.id,compared=s.comparison.some(x=>x.id===o.id),favorite=s.favorites.some(x=>x.id===o.id&&x.query===s.query&&(x.focusRegionId??null)===s.focusRegionId);
    add(actions,button(sameId?'已选择':'选择',()=>controller.select(o.id),{disabled:disabled(s)||r.snapshotStale,key:'select-'+o.id,pressed:sameId}),
      button(compared?'移出对比':'加入对比',()=>controller.compare(o.id),{disabled:disabled(s)||r.snapshotStale||(!compared&&s.comparison.length>=3),key:'compare-'+o.id,pressed:compared}),
      button(favorite?'取消收藏':'收藏',()=>controller.favorite(o.id),{disabled:disabled(s),key:'favorite-'+o.id,pressed:favorite}));
    card.append(actions);grid.append(card);
   }
   results.append(grid);
   if(r.nextCursor)results.append(button('加载下一页',()=>controller.more(),{disabled:disabled(s),key:'more'}));
  }
  const comp=el('section',null,{'aria-label':'选项对比'});comp.append(el('h3','对比（最多三项）'));
  if(!s.comparison.length)comp.append(el('p','从当前检索结果加入对比'));
  else{
   const grid=el('div',null,{class:'choice-grid'});
   for(const o of s.comparison){const card=el('article',null,{class:'choice-card'});add(card,el('h4',o.label),el('p',statusName(o)));const order=orderView(o);if(order)card.append(order);for(const [k,[label]] of Object.entries(choiceDomains[s.domain].metrics))card.append(line(label,metricText(o,k)));card.append(button('移出 '+o.label,()=>controller.compare(o.id),{disabled:disabled(s),key:'remove-'+o.id}));grid.append(card)}comp.append(grid);
  }
  const selection=el('section',null,{'aria-label':'重新核验与自主确认'});selection.append(el('h3','自主确认'));
  if(s.selected){const o=s.selected;add(selection,el('p',o.label+' · '+statusName(o)));
   const order=orderView(o);if(order)selection.append(order);
   for(const [k,[label]] of Object.entries(choiceDomains[s.domain].metrics))selection.append(line(label,metricText(o,k)));
   const actions=el('div',null,{class:'choice-actions'});
   actions.append(button('重新核验价格与资格',()=>controller.validate(),{disabled:disabled(s)||o.availability!=='available',key:'validate'}));
   actions.append(button('确认并交给原业务入口',()=>controller.confirm(),{disabled:disabled(s)||!s.canConfirm||s.confirmed,key:'confirm'}));selection.append(actions);
   if(!s.canConfirm)selection.append(el('small','未知、未核验、预览或结果不明时不会提交任何交易。'));
   if(s.uncertainOutcome&&s.canRecoverReceipt)selection.append(button('仅查询原订单回执（不重提）',()=>controller.recoverExactReceipt(),{disabled:s.busy,key:'recover-receipt'}));
  }else selection.append(el('p','先手动选择一个候选。推荐不会自动购买、申请、签约或出发。'));
  const history=el('section',null,{'aria-label':'收藏及上次选择'});history.append(el('h3','收藏和上次选择'));
  if(s.last)history.append(button('重新检索上次选择 '+s.last.query+(s.last.focusRegionId?' · '+s.last.focusRegionId:''),()=>controller.revisit(s.last),{disabled:disabled(s),key:'revisit'}));
  const favorites=el('div',null,{class:'choice-actions'});for(let i=0;i<s.favorites.length;i++){const x=s.favorites[i];favorites.append(button(x.query+' · '+x.id+(x.focusRegionId?' · '+x.focusRegionId:''),()=>controller.revisit(x),{disabled:disabled(s),key:'saved-'+i}))}
  history.append(favorites);
  regionPicker?.setState({disabled:disabled(s),focusRegionId:s.focusRegionId});multi?.update(s,disabled(s));
  root.replaceChildren(title,domainNav,modes,...(regionRoot?[regionRoot]:[]),f,profile,notice,results,comp,selection,history,...(multiRoot?[multiRoot]:[]),...(splitRoot&&s.domain==='shopping'?[splitRoot]:[]));
  if(focused){for(const x of root.querySelectorAll('[data-choice-focus]'))if(x.dataset.choiceFocus===focused&&!x.disabled){x.focus({preventScroll:true});break}}
 }
 controller=createChoiceInteraction({...dependencies,onChange:render});render(controller.getState());
 return split?Object.assign({},controller,{split}):controller;
}
