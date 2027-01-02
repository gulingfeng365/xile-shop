import {territories} from '../../site/city2d-territories.js';
import {cities,address,industries} from '../../site/city2d-jobs.js';
import {destinationSearchTerm} from '../../site/city2d-destination-search.js';
// A supplied registry remains the only source of public geometry IDs. This
// index stores only public source identities, never applicant/tenant, prices,
// budgets, routes, credentials, complete offers or per-user search responses.
export const choiceDirectoryAuthority=Symbol('authorized public registry owner');
const regions=new Map(territories.map(t=>[t.id,{id:t.id,parentId:t.parentId,tier:t.tier,name:t.name}]));
const districtIds=territories.filter(t=>t.tier==='district').map(t=>t.id);
const cityDoorNames=new Map(cities.flatMap((_,i)=>industries.map((_,j)=>{try{const q=address(i,j);return [q.id,q.name]}catch{return ['','']}})));
const kinds=new Set(['admin-federal','admin-state','admin-city','admin-district','building','development-site','public-entrance','road-segment','bus-stop','metro-station','rail-station','airport-terminal','ferry-terminal','bus-curb']);
const key=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const samePin=(a,b)=>['world','revision','manifestDigest','registryDigest'].every(k=>a?.[k]===b?.[k]);
const denied=code=>({ok:false,code,rows:[],catalogueComplete:false,formalCompleteness:false,lowestTotalCost:null,authorizesBusiness:false});
const rowId=r=>r.kind+'\0'+r.id;
const clean=r=>{
 if(!key(r?.id)||!kinds.has(r.kind)||!['source-record','ambiguous-owner-geometry-or-district'].includes(r.status))return null;
 const digest=r.status==='source-record'?r.recordDigest:r.conflictDigest;if(!sha(digest))return null;
 return {id:r.id,kind:r.kind,label:r.kind.startsWith('admin-')?(regions.get(r.id)?.name??r.id):r.kind==='public-entrance'?(cityDoorNames.get(r.id)??r.id):r.id,
  status:r.status,digest}; // No arbitrary names from unreviewed caller fields.
};
export function originalRegionChildren(parentId,authority){
 if(authority!==choiceDirectoryAuthority||!regions.has(parentId))return denied('unverified-region');
 return {ok:true,region:{...regions.get(parentId)},rows:[...regions.values()].filter(r=>r.parentId===parentId).map(r=>({...r})),source:'original-territories',authorizesBusiness:false,formalCompleteness:false};
}
export function createChoicePublicDirectory({getRegistry,maxDistricts=296,maxRows=4096}={},authority){
 if(authority!==choiceDirectoryAuthority||typeof getRegistry!=='function'||!nat(maxDistricts)||maxDistricts<1||maxDistricts>296||!nat(maxRows)||maxRows<1||maxRows>10000)throw Error('authorized public registry required');
 const cache=new Map(),pending=new Map(),stats={cacheHits:0,registryPinReads:0,registryPageReads:0,loads:0,invalidations:0,coalesced:0};
 async function getPin(regionId){
  const registry=await getRegistry(),pin=await registry?.pin();
  if(!key(pin?.world)||!key(pin.revision)||!sha(pin.manifestDigest)||!sha(pin.registryDigest))return null;
  stats.registryPinReads++;
  const d=await registry.readDistrictPin({...pin,districtId:regionId});
  if(!d||d.districtId!==regionId||d.registryDigest!==pin.registryDigest||!sha(d.districtDigest)||!nat(d.recordCount)||d.activationEligible!==false)return null;
  return {registry,pin,d};
 }
 async function load({registry,pin,d}){
  stats.loads++;
  if(d.recordCount>maxRows)return null;
  const rows=[],seen=new Set();let offset=0;
  do{
   stats.registryPageReads++;
   const page=await registry.readDistrict({...pin,districtId:d.districtId,expectedDistrictDigest:d.districtDigest,offset,limit:200});
   if(page?.scope!=='candidate-public-source-only'||page.activationEligible!==false||page.districtId!==d.districtId||page.registryDigest!==pin.registryDigest||
      page.districtDigest!==d.districtDigest||page.total!==d.recordCount||page.offset!==offset||page.limit!==200||!Array.isArray(page.records)||page.records.length!==Math.min(200,d.recordCount-offset))return null;
   for(const raw of page.records){const row=clean(raw);if(!row||seen.has(rowId(row)))return null;seen.add(rowId(row));rows.push(row)}
   offset+=page.records.length;
   if(page.nextOffset!==(offset<d.recordCount?offset:null))return null;
  }while(offset<d.recordCount);
  return rows.sort((a,b)=>cmp(rowId(a),rowId(b)));
 }
 async function readAll(regionId,{signal}={}){
  if(signal?.aborted)return denied('query-cancelled');
  if(!districtIds.includes(regionId))return denied('unverified-district');
  let lease=null,leaseKey=null;
  try{
   const p=await getPin(regionId);if(!p||signal?.aborted)return denied(signal?.aborted?'query-cancelled':'registry-owner-unavailable');
   const {pin,d}=p,k=JSON.stringify([pin.world,regionId,d.districtDigest]);
   let old=cache.get(regionId),rows;
   if(old&&old.key===k){stats.cacheHits++;rows=old.rows;cache.delete(regionId);cache.set(regionId,old)}
   else{
    if(old){cache.delete(regionId);stats.invalidations++}
    let job=pending.get(k);
    if(job)stats.coalesced++;
    else{if(pending.size>=maxDistricts)return denied('catalogue-load-capacity');job={promise:load(p),readers:0};pending.set(k,job)}
    job.readers++;lease=job;leaseKey=k;rows=await job.promise;
   }
   if(signal?.aborted)return denied('query-cancelled');
   // Verify CURRENT source pin again, even for a cache hit. Unchanged semantic
   // districts reuse data across global revision, but stale in-flight results
   // do not attach to a changed district or global pin.
   const current=await getPin(regionId);
   if(!current||!samePin(current.pin,pin)||current.d.districtDigest!==d.districtDigest||current.d.recordCount!==d.recordCount)return denied('catalogue-revision-changed');
   if(!rows)return denied('catalogue-truncated-or-unverified');
   if(!cache.has(regionId)&&cache.size>=maxDistricts)cache.delete(cache.keys().next().value);
   cache.set(regionId,{key:k,rows});
   return {ok:true,regionId,registryRevision:pin.revision,registryDigest:pin.registryDigest,districtDigest:d.districtDigest,catalogueComplete:true,formalCompleteness:false,rows:rows.map(r=>({...r})),lowestTotalCost:null,authorizesBusiness:false};
  }catch{return denied('registry-owner-unavailable')}
  finally{if(lease&&--lease.readers===0&&pending.get(leaseKey)===lease)pending.delete(leaseKey)}
 }
 return Object.freeze({
  async readPublicDistrict({regionId,term='',limit=50,cursor=null,signal}={},auth){
   if(auth!==authority||typeof term!=='string'||term.length>80||!nat(limit)||limit<1||limit>100)return denied('invalid-directory-query');
   const all=await readAll(regionId,{signal});if(!all.ok)return all;
   const q=destinationSearchTerm(term),rows=all.rows.filter(r=>!q||destinationSearchTerm(r.label).includes(q)||destinationSearchTerm(r.id).includes(q));
   const offset=cursor===null?0:cursor?.regionId===regionId&&cursor?.term===q&&cursor?.districtDigest===all.districtDigest&&nat(cursor.offset)&&cursor.offset<rows.length?cursor.offset:null;
   if(offset===null)return denied('directory-cursor-stale');
   const next=offset+limit;
   return {...all,rows:rows.slice(offset,next),matched:rows.length,nextCursor:next<rows.length?{regionId,term:q,districtDigest:all.districtDigest,offset:next}:null};
  },
  async readPublicReferences({regionId,signal}={},auth){return auth===authority?readAll(regionId,{signal}):denied('unauthorized-directory')},
  async readPublicPin({regionId,signal}={},auth){if(auth!==authority||signal?.aborted||!districtIds.includes(regionId))return denied('unverified-district');try{const p=await getPin(regionId);return p&&!signal?.aborted?{ok:true,regionId,registryDigest:p.pin.registryDigest,districtDigest:p.d.districtDigest}:denied('registry-owner-unavailable')}catch{return denied('registry-owner-unavailable')}},
  stats(auth){return auth===authority?{...stats,cachedDistricts:cache.size,cachedRows:[...cache.values()].reduce((n,x)=>n+x.rows.length,0),pending:pending.size}:null}
 });
}
// The actual original private owner is invoked individually for EVERY query,
// including same-region concurrent actors. The public cache never touches its
// response, query preferences, budgets, qualifying data or confirmation.
export function bindPrivateChoiceSource({directory,readPrivateSnapshot,readPrivateCurrentOption}={},authority){
 if(authority!==choiceDirectoryAuthority||typeof directory?.readPublicReferences!=='function'||typeof directory?.readPublicPin!=='function'||typeof readPrivateSnapshot!=='function'||typeof readPrivateCurrentOption!=='function')throw Error('original private owner required');
 return Object.freeze({
  async readSnapshot({domain,scope,query,signal}={}){
   if(signal?.aborted||!key(scope?.actorScope))return null;
   const p=await directory.readPublicReferences({regionId:scope.regionId,signal},authority);
   if(signal?.aborted||!p.ok)return null;
   const r=await readPrivateSnapshot({domain,scope,query,publicDirectory:p,signal});
   if(signal?.aborted||r?.authorized!==true||r.catalogueDigest!==p.districtDigest)return null;
   // Before publishing a private response validate CURRENT public revision.
   const current=await directory.readPublicPin({regionId:scope.regionId,signal},authority);
   if(!current.ok||current.districtDigest!==p.districtDigest||current.registryDigest!==p.registryDigest||signal?.aborted)return null;
   return {...r,complete:r.complete===true&&r.businessScopeComplete===true&&p.catalogueComplete===true};
  },
  async readCurrentOption(q){if(!key(q?.scope?.actorScope)||q.signal?.aborted)return null;return readPrivateCurrentOption(q)}
 });
}
