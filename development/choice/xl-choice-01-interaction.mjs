// Browser-independent controller for the four choice views, not a new owner.
// All search, details and confirmation calls stay on injected authorized APIs.
export const choiceDomains=Object.freeze({
 shopping:{label:'购物',queryLabel:'商品及规格',metrics:{totalCost:['总价（联邦币）','max'],goodsSubtotal:['商品小计（联邦币）','max'],deliveryFee:['配送费（联邦币）','max'],taxCost:['税费（联邦币）','max'],mandatoryFees:['其他必要费用（联邦币）','max'],metres:['距离（米）','max'],deliveryMs:['到货耗时（毫秒）','max'],quality:['品质（原来源尺度）','min'],staticRouteMetres:['原静态路径（米，非当前通行）','max']}},
 jobs:{label:'求职',queryLabel:'职业及岗位',metrics:{wage:['工资（联邦币，原报价周期）','min'],netIncome:['净收入（联邦币，原报价周期）','min'],workMs:['工时（毫秒）','max'],commuteMs:['通勤耗时（毫秒）','max'],commuteMetres:['当前已核通勤距离（米）','max'],staticRouteMetres:['原静态通勤路径（米）','max']}},
 housing:{label:'租购住房',queryLabel:'住房类型及租售条件',metrics:{totalCost:['总价（联邦币，同一报价周期）','max'],areaM2:['使用面积（平方米）','min'],bedCapacity:['原独立已核床位','min'],metres:['距离（米）','max'],staticRouteMetres:['原静态路径（米，非当前通行）','max']}},
 transport:{label:'出行',queryLabel:'起点与目的地',metrics:{durationMs:['耗时（毫秒）','max'],totalCost:['总费用（联邦币）','max'],transfers:['换乘次数','max'],walkingMetres:['步行距离（米）','max'],rideMetres:['已核单段车程（米）','max'],staticRouteMetres:['原静态路径（米，非当前通行）','max'],stationAccessMetres:['原两端站点静态步行（米，非全程）','max'],originStationWalkMetres:['原出发端静态步行（米）','max'],destinationStationWalkMetres:['原到达端静态步行（米）','max']}}
});
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const copy=x=>structuredClone(x);
const same=(a,b)=>['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a?.[k]===b?.[k]);
// A changing clock is normal. Explicit revalidation still reads current original
// authority and exact option version; never demand the clock stand still.
const sameLogical=(a,b)=>a&&b&&['epochId','regionId','actorScope'].every(k=>a[k]===b[k])&&a.worldVersion>=b.worldVersion&&a.worldMs>=b.worldMs&&
 ((a.motionMs===undefined&&b.motionMs===undefined)||(Number.isSafeInteger(a.motionMs)&&Number.isSafeInteger(b.motionMs)&&a.clockRevision>=b.clockRevision&&a.motionMs>=b.motionMs));
const isOption=x=>key(x?.id)&&key(x.version)&&key(x.label)&&['available','unknown','unavailable'].includes(x.availability)&&x.metrics&&typeof x.metrics==='object';
const sameTerms=(a,b)=>a?.source===b?.source&&a?.confirmationPolicy===b?.confirmationPolicy&&a?.fulfillment===b?.fulfillment&&a?.routeStatus===b?.routeStatus&&JSON.stringify(a?.routeProof)===JSON.stringify(b?.routeProof)&&JSON.stringify(a?.stationSource)===JSON.stringify(b?.stationSource)&&JSON.stringify(a?.metrics)===JSON.stringify(b?.metrics)&&JSON.stringify(a?.orderLines)===JSON.stringify(b?.orderLines);
const savedEntry=x=>key(x?.id)&&key(x.query)&&(x.focusRegionId===undefined||x.focusRegionId===null||key(x.focusRegionId));
const cleanSaved=x=>({id:x.id,query:x.query,...(Object.hasOwn(x,'focusRegionId')?{focusRegionId:x.focusRegionId}:{})});
const routeFilters=new Set(['any','current-verified','static-only','static-evidence','station-access-only','unverified']);
const sanitizeSettings=(domain,x)=>{
 if(!x||!routeFilters.has(x.routeFilter??'any')||!['recommended','self'].includes(x.mode)||!(x.focusRegionId===null||key(x.focusRegionId))||!(x.sortMetric===null||typeof x.sortMetric==='string'&&Object.hasOwn(choiceDomains[domain].metrics,x.sortMetric)))return null;
 const valid=(obj,weights)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.entries(obj).every(([k,v])=>Object.hasOwn(choiceDomains[domain].metrics,k)&&typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=Number.MAX_SAFE_INTEGER&&(weights?Number.isSafeInteger(v)&&v<=100:true));
 if(!valid(x.filters,false)||!valid(x.preferences,true))return null;
 return {mode:x.mode,routeFilter:x.routeFilter??'any',focusRegionId:x.focusRegionId,sortMetric:x.sortMetric,filters:{...x.filters},preferences:{...x.preferences}};
};
function readSaved(storage,k){
 try{const x=JSON.parse(storage?.getItem(k)??'{}'),out={};for(const d of Object.keys(choiceDomains)){
  out[d]={favorites:Array.isArray(x?.[d]?.favorites)?x[d].favorites.filter(savedEntry).slice(0,100).map(cleanSaved):[],last:savedEntry(x?.[d]?.last)?cleanSaved(x[d].last):null,profile:sanitizeSettings(d,x?.[d]?.profile)};
 }return out}catch{return Object.fromEntries(Object.keys(choiceDomains).map(d=>[d,{favorites:[],last:null,profile:null}]))}
}
export function createChoiceInteraction({api,storage,storageKey,limit=10,initialQueries={},onChange=()=>{}}={}){
 if(typeof api?.readScope!=='function'||typeof api?.searchOptions!=='function'||typeof api?.validateSelection!=='function'||
    !key(storageKey)||!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('authorized choice UI adapter required');
 const saved=readSaved(storage,storageKey),start='shopping';
 const s={domain:start,mode:'recommended',sortMetric:null,routeFilter:'any',focusRegionId:null,query:initialQueries[start]??'',filters:{},preferences:{},result:null,selected:null,checked:null,comparison:[],
  busy:false,status:'尚未检索',error:null,uncertainOutcome:false,confirmed:false,canConfirm:false};
 let serial=0,searchAbort=null;
 const snapshot=()=>copy({...s,canReadRouteEvidence:typeof api.getOptionDetails==='function',canRecoverReceipt:!!pendingReceiptReview&&typeof (pendingReceiptKind==='native-housing'?api.readNativeHousingReceipt:pendingReceiptKind==='paid-waiting'?api.readPaidWaitingReceipt:api.readExactBasketReceipt)==='function',nativeReceiptRecovery:pendingReceiptKind==='native-housing',paidReceiptRecovery:pendingReceiptKind==='paid-waiting',favorites:saved[s.domain]?.favorites??[],last:saved[s.domain]?.last??null,savedProfile:saved[s.domain]?.profile??null});
 const emit=()=>{onChange(snapshot())};
 const save=()=>{try{if(typeof storage?.setItem!=='function')return false;storage.setItem(storageKey,JSON.stringify(saved));return true}catch{return false}};
 const markStale=scope=>{if(s.result&&!same(scope,s.result.scope)){s.result.snapshotStale=true;s.result.nextCursor=null;s.comparison=[]}};
 const clearSelection=()=>{s.selected=null;s.checked=null;s.confirmed=false;s.canConfirm=false};
 const reset=()=>{s.result=null;s.comparison=[];clearSelection();s.error=null};
 const begin=status=>{s.busy=true;s.error=null;s.status=status;emit();return ++serial};
 const active=n=>n===serial;
 const finish=(n,status,error=null)=>{if(!active(n))return;s.busy=false;s.status=status;s.error=error;emit()};
 const cancel=()=>{searchAbort?.abort();searchAbort=null;serial++;s.busy=false};
 const readRequest=async(cursor,scope,signal)=>api.searchOptions({domain:s.domain,scope,query:s.query,mode:s.mode,sortMetric:s.sortMetric,routeFilter:s.routeFilter,filters:s.filters,preferences:s.preferences,limit,cursor},{signal});
 const deniedScopeMessage=code=>({'original-formal-transport-role-required':'尚未核验本人原正式票务角色；预览角色不能借用正式车票、座位或候车权限','original-player-session-unverified':'本人原角色或会话授权尚未核验','original-domain-owner-unavailable':'该原业务来源尚未接入或未授权','original-domain-scope-unverified':'当前原业务范围或角色未核验','original-player-scope-changed':'本人原角色、时钟或范围已经变化，请重新检索'})[code]??'原来源暂不可核验';
 const readScope=(domain,opts={})=>api.readScope(domain,{...opts,regionId:s.focusRegionId});
 const inputValid=(o,weights)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.entries(o).every(([k,v])=>Object.hasOwn(choiceDomains[s.domain].metrics,k)&&typeof v==='number'&&Number.isFinite(v)&&v>=0&&(weights?Number.isSafeInteger(v)&&v<=100:true));
 let pendingOwner=false,pendingReceiptReview=null,pendingReceiptKind=null;
 async function search({append=false}={}){
  if(pendingOwner||s.uncertainOutcome)return;
  if(!key(s.query)){s.error='请填写明确的检索条件';emit();return}
  const cursor=append?s.result?.nextCursor:null;
  if(append&&!cursor)return;
  if(append&&s.result?.snapshotStale)return;
  searchAbort?.abort();const controller=new AbortController();searchAbort=controller;
  const previous=append?s.result:null,n=begin('正在读取原来源…');
  if(!append)reset();
  try{
   const scope=await readScope(s.domain,{signal:controller.signal});
   if(!active(n))return;
   if(scope?.authorized===false){reset();finish(n,'不能读取当前选项',deniedScopeMessage(scope.code));return}
   if(!scope||!key(scope.regionId)||!key(scope.epochId)||s.focusRegionId!==null&&scope.regionId!==s.focusRegionId)throw Error('scope');
   if(previous&&!same(previous.scope,scope)){reset();finish(n,'数据版本已变化','请重新检索，不拼接旧页');return}
   const r=await readRequest(cursor,scope,controller.signal);
   if(!active(n))return;
   if(r?.ok!==true||!same(r.scope,scope)||r.query!==s.query||r.mode!==s.mode||s.routeFilter!=='any'&&r.routeFilter!==s.routeFilter||s.sortMetric!==null&&(r.sort?.kind!=='single-metric'||r.sort.metric!==s.sortMetric)||!Array.isArray(r.options)||!r.options.every(isOption)||r.authorizesWrite!==false){
    reset();finish(n,'不能读取当前选项',r?.code==='cursor-stale'?'结果已更新，请重新检索':'原来源暂不可核验');return
   }
   const options=previous?[...previous.options,...r.options]:r.options;
   if(new Set(options.map(o=>o.id)).size!==options.length){reset();finish(n,'结果已更新','分页出现重复选项，请重新检索');return}
   s.result={...r,options};clearSelection();
   finish(n,r.noCurrentRoute?'当前无同时已核路线及业务候选；可查看静态/未核证据，不会替换原起点':options.length?'请选择和比较选项':'当前检索范围无匹配选项');
  }catch{if(active(n)){reset();finish(n,'读取失败','网络中断或来源不可用；未提交任何交易')}}
  finally{if(searchAbort===controller)searchAbort=null}
 }
 async function validate(){
  if(!s.selected||!s.result||pendingOwner||s.uncertainOutcome||s.selected.availability!=='available')return;
  const picked=s.selected,prior=s.result.scope,n=begin('正在重新核验价格、资格与版本…');
  s.checked=null;s.canConfirm=false;s.confirmed=false;
  try{
   const scope=await readScope(s.domain);
   if(!active(n))return;
   if(!sameLogical(scope,prior)){reset();finish(n,'角色或世界范围已变化','请重新检索并选择');return}
   markStale(scope);
   const r=await api.validateSelection({domain:s.domain,scope,query:s.query,id:picked.id,version:picked.version});
   if(!active(n))return;
   if(r?.ok!==true||r.authorizesWrite!==false||r.requiresOriginalOwnerConfirmation!==true||!isOption(r.option)||r.option.id!==picked.id||r.option.version!==picked.version||r.option.availability!=='available'||
      !sameTerms(r.option,picked)){
    if(isOption(r?.option)&&r.option.id===picked.id){
      s.result.options=s.result.options.map(o=>o.id===picked.id?r.option:o);
      s.comparison=s.comparison.map(o=>o.id===picked.id?r.option:o);
      s.selected=r.option;
    }else clearSelection();
    finish(n,'原条件无法确认','价格、资格或版本可能改变；请检查新条件并主动重新核验');return
   }
   s.selected=r.option;s.checked={scope,id:picked.id,version:picked.version};
   if(Array.isArray(r.option.orderLines)){
    // A general basket must never fall back to a legacy shownTotal callback.
    // Prepare is a read-only owner capability check; true commit/replay is
    // exclusively the original atomic line-digest endpoint when installed.
    if(typeof api.prepareExactBasket==='function'&&typeof api.confirmExactBasketSelection==='function'){
     const p=await api.prepareExactBasket({domain:s.domain,scope,query:s.query,id:picked.id,version:picked.version});
     if(!active(n))return;
     if(p?.ok===true&&p.readyToConfirm===true&&p.review?.id===picked.id&&p.review?.version===picked.version&&key(p.review.lineDigest)&&key(p.review.quoteDigest)){
      s.checked.review=p.review;s.canConfirm=true
     }
    }
    finish(n,s.canConfirm?'已逐行核验；请选择是否提交原原子结算':'已核验报价；原逐行原子结算能力未接入，禁止提交');return
   }
   if(r.option.confirmationPolicy==='review-only'){finish(n,'已重新核验；本预览不提供交易或申请');return}
   if(r.option.confirmationPolicy==='original-native-housing'){
    if(typeof api.prepareNativeHousingSelection==='function'&&typeof api.confirmNativeHousingSelection==='function'){
     const p=await api.prepareNativeHousingSelection({domain:s.domain,scope,query:s.query,id:picked.id,version:picked.version});
     if(!active(n))return;
     if(p?.ok===true&&p.readyToConfirm===true&&p.authorizesWrite===false&&p.requiresOriginalRoleScope===true&&p.review?.id===picked.id&&p.review?.version===picked.version&&/^[a-f0-9]{64}$/.test(p.review.quoteDigest)&&['rent','buy'].includes(p.review.operation)&&picked.id.endsWith(':'+p.review.operation)){s.checked.review=p.review;s.canConfirm=true}
    }
    finish(n,s.canConfirm?'原租购价格与权利已核，请自行确认交给原原子交易':'原租购原子交易能力未接入，禁止提交');return
   }
   if(r.option.confirmationPolicy==='original-paid-waiting'){
    if(typeof api.preparePaidWaitingSelection==='function'&&typeof api.confirmPaidWaitingSelection==='function'){
     const p=await api.preparePaidWaitingSelection({domain:s.domain,scope,query:s.query,id:picked.id,version:picked.version});
     if(!active(n))return;
     if(p?.ok===true&&p.readyToConfirm===true&&p.authorizesWrite===false&&p.requiresOriginalPaidWaitingOwner===true&&p.review?.id===picked.id&&p.review?.version===picked.version&&/^[a-f0-9]{64}$/.test(p.review.offerDigest)&&picked.id==='paid-bus:'+p.review.route&&Number.isSafeInteger(p.review.sequence)&&p.review.sequence>0){s.checked.review=p.review;s.canConfirm=true}
    }
    finish(n,s.canConfirm?'原当前候车票价及座位门控已核，请自行确认交给原票务':'原当前候车票务确认能力未接入，禁止提交');return
   }
   s.canConfirm=typeof api.confirmSelection==='function';
   finish(n,s.canConfirm?'已重新核验，请自行确认交给原业务入口':'已重新核验；本预览不提供交易或申请');
  }catch{finish(n,'核验失败','网络中断；未提交任何交易')}
 }
 async function recheckRouteEvidence(){
  if(s.busy||pendingOwner||s.uncertainOutcome||!s.selected?.routeProof||s.selected.routeStatus!=='static-only'||typeof api.getOptionDetails!=='function'||!s.result)return;
  const picked=s.selected,prior=s.result.scope,n=begin('正在仅复核原静态路径证据…');
  s.checked=null;s.canConfirm=false;s.confirmed=false;
  try{
   const scope=await readScope(s.domain);
   if(!active(n))return;
   if(!sameLogical(scope,prior)){reset();finish(n,'角色或世界范围已变化','请重新检索并选择');return}
   markStale(scope);
   const r=await api.getOptionDetails({domain:s.domain,scope,query:s.query,id:picked.id});
   if(!active(n))return;
   if(r?.ok!==true||r.authorizesWrite!==false||!same(r.scope,scope)||r.query!==s.query||!isOption(r.option)||r.option.id!==picked.id){
    clearSelection();finish(n,'原路径来源无法核验','未授权或来源不可用；没有提交业务');return
   }
   s.selected=r.option;
   s.result.options=s.result.options.map(o=>o.id===picked.id?r.option:o);
   s.comparison=s.comparison.map(o=>o.id===picked.id?r.option:o);
   if(r.option.version!==picked.version||!sameTerms(r.option,picked)||r.option.routeStatus!=='static-only'){
    finish(n,'原路径证据已变化','请重新检索；不替换目标或确认业务');return
   }
   finish(n,'原静态路径证据已复核；实际通行与业务资格仍未知，未确认业务');
  }catch{finish(n,'原路径复核失败','没有提交业务，原证据未获当前核验')}
 }
 async function confirm(){
  if(s.busy||pendingOwner||s.uncertainOutcome||s.confirmed||!s.checked||!s.canConfirm)return;
  const checked=s.checked,domain=s.domain,query=s.query,picked=s.selected,exact=Array.isArray(picked?.orderLines),nativeHousing=picked?.confirmationPolicy==='original-native-housing',paidWaiting=picked?.confirmationPolicy==='original-paid-waiting';
  if(picked?.confirmationPolicy==='review-only'||(exact?(!checked.review||typeof api.confirmExactBasketSelection!=='function'):nativeHousing?(!checked.review||typeof api.confirmNativeHousingSelection!=='function'):paidWaiting?(!checked.review||typeof api.confirmPaidWaitingSelection!=='function'):typeof api.confirmSelection!=='function'))return;
  pendingOwner=true;s.canConfirm=false;s.checked=null;
  const n=begin('再次核验后交给原业务入口…');let submitted=false;
  try{
   const scope=await readScope(domain);
   if(!sameLogical(scope,checked.scope)){reset();finish(n,'角色或世界范围已变化','未提交，请重新检索');return}
   markStale(scope);
   const r=await api.validateSelection({domain,scope,query,id:checked.id,version:checked.version});
   if(r?.ok!==true||r.authorizesWrite!==false||r.requiresOriginalOwnerConfirmation!==true||!isOption(r.option)||r.option.id!==checked.id||
      r.option.version!==checked.version||r.option.availability!=='available'||!sameTerms(r.option,picked)){
    if(isOption(r?.option)&&r.option.id===checked.id){s.selected=r.option;s.result.options=s.result.options.map(o=>o.id===checked.id?r.option:o)}
    finish(n,'确认条件已变化','未提交，请重新核验');return
   }
   submitted=true;
   // This is the existing owner callback, not a transaction implemented here.
   // Its authorization, CAS, idempotency, receipt and error semantics are mandatory.
   const payload={domain,scope,query,id:checked.id,version:checked.version};
   const response=exact?await api.confirmExactBasketSelection({...payload,review:checked.review}):nativeHousing?await api.confirmNativeHousingSelection({...payload,review:checked.review}):paidWaiting?await api.confirmPaidWaitingSelection({...payload,review:checked.review}):await api.confirmSelection(payload);
   if((response?.status==='owner-confirmed'||domain==='jobs'&&response?.status==='owner-candidate-recorded')&&key(response.receipt)){
    s.confirmed=true;finish(n,response.status==='owner-candidate-recorded'?'原业务仅记录申请候选（未录用、未到岗、未发薪）：'+response.receipt:'原业务已确认：'+response.receipt);return
   }
   if(response?.status==='owner-declined'){
    finish(n,'原业务拒绝','没有自动重试；请重新核验原条件');return
   }
   s.uncertainOutcome=true;if(exact||nativeHousing||paidWaiting){pendingReceiptReview=checked.review;pendingReceiptKind=nativeHousing?'native-housing':paidWaiting?'paid-waiting':'basket'}finish(n,'原业务结果未知','请通过原业务的回执渠道核实，勿重复提交');
  }catch{
   if(submitted){s.uncertainOutcome=true;if(exact||nativeHousing||paidWaiting){pendingReceiptReview=checked.review;pendingReceiptKind=nativeHousing?'native-housing':paidWaiting?'paid-waiting':'basket'}finish(n,'原业务结果未知','请通过原业务的回执渠道核实，勿重复提交')}
   else finish(n,'核验失败','未提交任何交易');
  }finally{pendingOwner=false;emit()}
 }
 return Object.freeze({
  getState:snapshot,
  setDomain(domain){if(pendingOwner||s.uncertainOutcome||!Object.hasOwn(choiceDomains,domain)||s.domain===domain)return;cancel();s.domain=domain;s.mode='recommended';s.sortMetric=null;s.routeFilter='any';s.query=initialQueries[domain]??'';s.filters={};s.preferences={};reset();s.status='尚未检索';emit()},
  configure({query=s.query,mode=s.mode,sortMetric=s.sortMetric,routeFilter=s.routeFilter,focusRegionId=s.focusRegionId,filters=s.filters,preferences=s.preferences}={}){
   if(pendingOwner||s.uncertainOutcome||typeof query!=='string'||query.length>180||!['recommended','self'].includes(mode)||!routeFilters.has(routeFilter)||!(sortMetric===null||typeof sortMetric==='string'&&Object.hasOwn(choiceDomains[s.domain].metrics,sortMetric))||!(focusRegionId===null||key(focusRegionId))||!inputValid(filters,false)||!inputValid(preferences,true))return false;
   cancel();Object.assign(s,{query:query.trim(),mode,sortMetric,routeFilter,focusRegionId,filters:copy(filters),preferences:copy(preferences)});reset();s.status='条件已更新，等待检索';emit();return true
  },
  search,more:()=>search({append:true}),
  savePreferences(){if(pendingOwner||s.uncertainOutcome)return false;saved[s.domain].profile=sanitizeSettings(s.domain,s);const persisted=save();s.status=persisted?'已保存本人设置；未保存原报价、余额或资格':'本页偏好已保留；浏览器存储不可用，无法跨页保存';emit();return true},
  applyPreferences(){const profile=saved[s.domain].profile;if(!profile)return false;return this.configure(profile)},
  clearSavedPreferences(){if(pendingOwner||s.uncertainOutcome)return false;saved[s.domain].profile=null;const persisted=save();if(!persisted)s.status='本页偏好已清除；浏览器存储不可用';emit();return true},
  select(id){if(pendingOwner||s.uncertainOutcome||s.busy||s.result?.snapshotStale)return;const row=s.result?.options.find(o=>o.id===id);if(!row)return;clearSelection();s.selected=copy(row);saved[s.domain].last={id:row.id,query:s.query,focusRegionId:s.focusRegionId};save();s.status='已选择；需要原来源再次核验';emit()},
  compare(id){if(pendingOwner||s.uncertainOutcome||s.busy||s.result?.snapshotStale)return;const row=s.result?.options.find(o=>o.id===id);if(!row)return;const i=s.comparison.findIndex(o=>o.id===id);if(i>=0)s.comparison.splice(i,1);else if(s.comparison.length<3)s.comparison.push(copy(row));emit()},
  favorite(id){if(pendingOwner||s.uncertainOutcome||s.busy)return;const row=s.result?.options.find(o=>o.id===id);if(!row)return;const list=saved[s.domain].favorites,i=list.findIndex(o=>o.id===id&&o.query===s.query&&(o.focusRegionId??null)===s.focusRegionId);if(i>=0)list.splice(i,1);else if(list.length<100)list.push({id:row.id,query:s.query,focusRegionId:s.focusRegionId});save();emit()},
  async revisit(entry){
   if(pendingOwner||s.uncertainOutcome||!savedEntry(entry))return;
   if(!this.configure({query:entry.query,focusRegionId:Object.hasOwn(entry,'focusRegionId')?entry.focusRegionId:s.focusRegionId,filters:{},preferences:{},sortMetric:null,routeFilter:'any'}))return;await search();
   if(s.result?.options.some(o=>o.id===entry.id)){this.select(entry.id);return}
   if(s.query!==entry.query||!s.result)return;
   if(typeof api.getOptionDetails!=='function'){s.error='保存的选项不在当前页，可以继续加载；未自动确认';emit();return}
   const prior=s.result.scope,n=begin('正在读取保存的选项…');
   try{
    const scope=await readScope(s.domain);
    if(!active(n))return;
    if(!sameLogical(scope,prior)){reset();finish(n,'角色或世界范围已变化','请重新检索');return}
    markStale(scope);
    const r=await api.getOptionDetails({domain:s.domain,scope,query:s.query,id:entry.id});
    if(!active(n))return;
    if(r?.ok!==true||r.authorizesWrite!==false||!same(r.scope,scope)||r.query!==s.query||!isOption(r.option)||r.option.id!==entry.id){
     finish(n,'保存的选项当前不可核验','不恢复旧价格或资格');return
    }
    clearSelection();s.selected=r.option;saved[s.domain].last={id:r.option.id,query:s.query,focusRegionId:s.focusRegionId};save();
    finish(n,'已经读取上次选择的当前条件；仍需主动核验');
   }catch{finish(n,'保存选项读取失败','未恢复旧条件')}
  },
  async recoverExactReceipt(){
   if(!s.uncertainOutcome||s.busy||pendingOwner||!pendingReceiptReview)return;
   const native=pendingReceiptKind==='native-housing',paid=pendingReceiptKind==='paid-waiting',read=native?api.readNativeHousingReceipt:paid?api.readPaidWaitingReceipt:api.readExactBasketReceipt;if(typeof read!=='function')return;
   const review=pendingReceiptReview,n=begin(native?'正在读取原租购回执（不重提交易）…':paid?'正在读取原车票回执（不重提交易）…':'正在读取原订单回执（不重提交易）…');
   try{
    const scope=await readScope(s.domain);
    const r=await read.call(api,{scope,review});
    if(!active(n))return;
    if(r?.status==='owner-confirmed'&&key(r.receipt)){
     pendingReceiptReview=null;pendingReceiptKind=null;s.uncertainOutcome=false;s.confirmed=true;finish(n,'原业务回执已核实：'+r.receipt);return
    }
    finish(n,'原业务结果仍未知','未重提交易，请通过原业务回执渠道核实')
   }catch{finish(n,'原回执读取失败','未重提交易，请稍后仅重查回执')}
  },
  validate,recheckRouteEvidence,confirm
 });
}
