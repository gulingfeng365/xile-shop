import {choiceReasonLabels as reasonLabels} from './xl-choice-01-reasons.mjs';
// Optional multi-region search section of the SAME choice panel. Main
// user's current query, hard filters and weights are reused; no second
// ranking/transaction system or automatic confirmation is introduced.
import {choiceDomains} from './xl-choice-01-interaction.mjs';
const key=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const copy=x=>structuredClone(x);
const stateName={complete:'已核范围',incomplete:'来源不完整',denied:'原owner未授权',unverified:'未核',changed:'版本或授权已变化',truncated:'候选预算截断','unread-budget':'预算达限，未读取候选'};
export function mountRegionalChoiceSection(root,{api,limit=25}={}){
 if(typeof api?.readRegions!=='function'||typeof api?.search!=='function'||typeof api?.validateOriginalSelection!=='function')throw Error('regional original read adapters required');
 const doc=root.ownerDocument,el=(tag,text,attrs={})=>{const x=doc.createElement(tag);if(text!=null)x.textContent=String(text);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);return x};
 let serial=0,abort=null,disabled=false,busy=false,base=null,baseKey=null,selection=null,selectedDistricts=[],path=[],regions=[],result=null,picked=null,verified=null,showCoverage=false,message='请选择明确跨区范围；不会自动检索或提交';
 const button=(text,id,fn,off=false)=>{const b=el('button',text,{type:'button'});b.dataset.choiceFocus=id;b.disabled=disabled||busy||off;b.addEventListener('click',fn);return b};
 const reset=()=>{abort?.abort();abort=null;serial++;busy=false;result=null;picked=null;verified=null;showCoverage=false};
 function render(){
  const focus=doc.activeElement?.dataset?.choiceFocus,controls=el('div',null,{class:'choice-actions'});
  controls.append(button('全部296行政区（逐区原授权）','multi-federal',()=>choose({kind:'federal',id:'YD'})),button('浏览州、市、区','multi-browse',()=>load('YD',[])));
  if(path.length){
   controls.append(button('返回上级','multi-back',()=>load(path.length>1?path[path.length-2].id:'YD',path.slice(0,-1))));
   const last=path.at(-1);if(last.tier==='state'||last.tier==='city')controls.append(button('选择'+last.name+'全部区','multi-group',()=>choose({kind:last.tier,id:last.id})));
  }
  const list=el('div',null,{class:'choice-grid','aria-label':'原行政范围'});
  for(const r of regions){if(r.tier==='district'){
    list.append(button((selectedDistricts.includes(r.id)?'移除 ':'加入 ')+r.name,'multi-area-'+r.id,()=>{const i=selectedDistricts.indexOf(r.id);if(i>=0)selectedDistricts.splice(i,1);else selectedDistricts.push(r.id);choose(selectedDistricts.length?{kind:'districts',ids:[...selectedDistricts]}:null,true)}));
   }else list.append(button(r.name,'multi-area-'+r.id,()=>load(r.id,[...path,r])));
  }
  const selectedText=selection?.kind==='districts'?selection.ids.join(' / '):selection?.id??'未选择';
  const search=el('div',null,{class:'choice-actions'});search.append(button('检索所选跨区范围','multi-search',()=>request(false),!selection||!base?.query));
  const status=el('p',message,{role:'status','aria-live':'polite'}),out=el('section',null,{'aria-label':'跨区结果'});
  if(result){
   const r=result,counts={};
   for(const v of r.regionCoverage)counts[v.status]=(counts[v.status]??0)+1;
   out.append(el('p','明确范围 '+r.regions+' 区：'+Object.entries(counts).map(([k,n])=>(stateName[k]??k)+' '+n).join('；')+'。'),
    el('p',base?.domain==='jobs'?'全范围最高已核工资：'+(r.highestWage==null?'未知':r.highestWage+' 联邦币（原报价周期）')+'；已核候选子集已见最高：'+(r.knownAvailableSubsetMaxWage==null?'未知':r.knownAvailableSubsetMaxWage+' 联邦币（原报价周期）')+'（不代表全范围最高）':'全范围最低已核总价：'+(r.lowestTotalCost==null?'未知':r.lowestTotalCost+' 联邦币')+'；已核可用候选子集已见最低：'+(r.knownAvailableSubsetMin==null?'未知':r.knownAvailableSubsetMin+' 联邦币')+'（不代表全范围最低）'),
    el('p','当前匹配 '+r.matched+' 项；硬条件未核 '+r.uncertainFilterCount+'，'+(r.searchLimited?'候选预算截断':'未截断')+'。'));
   if(r.scopeReason&&Object.hasOwn(reasonLabels,r.scopeReason))out.append(el('p',reasonLabels[r.scopeReason],{role:'status'}));
   const w=r.sourceWorksiteCoverage;if(base?.domain==='jobs'&&w&&[w.originalRegisteredFirms,w.sourceMappedFirms,w.unmappedFirms,w.unmappedNativePlayerSlots].every(n=>Number.isSafeInteger(n)&&n>=0)&&w.originalRegisteredFirms===w.sourceMappedFirms+w.unmappedFirms&&w.unmappedNativePlayerSlots===w.unmappedFirms*5)out.append(el('p','原全国登记单位 '+w.originalRegisteredFirms+'；原公开地点已核 '+w.sourceMappedFirms+'；未映射 '+w.unmappedFirms+' 单位／'+w.unmappedNativePlayerSlots+' 原玩家槽（非在岗人数）。'));
   const h=r.housingSourceCoverage;if(base?.domain==='housing'&&h&&h.originalOldCatalogueUnits===1890&&Number.isSafeInteger(h.originalCurrentQuotedUnits)&&h.originalCurrentQuotedUnits>=0&&h.originalCurrentQuotedUnits<=1890&&Number.isSafeInteger(h.originalReviewedRightsCities)&&h.originalReviewedRightsCities>=0&&h.originalReviewedRightsCities<=63&&h.originalUnreviewedRightsCities===63-h.originalReviewedRightsCities&&h.actualLegalAreaKnown===null&&h.actualBedCapacityKnown===null&&h.actualEntryVerified===null){out.append(el('p','原旧目录 '+h.originalOldCatalogueUnits+'；当前原报价 '+h.originalCurrentQuotedUnits+'；独立原权利完整审阅 '+h.originalReviewedRightsCities+' 市，未完整 '+h.originalUnreviewedRightsCities+' 市。实际合法使用面积、床位及可进入未知。'));if(h.hasExistingTitle===true||h.hasActiveLease===true)out.append(el('p','本人已有当前原产权或有效原租约，原市场不提供新租购报价；不是全国无房。'));}
   if(r.routeCoverage){const q=r.routeCoverage;out.append(el('p','路线证据：当前已核 '+q.currentVerified+'；仅静态 '+q.staticOnly+'；仅两端站点 '+q.stationAccessOnly+'；未核 '+q.unverified+'；无原路线字段 '+q.missing+'；路线不适用 '+q.notApplicable+'。'));if(r.noCurrentRoute)out.append(el('p','当前无同时已核路线及原业务的候选；可主动改变路线筛选，不替换原起点。',{role:'status'}))}
   if(r.regionCoverage.length)out.append(button(showCoverage?'收起逐区状态':'显示全部逐区状态','multi-coverage',()=>{showCoverage=!showCoverage;render()}));
   if(showCoverage){const ul=el('ul');for(const x of r.regionCoverage)ul.append(el('li',x.name+'（'+x.regionId+'）：'+(stateName[x.status]??x.status)+'；来源候选 '+(x.candidateCount??'未知')+'；已读 '+x.loadedCount+(x.reason?'；'+(reasonLabels[x.reason]??x.reason):'')));out.append(ul)}
   const grid=el('div',null,{class:'choice-grid'});
   for(const o of r.options){
    const card=el('article',null,{class:'choice-card'});
    card.append(el('h4',o.regionName+' · '+o.label),el('p',o.availability==='available'?'当前原候选已核，仍须原区复核':o.availability==='unknown'?'未知／未核':'不可用'),el('p','原ID '+o.originalId+'；版本 '+o.version));
    if(o.routeStatus)card.append(el('p','路线证据：'+({'unverified':'未核','static-only':'仅原静态路径，实际通行未知','station-access-only':'仅原两端站点步行，不代表全程','current-verified':'原当前动态通行已核，未实际到场'})[o.routeStatus]));
    if(o.reason)card.append(el('p',reasonLabels[o.reason]??o.reason));
    if(o.routeProof?.kind==='same-district-graph')card.append(el('p','原图静态 '+o.routeProof.hopCount+' 段，跨街块 '+o.routeProof.crossBlockHops+'；非实际行进。'));
    if(o.stationSource)card.append(el('p','原线路：'+o.stationSource.lineName+' · 原站标记（非乘车站台） '+o.stationSource.originStationName+' → '+o.stationSource.destinationStationName+'；原运营、票价、座位、乘车及到场未知'));
    if(o.source==='original-native-market-single-portion-v1'&&Array.isArray(o.orderLines))for(const l of o.orderLines)card.append(el('p',l.name+' · '+l.specificationLabel+' × '+l.quantity+'；'+(l.stockAtLeastOne===true?'至少一份已核（总库存未知）':'库存未知')));
    for(const [k,[name]] of Object.entries(choiceDomains[base.domain].metrics))card.append(el('p',name+'：'+(o.metrics[k]??'未知')));
    if(Array.isArray(o.reasons))for(const reason of o.reasons)card.append(el('small',(choiceDomains[base.domain].metrics[reason.metric]?.[0]??reason.metric)+' 权重 '+reason.weight+'；贡献 '+(reason.contribution==null?'未知':reason.contribution.toFixed(2))));
    card.append(button('自主选择此原区候选','multi-select-'+o.id,()=>{picked=o;verified=null;message='本人选择原区 '+o.regionId+'；仍需原区复核';render()}));grid.append(card)
   }
   out.append(grid);if(r.nextCursor)out.append(button('加载跨区下一页','multi-more',()=>request(true)));
  }
  const detail=el('section',null,{'aria-label':'原区重新核验'});
  if(picked){
   detail.append(el('p','本人所选：'+picked.regionName+' · '+picked.label),button('重新核验此原区','multi-verify',verify,picked.availability!=='available'));
   if(verified)detail.append(el('p','原区 '+verified.ownerInput.scope.regionId+' 已复核当前候选；'+(verified.confirmationPolicy==='review-only'?'只读审阅，须本人返回同一原业务，通用确认未接入。':'仍需本人经同一原业务确认。')+'此处不提交任何交易。'));
  }
  root.replaceChildren(el('h3','跨市／州／全国范围比较'),el('p','沿用上方本人查询、硬条件与权重。当前明确范围：'+selectedText),controls,list,search,status,out,detail);
  if(focus)for(const x of root.querySelectorAll('[data-choice-focus]'))if(x.dataset.choiceFocus===focus&&!x.disabled){x.focus({preventScroll:true});break}
 }
 function choose(next,keep=false){if(disabled||busy)return;reset();selection=next;if(!keep)selectedDistricts=[];message='范围已选择；等待本人检索';render()}
 async function load(parent,nextPath){
  if(disabled||busy)return;abort?.abort();const controller=new AbortController();abort=controller;const n=++serial;busy=true;regions=[];render();
  try{const r=await api.readRegions(parent,{signal:controller.signal}),tier=nextPath.length===0?'state':nextPath.length===1?'city':'district';
   if(n!==serial)return;
   if(r?.ok!==true||r.region?.id!==parent||r.authorizesBusiness!==false||!Array.isArray(r.rows)||r.rows.length>100||r.rows.some(x=>!key(x.id)||x.parentId!==parent||x.tier!==tier||typeof x.name!=='string'||!x.name)||new Set(r.rows.map(x=>x.id)).size!==r.rows.length){message='原公开目录未核；不生成范围';return}
   path=nextPath;regions=r.rows;message='原公开地区可浏览，私有业务尚未授权';
  }catch{if(n===serial)message='原公开目录读取失败'}finally{if(abort===controller)abort=null;if(n===serial){busy=false;render()}}
 }
 async function request(append){
  if(disabled||busy||!selection||!base?.query||append&&!result?.nextCursor)return;
  abort?.abort();const controller=new AbortController();abort=controller;const previous=append?result:null,cursor=previous?.nextCursor??null,n=++serial;busy=true;message='逐区核原授权与候选…';if(!append){result=null;picked=null;verified=null}render();
  try{
   const r=await api.search({...copy(base),selection:copy(selection),limit,cursor},{signal:controller.signal});
   if(n!==serial)return;
   if(r?.ok!==true||r.authorizesWrite!==false||!Array.isArray(r.options)||!Array.isArray(r.regionCoverage)){result=null;picked=null;verified=null;message='区域授权、范围或版本已变化；请重新检索，不续用旧页';return}
   const all=[...(previous?.options??[]),...r.options];
   if(new Set(all.map(x=>x.id)).size!==all.length){result=null;picked=null;verified=null;message='结果变动，请重检';return}
   result={...r,options:all};message=r.complete?'全明确范围来源已核，仍须原区确认':base?.domain==='jobs'?'仅显示已核候选子集；其他区/报价未核，不代表全范围最高工资':'仅显示已核候选子集；其他区/报价未核，不代表全范围最低';
  }catch{if(n===serial){result=null;picked=null;verified=null;message='原来源读取中断；未提交交易'}}finally{if(abort===controller)abort=null;if(n===serial){busy=false;render()}}
 }
 async function verify(){
  if(disabled||busy||!picked||picked.availability!=='available')return;
  const n=++serial,old=picked;busy=true;verified=null;render();
  try{const r=await api.validateOriginalSelection({id:old.id,version:old.version});if(n!==serial)return;
   if(r?.ok!==true||r.authorizesWrite!==false||r.ownerInput?.scope?.regionId!==old.regionId||r.ownerInput?.id!==old.originalId||r.ownerInput?.version!==old.version){result=null;picked=null;message='原区授权/报价已变化；不能确认，请重检';return}
   verified=r;message='同原区原版本复核完成；未提交交易';
  }catch{if(n===serial){result=null;picked=null;message='原区复核失败；未提交交易'}}finally{if(n===serial){busy=false;render()}}
 }
 render();
 return {update(settings,off){const s={domain:settings.domain,query:settings.query,mode:settings.mode,sortMetric:settings.sortMetric,routeFilter:settings.routeFilter,filters:settings.filters,preferences:settings.preferences};const k=JSON.stringify(s);
  if(k!==baseKey){reset();base=copy(s);baseKey=k;message='本人查询设置已变化；请主动重检跨区范围'}
  disabled=!!off;render()}};
}
