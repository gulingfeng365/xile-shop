import {territories} from '../../site/city2d-territories.js';
import {choiceReadAuthority,createChoiceReader,projectScopedChoiceSnapshot,evaluateScopedChoices} from './xl-choice-01-core.mjs';
// One private, ephemeral reader per authenticated owner interaction. No
// shared results cache/ledger, no global resident scan, no writes. Original
// owner supplies indexed whole district snapshot & lightweight current pin.
export const choiceRegionalAuthority=Symbol('regional original owner reader');
const byId=new Map(territories.map(t=>[t.id,t])),districts=territories.filter(t=>t.tier==='district');
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b)=>['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a?.[k]===b?.[k]);
const contextSame=(a,b)=>['epochId','worldVersion','worldMs','actorScope','motionMs','clockRevision'].every(k=>a?.[k]===b?.[k]);
const contextValid=x=>key(x?.epochId)&&key(x.actorScope)&&nat(x.worldVersion)&&nat(x.worldMs)&&((x.motionMs===undefined&&x.clockRevision===undefined)||(nat(x.motionMs)&&nat(x.clockRevision)));
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const clone=x=>structuredClone(x);
const safeScope=x=>Object.fromEntries(['epochId','worldVersion','worldMs','actorScope','regionId','motionMs','clockRevision'].filter(k=>x[k]!==undefined).map(k=>[k,x[k]]));
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const denied=code=>({ok:false,code,options:[],complete:false,lowestTotalCost:null,authorizesWrite:false});
function expand(selection){
 if(selection?.kind==='districts'){
  if(!Array.isArray(selection.ids)||selection.ids.length<1||selection.ids.length>296||new Set(selection.ids).size!==selection.ids.length||selection.ids.some(x=>byId.get(x)?.tier!=='district'))return null;
  return [...selection.ids].sort(cmp)
 }
 const region=byId.get(selection?.id);
 if(!region||region.tier!==selection.kind||!['city','state','federal'].includes(region.tier))return null;
 return districts.filter(d=>region.tier==='federal'?true:region.tier==='city'?d.parentId===region.id:byId.get(d.parentId)?.parentId===region.id).map(d=>d.id).sort(cmp);
}
export function originalRegionalScope(selection,auth){
 if(auth!==choiceRegionalAuthority)return denied('unauthorized-region');
 const ids=expand(selection);return ids?{ok:true,regions:ids.map(id=>({id,name:byId.get(id).name,parentId:byId.get(id).parentId})),authorizesWrite:false}:denied('invalid-regional-scope');
}
async function bounded(items,max,fn,signal){
 const results=new Array(items.length);let next=0;
 async function worker(){while(!signal?.aborted){const i=next++;if(i>=items.length)return;results[i]=await fn(items[i],i)}}
 await Promise.all(Array.from({length:Math.min(max,items.length)},worker));return results;
}
const pinEqual=(a,b)=>a?.status===b?.status&&(a?.status!=='authorized'?a?.reason===b?.reason:a.version===b.version&&same(a.scope,b.scope));
export function createRegionalChoiceReader({readActorContext,readRegionAuthority,readRegionSnapshot,readRegionCurrentOption,concurrency=8,maxCandidates=4096,ttlMs=30000,now=()=>Date.now()}={},authority){
 if(authority!==choiceRegionalAuthority||[readActorContext,readRegionAuthority,readRegionSnapshot,readRegionCurrentOption,now].some(f=>typeof f!=='function')||
    !nat(concurrency)||concurrency<1||concurrency>16||!nat(maxCandidates)||maxCandidates<1||maxCandidates>16384||!nat(ttlMs)||ttlMs<1||ttlMs>60000)throw Error('authorized regional original owners required');
 let session=null,sessionTimer=null,serial=0;
 function dropSession(){session=null;if(sessionTimer!==null){clearTimeout(sessionTimer);sessionTimer=null}}
 function setSession(s){dropSession();session=s;sessionTimer=setTimeout(()=>{if(session===s)dropSession()},ttlMs);sessionTimer?.unref?.()}
 async function context(){try{const r=await readActorContext();return r?.authorized===true&&contextValid(r.context)?safeScope(r.context):null}catch{return null}}
 async function pin(regionId,domain,query,ctx,signal){
  if(signal?.aborted)return {status:'unverified',reason:'regional-query-cancelled'};
  try{
   const r=await readRegionAuthority({regionId,domain,query,context:clone(ctx),signal});
   if(r?.authorized===false)return {status:'denied',reason:'original-owner-denied'};
   if(r?.authorized!==true||!key(r.version)||r.scope?.regionId!==regionId||!contextSame(r.scope,ctx))return {status:'unverified',reason:'original-region-pin-unverified'};
   return {status:'authorized',version:r.version,scope:safeScope(r.scope)};
  }catch{return {status:'unverified',reason:'original-region-source-unavailable'}}
 }
 const configKey=({domain,query,ids,mode,sortMetric,routeFilter,filters,preferences})=>JSON.stringify([domain,query,ids,mode,sortMetric,routeFilter,Object.entries(filters).sort(),Object.entries(preferences).sort()]);
 async function checkPins(pins,ids,domain,query,ctx,signal){
  const values=await bounded(ids,concurrency,id=>pin(id,domain,query,ctx,signal),signal);
  return values.map((p,i)=>pinEqual(p,pins[i]));
 }
 function page(s,offset,limit){
  const next=offset+limit;
  return {ok:true,scope:{epochId:s.context.epochId,worldVersion:s.context.worldVersion,worldMs:s.context.worldMs,actorScope:s.context.actorScope},
   query:s.query,mode:s.mode,sort:s.evaluated.sort,routeFilter:s.evaluated.routeFilter,routeCoverage:s.evaluated.routeCoverage,noCurrentRoute:s.evaluated.noCurrentRoute,regions:s.ids.length,regionCoverage:clone(s.coverage),complete:s.complete,matched:s.evaluated.sorted.length,
   searchLimited:s.truncated,uncertainFilterCount:s.evaluated.uncertainFilterCount,lowestTotalCost:s.lowestTotalCost,
   knownAvailableSubsetMin:s.evaluated.knownAvailableSubsetMin,...(s.domain==='jobs'?{highestWage:s.complete?s.evaluated.highestWage:null,knownAvailableSubsetMaxWage:s.evaluated.knownAvailableSubsetMaxWage}:{}),options:clone(s.evaluated.sorted.slice(offset,next)),nextCursor:next<s.evaluated.sorted.length?{stamp:s.stamp,offset:next}:null,
   authorizesWrite:false};
 }
 return Object.freeze({
  async search({domain,query,selection,preferences={},filters={},mode='recommended',sortMetric=null,routeFilter='any',limit=25,cursor=null,signal}={},auth){
   const n=++serial;
   if(auth!==authority){dropSession();return denied('unauthorized-regional-read')}
   const ids=expand(selection);
   // Validate ranking input before any original private owner call.
   const empty=evaluateScopedChoices({domain,rows:[],preferences,filters,mode,sortMetric,routeFilter},choiceReadAuthority);
   if(!ids||!key(query)||!nat(limit)||limit<1||limit>100||!empty.ok||signal?.aborted)return denied('invalid-regional-query');
   const config=configKey({domain,query,ids,mode,sortMetric,routeFilter,filters,preferences});
   try{
    const ctx=await context();if(!ctx||signal?.aborted||n!==serial){if(n===serial)dropSession();return denied('regional-role-unverified')}
    if(cursor!==null){
     const s=session;
     if(!s||now()-s.createdAt>ttlMs||!contextSame(ctx,s.context)||s.config!==config||cursor.stamp!==s.stamp||!nat(cursor.offset)||cursor.offset>=s.evaluated.sorted.length){if(n===serial)dropSession();return denied('regional-cursor-stale')}
     // Lightweight per-region original authorization & revision only;
     // never reread the underlying private candidate snapshots on pagination.
     const current=await checkPins(s.pins,s.ids,domain,query,ctx,signal),latest=await context();
     if(signal?.aborted||n!==serial||!contextSame(latest,ctx)||current.length!==ids.length||current.some(x=>!x)){if(n===serial)dropSession();return denied('regional-cursor-stale')}
     return page(s,cursor.offset,limit);
    }
    dropSession();
    const pins=await bounded(ids,concurrency,id=>pin(id,domain,query,ctx,signal),signal);
    if(signal?.aborted||n!==serial)return denied('regional-query-cancelled');
    // Read bounded deterministic district batches, releasing excess data
    // before the next batch. Once full, remaining owner pins are known but
    // candidate snapshots are explicitly NOT read; never claim completeness.
    const read=[];let retained=0,truncated=false;
    for(let start=0;start<ids.length;start+=concurrency){
     const batch=ids.slice(start,start+concurrency);
     const received=await bounded(batch,concurrency,async(regionId,j)=>{
      const p=pins[start+j];
      if(p.status!=='authorized'||signal?.aborted)return {p,status:p.status,reason:p.reason??null,rows:[],count:null};
      if(retained>=maxCandidates)return {p,status:'unread-budget',reason:'candidate-budget-not-read',rows:[],count:null};
      try{
       const raw=await readRegionSnapshot({regionId,domain,scope:p.scope,query,signal});
       if(signal?.aborted)return {p,status:'unverified',reason:'regional-query-cancelled',rows:[],count:null};
       const projected=projectScopedChoiceSnapshot({domain,scope:p.scope,query,snapshot:raw},choiceReadAuthority);
       if(!projected.ok)return {p,status:'unverified',reason:projected.code,rows:[],count:null};
       if(projected.version!==p.version)return {p,status:'unverified',reason:'original-region-source-version-changed',rows:[],count:null};
       return {p,status:projected.complete?'complete':'incomplete',reason:projected.complete?null:'original-region-source-incomplete',rows:projected.rows,count:projected.rows.length};
      }catch{return {p,status:'unverified',reason:'original-region-source-unavailable',rows:[],count:null}}
     },signal);
     if(signal?.aborted||n!==serial)return denied('regional-query-cancelled');
     for(const r of received){
      const take=maxCandidates-retained,sorted=[...r.rows].sort((a,b)=>cmp(a.id,b.id));
      if(sorted.length>take){truncated=true;r.status='truncated';r.reason='candidate-budget-truncated'}
      if(r.status==='unread-budget')truncated=true;
      r.rows=sorted.slice(0,take);retained+=r.rows.length;read.push(r);
     }
    }
    const current=await checkPins(pins,ids,domain,query,ctx,signal),latest=await context();
    if(signal?.aborted||n!==serial||!contextSame(latest,ctx))return denied('regional-role-changed');
    const rows=[],coverage=[];
    for(let i=0;i<ids.length;i++){
     const d=ids[i],r=read[i];
     if(!current[i]){coverage.push({regionId:d,name:byId.get(d).name,status:'changed',reason:'original-region-pin-changed',candidateCount:null,loadedCount:0});continue}
     coverage.push({regionId:d,name:byId.get(d).name,status:r.status,reason:r.reason??null,candidateCount:r.count,loadedCount:r.rows.length});
     for(const x of r.rows)rows.push({...x,id:'regional:'+await hash([d,x.id]),originalId:x.id,regionId:d,regionName:byId.get(d).name,sourceScope:r.p.scope});
    }
    // A global minimum is deliberately stricter than a single-district
    // candidate minimum: any missing/expired eligible proof or district
    // truncation prevents a national/range-wide assertion.
    const allDistricts=coverage.every(x=>x.status==='complete')&&!truncated;
    const evaluated=evaluateScopedChoices({domain,rows,preferences,filters,mode,sortMetric,routeFilter,complete:allDistricts},choiceReadAuthority);if(!evaluated.ok)return evaluated;
    const complete=allDistricts&&evaluated.unresolved.length===0&&!rows.some(x=>x.reason==='expired-or-unbounded');
    const stamp=await hash([ctx,config,pins,coverage,evaluated.sorted,evaluated.unresolved]);
    if(signal?.aborted||n!==serial)return denied('regional-query-cancelled');
    const s={context:ctx,config,query,domain,mode,ids,pins,coverage,truncated,evaluated,complete,lowestTotalCost:complete?evaluated.lowestTotalCost:null,stamp,createdAt:now()};
    setSession(s);return page(s,0,limit);
   }catch{if(n===serial)dropSession();return denied('regional-source-unavailable')}
  },
  async validateOriginalSelection({id,version}={},auth){
   if(auth!==authority||!key(id)||!key(version)||!session||now()-session.createdAt>ttlMs)return denied('regional-selection-stale');
   const s=session,n=serial,picked=s.evaluated.sorted.find(x=>x.id===id);
   if(!picked||picked.version!==version||picked.availability!=='available')return denied('regional-selection-unverified');
   try{
    const ctx=await context();if(!contextSame(ctx,s.context)){if(n===serial&&session===s)dropSession();return denied('regional-role-changed')}
    const i=s.ids.indexOf(picked.regionId),current=await pin(picked.regionId,s.domain,s.query,ctx);
    if(!pinEqual(current,s.pins[i])||current.status!=='authorized'){if(n===serial&&session===s)dropSession();return denied('regional-selection-stale')}
    const reader=createChoiceReader({readSnapshot:async()=>null,readCurrentOption:q=>readRegionCurrentOption({regionId:picked.regionId,...q})},choiceReadAuthority);
    const ownerInput={domain:s.domain,scope:current.scope,query:s.query,id:picked.originalId,version:picked.version};
    const r=await reader.validateSelection(ownerInput,choiceReadAuthority);
    const after=await pin(picked.regionId,s.domain,s.query,ctx),latest=await context();
    if(n!==serial||session!==s||!contextSame(latest,ctx)||!pinEqual(after,current)||r?.ok!==true||r.option?.source!==picked.source||r.option.expiresAt!==picked.expiresAt||r.option.expiresMotionMs!==picked.expiresMotionMs||r.option.fulfillment!==picked.fulfillment||r.option.routeStatus!==picked.routeStatus||JSON.stringify(r.option.routeProof)!==JSON.stringify(picked.routeProof)||JSON.stringify(r.option.stationSource)!==JSON.stringify(picked.stationSource)||
      JSON.stringify(r.option?.metrics)!==JSON.stringify(picked.metrics)||JSON.stringify(r.option?.orderLines)!==JSON.stringify(picked.orderLines))return denied('regional-selection-stale');
    return {ok:true,ownerInput,option:r.option,requiresOriginalOwnerConfirmation:true,authorizesWrite:false};
   }catch{return denied('regional-selection-unverified')}
  },
  clear(auth){if(auth===authority){serial++;dropSession();return true}return false}
 });
}
