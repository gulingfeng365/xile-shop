// Private read-only projection. Only the original owner's authorized adapter
// may supply a scope-bound snapshot; a recommendation is never a transaction.
export const choiceReadAuthority = Symbol('xl-choice-01 owner read only');
const domains = Object.freeze({
  shopping: {totalCost:'min', goodsSubtotal:'min', deliveryFee:'min', taxCost:'min', mandatoryFees:'min', metres:'min', deliveryMs:'min', quality:'max',staticRouteMetres:'min'},
  jobs: {wage:'max', netIncome:'max', workMs:'min', commuteMs:'min',commuteMetres:'min',staticRouteMetres:'min'},
  housing: {totalCost:'min', areaM2:'max',bedCapacity:'max', metres:'min',staticRouteMetres:'min'},
  transport: {durationMs:'min', totalCost:'min', transfers:'min', walkingMetres:'min', rideMetres:'min',staticRouteMetres:'min',stationAccessMetres:'min',originStationWalkMetres:'min',destinationStationWalkMetres:'min'}
});
const key = x => typeof x === 'string' && x.trim()===x && x.length>0 && x.length<=180;
const nat = x => Number.isSafeInteger(x)&&x>=0;
const physicalMetrics = new Set(['metres','walkingMetres','rideMetres','areaM2','commuteMetres','staticRouteMetres','stationAccessMetres','originStationWalkMetres','destinationStationWalkMetres']);
const metricValue=(k,v)=>physicalMetrics.has(k)?Number.isFinite(v)&&v>=0&&v<=Number.MAX_SAFE_INTEGER:nat(v);
const states = ['available','unavailable','unknown'];
const routeFilters=new Set(['any','current-verified','static-only','static-evidence','station-access-only','unverified']);
// Original owner worldMs is its authoritative model elapsed sample, not displayInstantMs.
// A physical quote uses original motionMs when explicitly supplied; never convert
// display calendar dates, wall time or clock rate to a business expiration.
const validScope = s => key(s?.epochId)&&nat(s.worldVersion)&&nat(s.worldMs)&&key(s.regionId)&&(s.actorScope===undefined||key(s.actorScope))&&((s.motionMs===undefined&&s.clockRevision===undefined)||(nat(s.motionMs)&&nat(s.clockRevision)));
const same = (a,b) => ['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a?.[k]===b?.[k]);
const deny = code => ({ok:false,code,options:[],authorizesWrite:false});
const cmp = (a,b)=>a<b?-1:a>b?1:0;
function normalized(row,domain,scope) {
  if(!key(row?.id)||!key(row.version)||!key(row.source)||!key(row.label)||!states.includes(row.availability)||
    !same(row.scope,scope)||!nat(row.updatedAt)||row.updatedAt>scope.worldMs||
    !(row.expiresAt===null||nat(row.expiresAt)&&row.expiresAt>row.updatedAt)||
    (row.expiresMotionMs!==undefined&&(!nat(scope.motionMs)||!nat(row.expiresMotionMs)||row.expiresAt!==null))) return null;
  const metrics = {};
  for(const k of Object.keys(domains[domain])) {
    const v=row.metrics?.[k];
    if(v!=null&&!metricValue(k,v)) return null;
    // Additive owner-specific capacity: preserve old housing payload and
    // previous content stamps when the original source never supplied beds.
    if(k==='bedCapacity'&&!Object.hasOwn(row.metrics??{},k))continue;
    metrics[k]=v??null;
  }
  const staticReview=domain==='transport'&&row.source==='original-apricot-static-pair-review';
  const expired=staticReview&&row.expiresAt===null&&row.expiresMotionMs===undefined?false:row.expiresMotionMs!==undefined?row.expiresMotionMs<=scope.motionMs:row.expiresAt===null||row.expiresAt<=scope.worldMs;
  let state=expired?'unknown':row.availability,reason=expired?'expired-or-unbounded':key(row.reason)?row.reason:null;
  let order;
  if(row.fulfillment!==undefined||row.orderLines!==undefined){
   if(domain!=='shopping'||!['pickup','delivery','virtual-inventory'].includes(row.fulfillment)||!Array.isArray(row.orderLines)||!row.orderLines.length||row.orderLines.length>20)return null;
   const lines=row.orderLines.map(x=>{
    if(!key(x?.sku)||!key(x.specificationId)||!key(x.name)||!(x.specificationLabel===null||typeof x.specificationLabel==='string'&&x.specificationLabel.length<=500)||
       !nat(x.quantity)||x.quantity<1||!(x.unitPrice===null||nat(x.unitPrice))||!(x.availableStock===null||nat(x.availableStock)))return null;
    const onePortion=row.source==='original-native-market-single-portion-v1'&&row.fulfillment==='pickup'&&x.quantity===1&&x.availableStock===null&&x.stockAtLeastOne===true;
    return {sku:x.sku,specificationId:x.specificationId,name:x.name,specificationLabel:x.specificationLabel,quantity:x.quantity,unitPrice:x.unitPrice,availableStock:x.availableStock,...(onePortion?{stockAtLeastOne:true}:{})};
   });
   if(lines.some(x=>!x)||new Set(lines.map(x=>x.sku)).size!==lines.length)return null;
   order={fulfillment:row.fulfillment,orderLines:lines};
   if(state==='available'){
    // A tagged exact basket cannot be promoted by a malformed source with
    // only a headline price. All fee/line terms for THIS fulfillment must
    // independently reconcile before eligible ranking/minimum.
    const physical=row.fulfillment!=='virtual-inventory',goods=lines.reduce((n,l)=>n+(l.unitPrice??NaN)*l.quantity,0);
    const native=row.source==='original-native-market-single-portion-v1',nativeKnown=!native||row.fulfillment==='pickup'&&lines.length===1&&lines[0].stockAtLeastOne===true&&lines[0].availableStock===null&&lines[0].sku.startsWith('native-market:')&&lines[0].specificationId==='native-market-original-portion:'+lines[0].sku.slice('native-market:'.length);
    const known=nativeKnown&&nat(goods)&&goods===metrics.goodsSubtotal&&nat(metrics.totalCost)&&nat(metrics.taxCost)&&nat(metrics.mandatoryFees)&&
     (physical?nat(metrics.deliveryFee)&&lines.every(l=>nat(l.availableStock)&&l.availableStock>=l.quantity||row.source==='original-native-market-single-portion-v1'&&lines.length===1&&l.stockAtLeastOne===true):metrics.deliveryFee===null&&metrics.taxCost===0&&metrics.mandatoryFees===0)&&
     (row.fulfillment!=='pickup'||metrics.deliveryFee===0)&&metrics.totalCost===goods+(metrics.deliveryFee??0)+metrics.taxCost+metrics.mandatoryFees;
    if(!known){state='unknown';reason=physical?'physical-fee-stock-or-fulfillment-unknown':'virtual-owner-exact-lines-unavailable'}
   }
  }
  let routeStatus=['unverified','static-only','current-verified','station-access-only'].includes(row.routeStatus)?row.routeStatus:null,stationSource=null;
  if(domain==='transport'&&row.stationSource){
   const p=row.stationSource;
   if(key(p.lineName)&&['大巴','城际','公交','高铁','普通铁路'].includes(p.mode)&&key(p.originStationName)&&key(p.destinationStationName)&&typeof p.originWalkVerified==='boolean'&&typeof p.destinationWalkVerified==='boolean')stationSource={lineName:p.lineName,mode:p.mode,originStationName:p.originStationName,destinationStationName:p.destinationStationName,originWalkVerified:p.originWalkVerified,destinationWalkVerified:p.destinationWalkVerified,stationMarkerOnly:p.stationMarkerOnly===true,boardingBerthVerified:false};
  }
  if(routeStatus==='station-access-only'){
   // Original two-end source evidence MUST NOT elevate to available
   // transport or carry a full journey duration/fare/current distance.
   if(domain!=='transport'||!stationSource?.originWalkVerified||!stationSource?.destinationWalkVerified||!stationSource?.stationMarkerOnly||!['stationAccessMetres','originStationWalkMetres','destinationStationWalkMetres'].every(k=>metricValue(k,metrics[k])&&metrics[k]>0)||
      Math.abs(metrics.stationAccessMetres-metrics.originStationWalkMetres-metrics.destinationStationWalkMetres)>1e-6){routeStatus='unverified';if(domain==='transport')for(const k of ['stationAccessMetres','originStationWalkMetres','destinationStationWalkMetres'])metrics[k]=null}
   if(domain==='transport')for(const k of ['totalCost','durationMs','transfers','walkingMetres','rideMetres','staticRouteMetres'])metrics[k]=null;
   if(state==='available')state='unknown';
   reason=routeStatus==='station-access-only'?'b-intercity-station-walks-only':'original-intercity-source-unverified';
  }
  if(row.source==='original-player-paid-waiting-choice-v1'&&domain==='transport'){for(const k of ['durationMs','transfers','walkingMetres'])metrics[k]=null;routeStatus=metrics.staticRouteMetres>0?'static-only':'unverified'}
  if(staticReview){
   state='unknown';for(const k of ['totalCost','durationMs','transfers','walkingMetres','rideMetres'])metrics[k]=null;
   if(routeStatus!=='static-only'||!(metrics.staticRouteMetres>0)){routeStatus='unverified';metrics.staticRouteMetres=null}
   if(!['original-active-wait-no-current-offer','original-alternative-static-pair-no-offer','original-alternative-platform-unverified'].includes(reason))reason=routeStatus==='static-only'?'original-alternative-static-pair-no-offer':'original-alternative-platform-unverified';
  }
  let routeProof=null;
  const rp=row.routeProof,sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
  if(['static-only','current-verified'].includes(routeStatus)&&rp&&['same-district-source','cross-district-source','same-district-graph'].includes(rp.kind)&&
    sha(rp.proofDigest)&&sha(rp.pathDigest)&&sha(rp.registryDigest)&&(rp.kind!=='same-district-graph'||nat(rp.hopCount)&&rp.hopCount>0&&nat(rp.crossBlockHops)&&rp.crossBlockHops<=rp.hopCount))
     routeProof={kind:rp.kind,proofDigest:rp.proofDigest,pathDigest:rp.pathDigest,registryDigest:rp.registryDigest,hopCount:rp.hopCount??null,crossBlockHops:rp.crossBlockHops??null};
  const confirmationPolicy=['original-player-recruitment-packet-v1','original-apricot-static-pair-review','original-native-market-single-portion-v1'].includes(row.source)?'review-only':row.source==='original-native-player-housing-v1'?'original-native-housing':row.source==='original-player-paid-waiting-choice-v1'?'original-paid-waiting':null;
  return {id:row.id,version:row.version,source:row.source,label:row.label,availability:state,...(confirmationPolicy?{confirmationPolicy}:{}),
    reason,
    updatedAt:row.updatedAt,expiresAt:row.expiresAt,...(row.expiresMotionMs!==undefined?{expiresMotionMs:row.expiresMotionMs}:{}),...(order??{}),...(routeStatus?{routeStatus}:{}),...(routeProof?{routeProof}:{}),...(stationSource?{stationSource}:{}),metrics};
}
function rank(rows,fields,preferences) {
  const ranges=Object.fromEntries(Object.keys(preferences).map(k=>{
    let min=Infinity,max=-Infinity;
    for(const r of rows){const v=r.metrics[k];if(r.availability==='available'&&v!=null){min=Math.min(min,v);max=Math.max(max,v)}}
    return [k,{min,max}];
  }));
  return rows.map(r=>{
    const reasons=[];let score=0,missing=0;
    for(const [k,w] of Object.entries(preferences)){
      if(!w)continue;
      const v=r.metrics[k],{min,max}=ranges[k];
      if(v==null){missing++;reasons.push({metric:k,value:null,weight:w,contribution:null});continue}
      const contribution=max===min||!Number.isFinite(min)?0:w*(fields[k]==='min'?(max-v)/(max-min):(v-min)/(max-min));
      score+=contribution; reasons.push({metric:k,value:v,weight:w,contribution});
    }
    return {...r,score:missing||r.availability!=='available'?null:score,reasons};
  }).sort((a,b)=>(a.availability!=='available')-(b.availability!=='available')||
    (a.score===null)-(b.score===null)||(b.score??0)-(a.score??0)||cmp(a.id,b.id));
}
const hash = async v => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),b=>b.toString(16).padStart(2,'0')).join('');
// Shared authorized pure read projection; regional sessions reuse exactly
// these scope, expiry, fees, hard-condition and ranking semantics.
export function projectScopedChoiceSnapshot({domain,scope,query,snapshot}={},auth){
 if(auth!==choiceReadAuthority||!Object.hasOwn(domains,domain??'')||!validScope(scope)||!key(query)||snapshot?.authorized!==true||!same(snapshot.scope,scope)||snapshot.query!==query||!key(snapshot.version)||!Array.isArray(snapshot.options)||snapshot.options.length>4096)return deny('source-snapshot-unverified');
 const rows=snapshot.options.map(r=>normalized(r,domain,scope));
 if(rows.some(r=>!r)||new Set(rows.map(r=>r.id)).size!==rows.length)return deny('malformed-or-duplicate-option');
 return {ok:true,rows,version:snapshot.version,complete:snapshot.complete===true};
}
export function evaluateScopedChoices({domain,rows,preferences={},filters={},mode='recommended',sortMetric=null,routeFilter='any',complete=false}={},auth){
 if(auth!==choiceReadAuthority||!Object.hasOwn(domains,domain??'')||!Array.isArray(rows)||rows.length>16384||!['recommended','self'].includes(mode))return deny('invalid-scope');
 const metrics=domains[domain];
 if(sortMetric!==null&&(typeof sortMetric!=='string'||!Object.hasOwn(metrics,sortMetric)))return deny('invalid-sort-metric');
 if(!routeFilters.has(routeFilter))return deny('invalid-route-filter');
 if(!preferences||!filters||Object.entries(preferences).some(([k,v])=>!Object.hasOwn(metrics,k)||!nat(v)||v>100)||Object.entries(filters).some(([k,v])=>!Object.hasOwn(metrics,k)||!metricValue(k,v)))return deny('invalid-preferences');
 if(new Set(rows.map(r=>r.id)).size!==rows.length)return deny('duplicate-ranked-option');
 const meetsKnown=(r,k,v)=>r.metrics[k]==null||(metrics[k]==='min'?r.metrics[k]<=v:r.metrics[k]>=v);
 const possible=rows.filter(r=>Object.entries(filters).every(([k,v])=>meetsKnown(r,k,v)));
 const routeNotApplicable=r=>domain==='shopping'&&['delivery','virtual-inventory'].includes(r.fulfillment);
 const routeCoverage={currentVerified:0,staticOnly:0,stationAccessOnly:0,unverified:0,missing:0,notApplicable:0};
 for(const r of possible){if(routeNotApplicable(r))routeCoverage.notApplicable++;else if(r.routeStatus==='current-verified')routeCoverage.currentVerified++;else if(r.routeStatus==='static-only')routeCoverage.staticOnly++;else if(r.routeStatus==='station-access-only')routeCoverage.stationAccessOnly++;else if(r.routeStatus==='unverified')routeCoverage.unverified++;else routeCoverage.missing++}
 const routeMatch=r=>routeFilter==='any'||!routeNotApplicable(r)&&(routeFilter==='current-verified'&&r.routeStatus==='current-verified'||routeFilter==='static-only'&&r.routeStatus==='static-only'||
   routeFilter==='static-evidence'&&['static-only','current-verified'].includes(r.routeStatus)||routeFilter==='station-access-only'&&r.routeStatus==='station-access-only'||routeFilter==='unverified'&&(!r.routeStatus||r.routeStatus==='unverified'));
 const routePossiblyMatches=r=>routeMatch(r)||routeFilter==='current-verified'&&!routeNotApplicable(r)&&r.routeStatus!=='current-verified';
 const filtered=possible.filter(r=>Object.keys(filters).every(k=>r.metrics[k]!=null)&&routeMatch(r));
 const unresolved=possible.filter(r=>r.availability!=='unavailable'&&routePossiblyMatches(r)&&(r.availability==='unknown'||Object.keys(filters).some(k=>r.metrics[k]==null)||routeFilter==='current-verified'&&r.routeStatus!=='current-verified'));
 const weights=Object.keys(preferences).length?Object.fromEntries(Object.entries(preferences).sort()):domain==='shopping'?{totalCost:1}:{[Object.keys(metrics)[0]]:1};
 const sorted=sortMetric!==null?filtered.sort((a,b)=>{
  const av=a.metrics[sortMetric]??null,bv=b.metrics[sortMetric]??null;
  return (a.availability!=='available')-(b.availability!=='available')||(av===null)-(bv===null)||
      (av===null||bv===null?0:metrics[sortMetric]==='min'?av-bv:bv-av)||cmp(a.id,b.id);
 }):mode==='recommended'?rank(filtered,metrics,weights):filtered.sort((a,b)=>cmp(a.id,b.id));
 const sort=sortMetric!==null?{kind:'single-metric',metric:sortMetric,direction:metrics[sortMetric]}:{kind:mode==='recommended'?'weighted':'stable-id'};
 const eligible=filtered.filter(r=>r.availability==='available'),costs=eligible.map(r=>r.metrics.totalCost);
 const min=costs.length&&costs.every(nat)?Math.min(...costs):null;
 const lowestTotalCost=['any','current-verified'].includes(routeFilter)&&complete===true&&min!==null&&!(routeFilter==='current-verified'&&unresolved.some(r=>r.routeStatus!=='current-verified'))&&!unresolved.some(r=>r.metrics.totalCost===null||r.metrics.totalCost<min)?min:null;
 const wages=domain==='jobs'?eligible.map(r=>r.metrics.wage):[],max=wages.length&&wages.every(nat)?Math.max(...wages):null;
 const highestWage=['any','current-verified'].includes(routeFilter)&&complete===true&&max!==null&&!(routeFilter==='current-verified'&&unresolved.some(r=>r.routeStatus!=='current-verified'))&&!unresolved.some(r=>r.metrics.wage===null||r.metrics.wage>max)?max:null;
 return {ok:true,sorted,sort,weights,unresolved,...(domain==='jobs'?{highestWage,knownAvailableSubsetMaxWage:max}:{}),uncertainFilterCount:possible.filter(r=>Object.keys(filters).some(k=>r.metrics[k]==null)).length,lowestTotalCost,knownAvailableSubsetMin:min,routeCoverage,routeFilter,noCurrentRoute:routeFilter==='current-verified'&&!filtered.some(r=>r.availability==='available')};
}
// The source must return the complete selected scope (or honestly incomplete).
// Cap prevents an unbounded scan; caller must use original indexed source.
export function createChoiceReader({readSnapshot,readCurrentOption},authority) {
 if(authority!==choiceReadAuthority||typeof readSnapshot!=='function'||typeof readCurrentOption!=='function') throw Error('authorized choice sources required');
 return Object.freeze({
  async search({domain,scope,query,preferences={},filters={},mode='recommended',sortMetric=null,routeFilter='any',limit=25,cursor=null,signal}={},auth){
   if(auth!==authority||!Object.hasOwn(domains,domain??'')||!validScope(scope)||!key(query)||!['recommended','self'].includes(mode)||!nat(limit)||limit<1||limit>100)return deny('invalid-scope');
   const metrics=domains[domain];
   if(sortMetric!==null&&(typeof sortMetric!=='string'||!Object.hasOwn(metrics,sortMetric)))return deny('invalid-sort-metric');
   if(!preferences||!filters||Object.entries(preferences).some(([k,v])=>!Object.hasOwn(metrics,k)||!nat(v)||v>100)||
      Object.entries(filters).some(([k,v])=>!Object.hasOwn(metrics,k)||!metricValue(k,v))) return deny('invalid-preferences');
   try{
    if(signal?.aborted)return deny('query-cancelled');
    const snapshot=await readSnapshot({domain,scope,query,signal});
    if(signal?.aborted)return deny('query-cancelled');
    if(snapshot?.authorized!==true||!same(snapshot.scope,scope)||snapshot.query!==query||!key(snapshot.version)||!Array.isArray(snapshot.options)||snapshot.options.length>4096)return deny('source-snapshot-unverified');
    const projected=projectScopedChoiceSnapshot({domain,scope,query,snapshot},authority);if(!projected.ok)return projected;
    const evaluated=evaluateScopedChoices({domain,rows:projected.rows,preferences,filters,mode,sortMetric,routeFilter,complete:projected.complete},authority);if(!evaluated.ok)return evaluated;
    const {sorted,sort,weights,unresolved,uncertainFilterCount,lowestTotalCost,routeCoverage,noCurrentRoute}=evaluated;
    const safeScopeReasons={shopping:['original-native-market-only'],housing:['original-housing-existing-title','original-housing-existing-lease','original-housing-role-blocked','original-housing-no-current-native-quotes','original-housing-no-native-listing-in-district'],transport:['original-active-wait-only','original-active-wait-no-current-offer','original-current-trip-protected','original-no-waiting-intent']};
    const scopeReason=safeScopeReasons[domain]?.includes(snapshot.scopeReason)?snapshot.scopeReason:null;
    const stamp=await hash([domain,scope,query,snapshot.version,snapshot.complete===true,weights,Object.entries(filters).sort(),mode,sortMetric,routeFilter,sorted,unresolved]);
    if(signal?.aborted)return deny('query-cancelled');
    const offset=cursor===null?0:cursor?.stamp===stamp&&nat(cursor.offset)&&cursor.offset<sorted.length?cursor.offset:null;
    if(offset===null)return deny('cursor-stale');
    const next=offset+limit;
    return {ok:true,scope,query,mode,sort,routeFilter,routeCoverage,noCurrentRoute,complete:snapshot.complete===true,matched:sorted.length,uncertainFilterCount,lowestTotalCost,...(domain==='jobs'?{highestWage:evaluated.highestWage,knownAvailableSubsetMaxWage:evaluated.knownAvailableSubsetMaxWage}:{}),
        ...(scopeReason?{scopeReason}:{}),options:sorted.slice(offset,next),nextCursor:next<sorted.length?{stamp,offset:next}:null,authorizesWrite:false};
   }catch{return deny('source-unavailable')}
  },
  async getOptionDetails({domain,scope,id,query}={},auth){
   if(auth!==authority||!Object.hasOwn(domains,domain??'')||!validScope(scope)||!key(id)||!key(query))return deny('invalid-selection');
   try{
    const result=await readCurrentOption({domain,scope,id,query});
    const option=result?.authorized===true?normalized(result.option,domain,scope):null;
    if(!option||option.id!==id)return deny('selection-unverified');
    return {ok:true,scope,query,option,authorizesWrite:false};
   }catch{return deny('source-unavailable')}
  },
  async validateSelection({domain,scope,id,version,query}={},auth){
   if(auth!==authority||!Object.hasOwn(domains,domain??'')||!validScope(scope)||!key(id)||!key(version)||!key(query))return deny('invalid-selection');
   try{
    const result=await readCurrentOption({domain,scope,id,query});
    const row=result?.authorized===true?normalized(result.option,domain,scope):null;
    if(!row||row.id!==id)return deny('selection-unverified');
    if(row.version!==version||row.availability!=='available')return {ok:false,code:'selection-changed',option:row,authorizesWrite:false};
    return {ok:true,option:row,requiresOriginalOwnerConfirmation:true,authorizesWrite:false};
   }catch{return deny('source-unavailable')}
  }
 });
}
