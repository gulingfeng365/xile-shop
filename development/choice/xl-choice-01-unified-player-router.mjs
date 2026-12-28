// Unified server-only handoff to the existing domain readers. This is not
// an identity system, mutable session, transaction router or production HTTP
// mount. No cached private candidate/entitlement; every source call checks
// the same original authenticated role, epoch and current authority clocks.
import {choiceReadAuthority as C,projectScopedChoiceSnapshot} from './xl-choice-01-core.mjs';
export const unifiedPlayerChoiceAuthority=Symbol('original authenticated player and separate domain owners');
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const roleFields=['epochId','worldVersion','worldMs','actorScope','motionMs','clockRevision'];
const same=(a,b,fields=roleFields)=>!!a&&!!b&&fields.every(k=>a[k]===b[k]);
const scopeSame=(a,b)=>same(a,b,[...roleFields,'regionId']);
const roleSame=(a,b)=>a?.kind===b?.kind&&a?.receipt===b?.receipt&&a?.roleBindingDigest===b?.roleBindingDigest&&a?.generation===b?.generation&&same(a?.scope,b?.scope);
const stripScope=s=>Object.fromEntries([...roleFields,'regionId'].filter(k=>s[k]!==undefined).map(k=>[k,s[k]]));
const deny=code=>({ok:false,code,options:[],authorizesWrite:false});
const scopeDeny=code=>({authorized:false,code});
const noPrepare=()=>({ok:false,readyToConfirm:false,authorizesWrite:false});
const noCommit=()=>({status:'owner-declined'});
const domains=Object.freeze({
 shopping:{sources:['original-physical-fulfillment-quote','original-official-virtual-catalogue','original-native-market-single-portion-v1'],id:/^(?:market:\d{1,2}:[0-3]|road-\d+|official-virtual-store:[A-Za-z0-9._:-]+)$/},
 jobs:{sources:['original-player-recruitment-packet-v1'],id:/^player-job:\d+:\d$/},
 housing:{sources:['original-native-player-housing-v1'],id:/^native-home:\d+:(?:rent|buy)$/},
 transport:{sources:['original-player-paid-waiting-choice-v1','original-apricot-static-pair-review'],id:/^(?:paid-bus|static-pair):apricot-city-v2\/[1-8]\/\d{1,2}(?:\/back)?$/}
});
const domainOk=d=>Object.hasOwn(domains,d??'');
const principalValid=p=>p?.sessionVerified===true&&sha(p.roleBindingDigest)&&(p.kind==='isolated-native-preview'?p.roleEvidence==='original-sandbox-preview-session'&&p.previewVerified===true&&p.registeredRoleVerified===false&&p.scope?.actorScope==='unified-role:'+p.roleBindingDigest:p.kind==='formal-original-role'&&p.roleEvidence==='original-session-registered-role'&&p.registeredRoleVerified===true&&p.previewVerified===false&&nat(p.generation)&&p.generation>0&&p.scope?.actorScope==='role:'+p.roleBindingDigest)&&p?.source==='authenticated-original-player-context-v1'&&p.authorized===true&&['isolated-native-preview','formal-original-role'].includes(p.kind)&&key(p.receipt)&&key(p.scope?.epochId)&&key(p.scope.actorScope)&&nat(p.scope.worldVersion)&&nat(p.scope.worldMs)&&((p.scope.motionMs===undefined&&p.scope.clockRevision===undefined)||(nat(p.scope.motionMs)&&nat(p.scope.clockRevision)));
const bindingValid=(b,p,regionId)=>b?.authorized===true&&b.principalReceipt===p.receipt&&b.principalKind===p.kind&&key(b.ownerReceipt)&&same(b.scope,p.scope)&&key(b.scope.regionId)&&(!regionId||b.scope.regionId===regionId);
const optionValid=(d,o)=>key(o?.id)&&domains[d].id.test(o.id)&&key(o.version)&&domains[d].sources.includes(o.source)&&['available','unknown','unavailable'].includes(o.availability)&&o.metrics&&typeof o.metrics==='object'&&
 (d!=='shopping'||Array.isArray(o.orderLines)&&o.orderLines.length>0&&(o.source==='original-native-market-single-portion-v1'?/^market:(?:[0-9]|[1-5][0-9]|6[0-2]):[0-3]$/.test(o.id)&&o.orderLines.length===1&&['pickup','delivery'].includes(o.fulfillment):o.source==='original-physical-fulfillment-quote'?/^road-\d+$/.test(o.id)&&['pickup','delivery'].includes(o.fulfillment):o.id.startsWith('official-virtual-store:')&&o.fulfillment==='virtual-inventory'));
