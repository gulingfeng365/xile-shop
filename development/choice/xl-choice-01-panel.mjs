import {choiceReasonLabels as reasonLabels} from './xl-choice-01-reasons.mjs';
import {mountFormalActualSection} from './xl-choice-01-formal-actual-panel.mjs';
import {mountIntercityCoverageSection} from './xl-choice-01-intercity-coverage-panel.mjs';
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
 const disabled=s=>s.busy||s.uncertainOutcome||counterBusy;
 const metricText=(o,k)=>o.fulfillment==='virtual-inventory'&&['deliveryFee','deliveryMs','metres'].includes(k)?'不适用（虚拟到账）':o.metrics[k]??'未知';
 const orderView=o=>{
  if(!o.fulfillment||!Array.isArray(o.orderLines))return null;
  const wrapper=el('div',null,{class:'choice-order-lines'});wrapper.append(el('p','履约方式：'+({pickup:'自取',delivery:'配送','virtual-inventory':'虚拟商品入账户'})[o.fulfillment]));
  for(const x of o.orderLines){const spec=x.specificationLabel??x.specificationId;
   wrapper.append(el('p',x.name+' · '+spec+' × '+x.quantity+'；单价 '+(x.unitPrice??'未知')+'；实际库存 '+(o.fulfillment==='virtual-inventory'?'实体库存不适用（目录无库存字段）':x.stockAtLeastOne===true?'至少一份已核（总库存未知）':x.availableStock??'未知')));
  }return wrapper;
 };
 const statusName=o=>({available:'当前已核可供选择，仍需确认',unknown:'未知／未验证',unavailable:'不可用'})[o.availability];

 let controller;
 const counterBuilder=typeof dependencies.counterQuery?.build==='function'?dependencies.counterQuery.build:null;
 let counterDraft={quantity:1,fulfillment:'pickup'},counterSerial=0,counterBusy=false,counterError=null,lastCounterQuery=null;
 const counterSelections=new Map();if(counterBuilder&&dependencies.initialQueries?.shopping)counterSelections.set(dependencies.initialQueries.shopping,{...counterDraft});
 const counterName=key=>{const x=counterSelections.get(key);return x?'原简餐 '+x.quantity+'份 · '+(x.fulfillment==='pickup'?'自取':'配送'):'原商品规格（需重新核验）'};
 const coverageRoot=typeof dependencies.api.readIntercityCoverage==='function'?el('section',null,{class:'choice-region','aria-label':'原跨城来源覆盖'}):null;
 const coveragePanel=coverageRoot?mountIntercityCoverageSection(coverageRoot,{readCoverage:()=>dependencies.api.readIntercityCoverage()}):null;
 const actualRoot=typeof dependencies.api.readActualEvidence==='function'?el('section',null,{class:'choice-region','aria-label':'本人原行程与到岗回执'}):null;
 const actualPanel=actualRoot?mountFormalActualSection(actualRoot,{readActualEvidence:dependencies.api.readActualEvidence}):null;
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
  const counterMode=!!counterBuilder&&s.domain==='shopping';
  if(counterMode){
   if(s.query!==lastCounterQuery){lastCounterQuery=s.query;counterDraft={...(counterSelections.get(s.query)??{quantity:'',fulfillment:'pickup'})};}
   query.type='hidden';query.required=false;f.append(query);
   const count=el('input',null,{id:'choice-counter-quantity',type:'number',min:'1',max:'20',step:'1',required:''}),fulfil=el('select',null,{id:'choice-counter-fulfillment'});
   count.value=String(counterDraft.quantity);count.disabled=disabled(s)||counterBusy;count.dataset.choiceFocus='counter-quantity';
   for(const [v,name] of [['pickup','原柜台自取'],['delivery','配送（原消费者接口未知）']]){const opt=el('option',name);opt.value=v;fulfil.append(opt)}fulfil.value=counterDraft.fulfillment;fulfil.disabled=disabled(s)||counterBusy;fulfil.dataset.choiceFocus='counter-fulfillment';
   count.addEventListener('input',()=>{counterDraft.quantity=count.value;counterSerial++;counterError=null});
   fulfil.addEventListener('change',()=>{counterDraft.fulfillment=fulfil.value;counterSerial++;counterError=null});
   add(f,el('p','原食品柜台简餐 · 原单份规格（未提供克重）'),el('label','数量（份）',{for:count.id}),count,el('label','履约方式',{for:fulfil.id}),fulfil,el('small','原柜台只支持单份原交易；多份、配送及逐行原子结算未核时不会提交。'));
   if(counterError)f.append(el('p',counterError,{role:'alert'}));
  }else add(f,queryLabel,query);
  const sort=el('select',null,{id:'choice-sort','aria-label':'排序方式'});
  for(const [id,name] of [['','按当前模式（多权重或稳定ID）'],...Object.entries(choiceDomains[s.domain].metrics).map(([k,[label,dir]])=>[k,label+' · '+(dir==='max'?'从小到大':'从大到小')])]){const option=el('option',name);option.value=id;sort.append(option)}
  sort.value=s.sortMetric??'';sort.disabled=disabled(s);sort.dataset.choiceFocus='sort-metric';f.append(el('label','单项排序（可选）',{for:'choice-sort'}),sort,el('small','单项排序暂不应用多权重；硬条件始终生效。'));
  const routeFilter=el('select',null,{id:'choice-route-filter','aria-label':'路线证据筛选'});
  for(const [id,label] of [['any','全部（明确路线未知）'],['current-verified','只看当前原动态通行已核'],['static-evidence','有原静态路径（含当前已核）'],['static-only','仅原静态路径，当前通行未知'],...(s.domain==='transport'?[['station-access-only','仅原两端站点步行（非全程）']]:[]),['unverified','缺原路径证据']]){const option=el('option',label);option.value=id;routeFilter.append(option)}
  routeFilter.value=s.routeFilter;routeFilter.disabled=disabled(s);routeFilter.dataset.choiceFocus='route-filter';
  f.append(el('label','路线证据筛选（不代替原业务资格）',{for:'choice-route-filter'}),routeFilter);
  const fields=el('fieldset',null);fields.disabled=disabled(s);fields.append(el('legend','可选硬条件和权重'));
  const filters={},weights={};
  for(const [metric,[label,dir]] of Object.entries(choiceDomains[s.domain].metrics)){
   const row=el('div',null,{class:'choice-field'});
   const filter=el('input',null,{type:'number',min:'0',step:['metres','areaM2','walkingMetres','rideMetres','commuteMetres','staticRouteMetres','stationAccessMetres','originStationWalkMetres','destinationStationWalkMetres'].includes(metric)?'any':'1',id:'choice-filter-'+metric,placeholder:'不限'});
   const weight=el('input',null,{type:'number',min:'0',max:'100',step:'1',id:'choice-weight-'+metric,placeholder:'默认'});
   filter.value=s.filters[metric]??'';weight.value=s.preferences[metric]??'';filter.dataset.choiceFocus='filter-'+metric;weight.dataset.choiceFocus='weight-'+metric;
   filters[metric]=filter;weights[metric]=weight;
   add(row,el('label',label+' · '+(dir==='max'?'不超过':'不少于'),{for:filter.id}),filter,el('label','推荐权重 0–100',{for:weight.id}),weight);fields.append(row);
  }
  f.append(fields);
  const controls=el('div',null,{class:'choice-actions'}),search=el('button','检索当前范围',{type:'submit'});search.disabled=disabled(s)||counterMode&&counterBusy;search.dataset.choiceFocus='search';
  controls.append(search,button('清除筛选和权重',()=>{controller.configure({query:query.value,filters:{},preferences:{},sortMetric:null,routeFilter:'any'});if(!counterMode&&query.value.trim())controller.search()},{disabled:disabled(s),key:'clear'}));f.append(controls);
  f.addEventListener('submit',async event=>{event.preventDefault();const values=x=>Object.fromEntries(Object.entries(x).filter(([,v])=>v.value!=='').map(([k,v])=>[k,Number(v.value)]));
   const settings={sortMetric:sort.value||null,routeFilter:routeFilter.value,filters:values(filters),preferences:values(weights)};
   let queryValue=query.value;
   if(counterMode){
    if(counterBusy)return;
    const quantity=Number(counterDraft.quantity),fulfillment=counterDraft.fulfillment;
    if(!Number.isSafeInteger(quantity)||quantity<1||quantity>20||!['pickup','delivery'].includes(fulfillment)){counterError='请选择1到20份和明确履约方式';render(controller.getState());return}
    const serial=++counterSerial;counterBusy=true;counterError=null;render(controller.getState());
    try{const built=await counterBuilder({quantity,fulfillment});if(serial!==counterSerial||controller.getState().domain!=='shopping')return;
     if(typeof built?.queryKey!=='string'||!/^basket:[a-f0-9]{64}$/.test(built.queryKey)||built.quantity!==quantity||built.fulfillment!==fulfillment)throw Error('query');
     queryValue=built.queryKey;counterSelections.set(queryValue,{quantity,fulfillment});
    }catch{if(serial===counterSerial)counterError='原商品规格或数量暂不能核验';return}
    finally{counterBusy=false;render(controller.getState())}
   }
   if(controller.configure({query:queryValue,...settings}))controller.search()});
  const profile=el('div',null,{class:'choice-actions','aria-label':'本人偏好保存'});
  profile.append(button('保存当前本人偏好',()=>{const values=x=>Object.fromEntries(Object.entries(x).filter(([,v])=>v.value!=='').map(([k,v])=>[k,Number(v.value)]));if(controller.configure({sortMetric:sort.value||null,routeFilter:routeFilter.value,filters:values(filters),preferences:values(weights)}))controller.savePreferences()},{disabled:disabled(s),key:'save-preference'}),
   button('应用已保存偏好',()=>{if(controller.applyPreferences()&&s.query)controller.search()},{disabled:disabled(s)||!s.savedProfile,key:'apply-preference'}),button('删除已保存偏好',()=>controller.clearSavedPreferences(),{disabled:disabled(s)||!s.savedProfile,key:'delete-preference'}));
  if(s.focusRegionId!==null&&!regionRoot)profile.append(button('恢复原业务默认范围',()=>controller.configure({focusRegionId:null}),{disabled:disabled(s),key:'clear-focus'}));
  const notice=el('p',s.status+(s.error?'：'+s.error:''),{role:s.error?'alert':'status','aria-live':'polite',class:'choice-status'});
  const results=el('section',null,{'aria-label':'检索结果'});
  if(s.result){
   const r=s.result;
   results.append(el('p','范围：'+r.scope.regionId+'；世界版本 '+r.scope.worldVersion+'；数据时间 '+r.scope.worldMs+' 游戏毫秒。'+(r.snapshotStale?'当前列表已是旧快照；仅刚核验的已选项有效，请刷新后再选择其他项。':r.complete?'本范围来源已声明完整。':s.domain==='jobs'?'本范围来源不完整，不代表全国最高工资。':'本范围来源不完整，不代表全国最低价。')));
   if(r.scopeReason)results.append(el('p',reasonLabels[r.scopeReason]??r.scopeReason,{role:'status'}));
   if(r.routeCoverage){const q=r.routeCoverage;results.append(el('p','路线证据：当前已核 '+q.currentVerified+'；仅静态 '+q.staticOnly+'；仅两端站点 '+q.stationAccessOnly+'；未核 '+q.unverified+'；无原路线字段 '+q.missing+'；路线不适用 '+q.notApplicable+'（不代表可达或不可达）。'));if(r.noCurrentRoute)results.append(el('p','没有同时已核当前路线及原业务的候选。可主动改看静态／未核证据；不会替换本人原起点或目的地。',{role:'status'}))}
   if(r.sort?.kind==='single-metric')results.append(el('p','当前单项排序：'+(choiceDomains[s.domain].metrics[r.sort.metric]?.[0]??r.sort.metric)+'；已核可用优先，未知不冒充最低。'));
   results.append(el('p','当前匹配 '+r.matched+' 项；硬条件未核验 '+(r.uncertainFilterCount??0)+' 项。'+(['shopping','housing','transport'].includes(s.domain)?(r.snapshotStale?'旧快照最低总价：':'本范围最低总价：')+(r.lowestTotalCost==null?'未知':r.lowestTotalCost+' 联邦币'):s.domain==='jobs'?(r.snapshotStale?'旧快照最高已核工资：':'本范围最高已核工资：')+(r.highestWage==null?'未知':r.highestWage+' 联邦币（原报价周期）'):'') ));
   const grid=el('div',null,{class:'choice-grid'});
   for(const o of r.options){
    const card=el('article',null,{class:'choice-card','aria-label':o.label});
    add(card,el('h3',o.label),el('p',statusName(o)),el('small','来源：'+o.source+'；更新 '+o.updatedAt+'；有效至 '+(o.expiresMotionMs!==undefined?o.expiresMotionMs+' 原运动毫秒':(o.expiresAt??'未知')+' 游戏毫秒')+'。'));
    if(o.routeStatus)card.append(el('p','路线证据：'+({'unverified':'未核','static-only':'仅原静态完整路径，实际通行未知','station-access-only':'仅原两端站点步行，不代表乘车或全程','current-verified':'原当前动态通行已核，未实际到场'})[o.routeStatus]));
    if(o.routeProof?.kind==='same-district-graph')card.append(el('p','原图静态 '+o.routeProof.hopCount+' 段，跨街块 '+o.routeProof.crossBlockHops+'；不是实际行进时间。'));
    if(o.stationSource)card.append(el('p','原线路来源：'+o.stationSource.mode+' '+o.stationSource.lineName+'；原站标记（非原乘车站台） '+o.stationSource.originStationName+' → '+o.stationSource.destinationStationName+'；出发端'+(o.stationSource.originWalkVerified?'静态已核':'未知')+'，到达端'+(o.stationSource.destinationWalkVerified?'静态已核':'未知')+'；实际运营、票价、座位、车次、乘车、ETA及到场均未知。'));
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
   if(s.canReadRouteEvidence&&o.routeStatus==='static-only'&&o.routeProof)actions.append(button('只读复核原路径证据（不确认业务）',()=>controller.recheckRouteEvidence(),{disabled:disabled(s),key:'route-review'}));
   actions.append(button('重新核验价格与资格',()=>controller.validate(),{disabled:disabled(s)||o.availability!=='available',key:'validate'}));
   actions.append(button('确认并交给原业务入口',()=>controller.confirm(),{disabled:disabled(s)||!s.canConfirm||s.confirmed,key:'confirm'}));selection.append(actions);
   if(!s.canConfirm)selection.append(el('small','未知、未核验、预览或结果不明时不会提交任何交易。'));
   if(s.uncertainOutcome&&s.canRecoverReceipt)selection.append(button(s.nativeReceiptRecovery?'仅查询原租购回执（不重提）':s.paidReceiptRecovery?'仅查询原车票回执（不重提）':'仅查询原订单回执（不重提）',()=>controller.recoverExactReceipt(),{disabled:s.busy,key:'recover-receipt'}));
  }else selection.append(el('p','先手动选择一个候选。推荐不会自动购买、申请、签约或出发。'));
  const history=el('section',null,{'aria-label':'收藏及上次选择'});history.append(el('h3','收藏和上次选择'));
  if(s.last)history.append(button('重新检索上次选择 '+(counterMode?counterName(s.last.query):s.last.query)+(s.last.focusRegionId?' · '+s.last.focusRegionId:''),()=>controller.revisit(s.last),{disabled:disabled(s),key:'revisit'}));
  const favorites=el('div',null,{class:'choice-actions'});for(let i=0;i<s.favorites.length;i++){const x=s.favorites[i];favorites.append(button((counterMode?counterName(x.query):x.query)+' · '+x.id+(x.focusRegionId?' · '+x.focusRegionId:''),()=>controller.revisit(x),{disabled:disabled(s),key:'saved-'+i}))}
  history.append(favorites);
  regionPicker?.setState({disabled:disabled(s),focusRegionId:s.focusRegionId});multi?.update(s,disabled(s));coveragePanel?.update(disabled(s));actualPanel?.update({visible:s.domain==='transport',blocked:disabled(s),scopeKey:s.result?.scope?JSON.stringify(s.result.scope):null});
  root.replaceChildren(title,domainNav,modes,...(regionRoot?[regionRoot]:[]),f,profile,notice,results,comp,selection,history,...(s.domain==='transport'&&coverageRoot?[coverageRoot]:[]),...(s.domain==='transport'&&actualRoot?[actualRoot]:[]),...(multiRoot?[multiRoot]:[]),...(splitRoot&&s.domain==='shopping'?[splitRoot]:[]));
  if(focused){for(const x of root.querySelectorAll('[data-choice-focus]'))if(x.dataset.choiceFocus===focused&&!x.disabled){x.focus({preventScroll:true});break}}
 }
 controller=createChoiceInteraction({...dependencies,onChange:render});render(controller.getState());
 return split?Object.assign({},controller,{split}):controller;
}