// Re-project through the SAME existing core allowlist instead of trusting
// arbitrary extra fields from a host callback. Preserve only valid existing
// rank explanation fields; the router never recomputes ranking/page order.
function safeOption(domain,o,scope){
 if(!optionValid(domain,o))return null;
 const query='router-safe-existing-projection',p=projectScopedChoiceSnapshot({domain,scope,query,snapshot:{authorized:true,scope,query,version:'router-projection',options:[{...o,scope}]}},C);
 if(!p.ok)return null;
 const row=p.rows[0];
 // If the core would downgrade or change a known owner term, do not retain
 // summary extrema computed from the host's malformed original result.
 if(row.availability!==o.availability||row.version!==o.version||row.confirmationPolicy!==o.confirmationPolicy||
    Object.entries(row.metrics).some(([k,v])=>!Object.hasOwn(o.metrics,k)||o.metrics[k]!==v))return null;
 if(Object.hasOwn(o,'score')){
  if(!(o.score===null||typeof o.score==='number'&&Number.isFinite(o.score)&&o.score>=0)||!Array.isArray(o.reasons))return null;
  const reasons=[];
  for(const x of o.reasons){
   if(!Object.hasOwn(row.metrics,x?.metric)||x.value!==(row.metrics[x.metric]??null)||!nat(x.weight)||x.weight>100||!(x.contribution===null||typeof x.contribution==='number'&&Number.isFinite(x.contribution)&&x.contribution>=0&&x.contribution<=x.weight+1e-9))return null;
   reasons.push({metric:x.metric,value:x.value,weight:x.weight,contribution:x.contribution});
  }
  if(o.score!==null&&(row.availability!=='available'||reasons.some(x=>x.contribution===null)||Math.abs(reasons.reduce((n,x)=>n+x.contribution,0)-o.score)>1e-6))return null;
  return {...row,score:o.score,reasons};
 }
 return row;
}
const scopeReasons=new Set(['original-native-market-only','original-housing-existing-title','original-housing-existing-lease','original-housing-role-blocked','original-housing-no-current-native-quotes','original-housing-no-native-listing-in-district','original-active-wait-only','original-active-wait-no-current-offer','original-current-trip-protected','original-no-waiting-intent']);
const routeCounts=['currentVerified','staticOnly','stationAccessOnly','unverified','missing','notApplicable'];
function safeSearch(domain,out,scope,q){
 const options=Array.isArray(out.options)?out.options.map(o=>safeOption(domain,o,scope)):null;
 if(!options||options.some(x=>!x)||!['recommended','self'].includes(out.mode)||!['weighted','stable-id','single-metric'].includes(out.sort?.kind)||
    !['any','current-verified','static-only','static-evidence','station-access-only','unverified'].includes(out.routeFilter)||
    !routeCounts.every(x=>nat(out.routeCoverage?.[x]))||!nat(out.matched)||out.matched<options.length||!nat(out.uncertainFilterCount)||!(out.lowestTotalCost===null||nat(out.lowestTotalCost))||
    !(out.nextCursor===null||sha(out.nextCursor?.stamp)&&nat(out.nextCursor.offset)&&out.nextCursor.offset>0)||
    out.lowestTotalCost!==null&&(out.complete!==true||options.some(o=>o.availability==='available'&&(!nat(o.metrics.totalCost)||o.metrics.totalCost<out.lowestTotalCost))))return null;
 const sort={kind:out.sort.kind};if(sort.kind==='single-metric'){if(!key(out.sort.metric)||out.sort.metric!==q.sortMetric||!['min','max'].includes(out.sort.direction))return null;sort.metric=out.sort.metric;sort.direction=out.sort.direction}
 const r={ok:true,scope,query:q.query,mode:out.mode,sort,routeFilter:out.routeFilter,routeCoverage:Object.fromEntries(routeCounts.map(x=>[x,out.routeCoverage[x]])),noCurrentRoute:out.noCurrentRoute===true,
  complete:out.complete===true,matched:out.matched,uncertainFilterCount:out.uncertainFilterCount,lowestTotalCost:out.lowestTotalCost,options,nextCursor:out.nextCursor?{stamp:out.nextCursor.stamp,offset:out.nextCursor.offset}:null,authorizesWrite:false};
 if(domain==='jobs'){
  if(!(out.highestWage===null||nat(out.highestWage))||!(out.knownAvailableSubsetMaxWage===null||nat(out.knownAvailableSubsetMaxWage))||out.highestWage!==null&&(out.complete!==true||options.some(o=>o.availability==='available'&&(!nat(o.metrics.wage)||o.metrics.wage>out.highestWage))))return null;
  r.highestWage=out.highestWage;r.knownAvailableSubsetMaxWage=out.knownAvailableSubsetMaxWage;
 }
 if(scopeReasons.has(out.scopeReason))r.scopeReason=out.scopeReason;
 return r;
}
const receiptResult=r=>r?.status==='owner-confirmed'&&key(r.receipt)?{status:'owner-confirmed',receipt:r.receipt}:null;
function reviewValid(domain,q,review){
 if(!domainOk(domain)||!key(q?.id)||!domains[domain].id.test(q.id)||!key(q.version)||review?.id!==q.id||review.version!==q.version)return false;
 if(domain==='housing')return sha(review.quoteDigest)&&['rent','buy'].includes(review.operation)&&q.id.endsWith(':'+review.operation);
 if(domain==='transport')return sha(review.offerDigest)&&q.id==='paid-bus:'+review.route&&nat(review.sequence)&&review.sequence>0;
 return false; // No original exact multi-line shopping writer installed.
}
const reviewPolicy={housing:'original-native-housing',transport:'original-paid-waiting'};
export function createUnifiedPlayerChoiceRouter({readPrincipal,owners}={},authority){
 if(authority!==unifiedPlayerChoiceAuthority||typeof readPrincipal!=='function'||!owners||typeof owners!=='object')throw Error('authorized original player context and domain readers required');
 async function principal(signal){
  if(signal?.aborted)return null;const p=await readPrincipal({signal});
  if(signal?.aborted||!principalValid(p))return null;
  return {kind:p.kind,receipt:p.receipt,roleBindingDigest:p.roleBindingDigest,generation:p.generation??null,scope:stripScope(p.scope)};
 }
 async function frame(domain,regionId,signal){
  if(!domainOk(domain)||regionId!=null&&!key(regionId)||signal?.aborted)return {code:'invalid-scope'};
  const p=await principal(signal);if(!p)return {code:'original-player-session-unverified'};
  if(domain==='transport'&&p.kind!=='formal-original-role')return {code:'original-formal-transport-role-required'};
  const owner=owners[domain];
  if(!owner||!Array.isArray(owner.principalKinds)||!owner.principalKinds.includes(p.kind)||typeof owner.readBinding!=='function'||typeof owner.readerFor!=='function')return {code:'original-domain-owner-unavailable'};
  const b=await owner.readBinding({principal:p,regionId:regionId??null,signal});
  if(signal?.aborted||!bindingValid(b,p,regionId))return {code:'original-domain-scope-unverified'};
  const clean={ownerReceipt:b.ownerReceipt,principalReceipt:b.principalReceipt,principalKind:b.principalKind,scope:stripScope(b.scope)},after=await principal(signal);
  if(!roleSame(p,after))return {code:'original-player-scope-changed'};
  return {owner,principal:p,binding:clean};
 }
 async function readFrame(q,signal){
  if(!domainOk(q?.domain)||!key(q?.query)||!key(q.scope?.regionId))return {code:'invalid-scope'};
  const f=await frame(q.domain,q.scope.regionId,signal);
  if(f.code)return f;if(!scopeSame(f.binding.scope,q.scope))return {code:'original-player-scope-changed'};
  const reader=await f.owner.readerFor({principal:f.principal,binding:f.binding,query:q.query,signal});
  if(signal?.aborted||!reader||typeof reader.search!=='function'||typeof reader.getOptionDetails!=='function'||typeof reader.validateSelection!=='function')return {code:'original-domain-owner-unavailable'};
  return {...f,reader};
 }
 async function unchanged(f,domain,signal){
  const after=await frame(domain,f.binding.scope.regionId,signal);
  return !after.code&&after.owner===f.owner&&roleSame(after.principal,f.principal)&&after.binding.ownerReceipt===f.binding.ownerReceipt&&scopeSame(after.binding.scope,f.binding.scope);
 }
 async function call(q,method,signal){
  try{
   const f=await readFrame(q,signal);if(f.code)return deny(f.code);
   if(method!=='search'&&(!key(q.id)||!domains[q.domain].id.test(q.id)))return deny('original-domain-option-mismatch');
   const out=await f.reader[method]({...q,scope:f.binding.scope,signal},C);
   if(signal?.aborted||!await unchanged(f,q.domain,signal))return deny('original-player-scope-changed');
   if(!out||out.authorizesWrite!==false)return deny('original-domain-source-unverified');
   if(method==='search'){
    if(out.ok!==true)return deny(out.code??'original-domain-source-unavailable');
    if(!scopeSame(out.scope,f.binding.scope)||out.query!==q.query||!Array.isArray(out.options)||out.options.some(o=>!optionValid(q.domain,o)))return deny('original-domain-option-mismatch');
    return safeSearch(q.domain,out,f.binding.scope,q)??deny('original-domain-source-unverified');
   }
   if(out.option&&(!optionValid(q.domain,out.option)||out.option.id!==q.id))return deny('original-domain-option-mismatch');
   const option=out.option?safeOption(q.domain,out.option,f.binding.scope):null;
   if(out.ok!==true)return option?{ok:false,code:out.code??'selection-changed',option,authorizesWrite:false}:deny(out.code??'selection-unverified');
   if(!option)return deny('original-domain-option-mismatch');
   if(method==='getOptionDetails'&&(!scopeSame(out.scope,f.binding.scope)||out.query!==q.query))return deny('original-domain-option-mismatch');
   if(method==='validateSelection'&&(out.option.version!==q.version||out.requiresOriginalOwnerConfirmation!==true||out.option.availability!=='available'))return deny('selection-unverified');
   return method==='getOptionDetails'?{ok:true,scope:f.binding.scope,query:q.query,option,authorizesWrite:false}:{ok:true,option,requiresOriginalOwnerConfirmation:true,authorizesWrite:false};
  }catch{return deny('original-domain-source-unavailable')}
 }
 async function prepare(domain,q){
  if(q?.domain!==domain||!key(q.version)||!reviewPolicy[domain])return noPrepare();
  try{
   const f=await readFrame(q);if(f.code||typeof f.owner.prepare!=='function'||typeof f.owner.confirm!=='function')return noPrepare();
   const v=await f.reader.validateSelection({...q,scope:f.binding.scope},C);
   if(v?.ok!==true||v.authorizesWrite!==false||!optionValid(domain,v.option)||v.option.id!==q.id||v.option.version!==q.version||v.option.availability!=='available'||v.option.confirmationPolicy!==reviewPolicy[domain]||v.requiresOriginalOwnerConfirmation!==true)return noPrepare();
   const r=await f.owner.prepare({...q,scope:f.binding.scope});
   if(!await unchanged(f,domain)||r?.ok!==true||r.authorizesWrite!==false||r.readyToConfirm!==true||!reviewValid(domain,q,r.review))return noPrepare();
   if(domain==='housing'&&r.requiresOriginalRoleScope!==true||domain==='transport'&&r.requiresOriginalPaidWaitingOwner!==true)return noPrepare();
   // Only the existing opaque source review leaves the router, never an
   // original raw command, private account, receipt secret or owner frame.
   const review=domain==='housing'?{id:r.review.id,version:r.review.version,quoteDigest:r.review.quoteDigest,operation:r.review.operation}
    :{id:r.review.id,version:r.review.version,offerDigest:r.review.offerDigest,route:r.review.route,sequence:r.review.sequence};
   return {ok:true,readyToConfirm:true,authorizesWrite:false,review,...(domain==='housing'?{requiresOriginalRoleScope:true}:{requiresOriginalPaidWaitingOwner:true})};
  }catch{return noPrepare()}
 }
 async function recover(domain,{scope,review}={}){
  try{
   if(!scope||!reviewValid(domain,review,review))return {status:'unknown'};
   const f=await frame(domain,scope.regionId);if(f.code||typeof f.owner.readReceipt!=='function'||!same(scope,f.binding.scope,['actorScope','epochId','regionId']))return {status:'unknown'};
   const r=await f.owner.readReceipt({scope:f.binding.scope,review});
   return await unchanged(f,domain)?receiptResult(r)??{status:'unknown'}:{status:'unknown'};
  }catch{return {status:'unknown'}}
 }
 async function confirm(domain,q){
  if(q?.domain!==domain||!reviewPolicy[domain]||!reviewValid(domain,q,q.review))return noCommit();
  // The original owner alone recognizes a previously committed receipt.
  // A transport retry must not displace an already-paid home or current seat.
  const prior=await recover(domain,q);if(prior.status==='owner-confirmed')return prior;
  const checked=await prepare(domain,q);if(!checked.ok||JSON.stringify(checked.review)!==JSON.stringify(q.review))return noCommit();
  const f=await readFrame(q);if(f.code||typeof f.owner.confirm!=='function'||!await unchanged(f,domain))return noCommit();
  // No generic callback. A thrown/lost response reaches UI as uncertain,
  // never fabricated denial or an automatic new original submission.
  const result=await f.owner.confirm({...q,scope:f.binding.scope});
  const after=await principal();if(!after||after.kind!==f.principal.kind||after.receipt!==f.principal.receipt||after.roleBindingDigest!==f.principal.roleBindingDigest||after.generation!==f.principal.generation||!same(after.scope,f.principal.scope,['actorScope','epochId']))return {status:'unknown'};
  return receiptResult(result)??(result?.status==='owner-declined'?noCommit():{status:'unknown'});
 }
 return Object.freeze({
  async readScope(domain,{regionId=null,signal}={}){try{const f=await frame(domain,regionId,signal);return f.code?scopeDeny(f.code):f.binding.scope}catch{return scopeDeny('original-domain-source-unavailable')}},
  searchOptions:(q,{signal}={})=>call(q,'search',signal),
  getOptionDetails:(q,{signal}={})=>call(q,'getOptionDetails',signal),
  validateSelection:(q,{signal}={})=>call(q,'validateSelection',signal),
  prepareNativeHousingSelection:q=>prepare('housing',q),confirmNativeHousingSelection:q=>confirm('housing',q),readNativeHousingReceipt:q=>recover('housing',q),
  preparePaidWaitingSelection:q=>prepare('transport',q),confirmPaidWaitingSelection:q=>confirm('transport',q),readPaidWaitingReceipt:q=>recover('transport',q)
  // Deliberately no generic writer or exact basket writer until the original
  // line-version CAS owner is available and separately installed.
 });
}
