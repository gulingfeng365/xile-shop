// Original G30 native market/independent rights and original exact CAS
// preparation, reused by existing regional ranking. No new housing supply,
// legal area, occupant registry, payment, title, lease, or writer.
import {territories} from '../../site/city2d-territories.js';
import catalogue from '../society/housing-supply/housing-supply-catalogue.json' with {type:'json'};
import {choiceRegionalAuthority as R,createRegionalChoiceReader} from './xl-choice-01-regional.mjs';
import {playerHousingAuthority as H,projectOriginalNationalHousingFrame,createOriginalPlayerHousingReader} from './xl-choice-01-player-housing.mjs';
import {nativeHousingMapAuthority as M} from './xl-choice-01-native-housing-map.mjs';
import {choiceDirectoryAuthority as D} from './xl-choice-01-public-directory.mjs';
export const playerHousingRegionalAuthority=Symbol('original authorized national native housing rights frame only');
const key=x=>typeof x==='string'&&x.length>0&&x.length<=180&&x===x.trim();
const same=(a,b)=>!!a&&!!b&&['epochId','worldVersion','worldMs','actorScope','motionMs','clockRevision'].every(k=>a[k]===b[k]);
const pinSame=(a,b)=>!!a&&!!b&&['world','revision','manifestDigest','registryDigest'].every(k=>a[k]===b[k]);
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const districtCity=new Map(territories.filter(d=>d.tier==='district').map(d=>[d.id,catalogue.cities.findIndex(c=>c.seat===d.parentId)]));
const oldCatalogueCount=catalogue.cities.reduce((n,c)=>n+c.listings.length,0);
const validQuery=q=>['rent','租房','原租房','native-rent','buy','买房','原买房','native-buy'].includes(q);
const deny=code=>({ok:false,code,options:[],complete:false,lowestTotalCost:null,authorizesWrite:false});
export function createOriginalNationalPlayerHousingReader({directory,mapReader,readOriginalFrame,actorScope,concurrency=8,maxCandidates=4096,ttlMs=30000,now=()=>Date.now()}={},authority){
 if(authority!==playerHousingRegionalAuthority||typeof directory?.readPublicPin!=='function'||typeof mapReader?.readCity!=='function'||typeof mapReader?.readCurrentPin!=='function'||typeof readOriginalFrame!=='function'||!key(actorScope)||catalogue.cities.length!==63||oldCatalogueCount!==1890||districtCity.size!==296)throw Error('original authenticated national housing rights and map owners required');
 let op=null;
 const current=(scope,signal)=>op?.frame&&same(op.frame.context,scope)&&!(signal??op.signal)?.aborted?op:null;
 const native=createOriginalPlayerHousingReader({mapReader:{
  readCity:({city,signal},auth)=>{
   const x=op;if(auth!==M||!x?.frame||signal?.aborted)return null;
   if(!x.cityMaps.has(city))x.cityMaps.set(city,mapReader.readCity({city,signal},M));
   return x.cityMaps.get(city);
  },
  readCurrentPin:auth=>auth===M?mapReader.readCurrentPin(M):null
 },readOwnerSnapshot:async({scope,city,mapPin,signal})=>{
  const x=current(scope,signal),r=x?.rights.get(city);if(!x||!r||!pinSame(mapPin,x.mapPin))return null;
  return {...x.frame,source:'original-native-player-housing-read-v1',scope,city,mapPin,originalMarket:{...x.frame.originalMarket,scope},rights:{...r,scope}};
 }},H);
 async function fresh(x){
  if(!x||op!==x||x.signal?.aborted)return null;
  const p=await projectOriginalNationalHousingFrame(await readOriginalFrame({signal:x.signal}),H);
  if(!p||p.frame.context.actorScope!==actorScope||op!==x||x.signal?.aborted||x.frame&&x.frameDigest!==p.digest){if(op===x)x.frame=null;return null}
  const pin=await mapReader.readCurrentPin(M);if(!pin||x.signal?.aborted||op!==x||x.mapPin&&!pinSame(x.mapPin,pin))return null;
  if(!x.frame){x.frame=p.frame;x.frameDigest=p.digest;x.mapPin=pin;x.rights=new Map(p.frame.rightsByCity.map(r=>[r.city,r]))}
  return x.frame.context;
 }
 async function binding({regionId,scope,query,domain,signal}){
  const x=current(scope,signal),city=districtCity.get(regionId);if(!x||domain!=='housing'||!validQuery(query)||city===undefined||city<0||!x.rights.has(city))return null;
  const p=await directory.readPublicPin({regionId,signal},D);
  if(p?.ok!==true||p.regionId!==regionId||p.registryDigest!==x.mapPin.registryDigest||signal?.aborted)return null;
  return {authorized:true,scope,version:await digest([x.frameDigest,scope,query,p.registryDigest,p.districtDigest]),p};
 }
 const regional=createRegionalChoiceReader({concurrency,maxCandidates,ttlMs,now,
  readActorContext:async()=>{const c=await fresh(op);return c?{authorized:true,context:c}:null},
  readRegionAuthority:async({regionId,context,domain,query,signal})=>{const b=await binding({regionId,scope:{...context,regionId},domain,query,signal});return b?{authorized:true,scope:b.scope,version:b.version}:null},
  readRegionSnapshot:async q=>{
   const b=await binding(q);if(!b)return null;
   const raw=await native.readHousingSnapshot(q,H);if(!raw?.authorized||q.signal?.aborted)return null;
   const after=await binding(q);if(!after||after.version!==b.version)return null;
   return {...raw,version:b.version};
  },
  readRegionCurrentOption:async q=>await binding(q)?native.readHousingOption(q,H):null
 },R);
 function coverage(x){
  const f=x.frame,me=f?.packet.me;if(!f)return null;
  const rights=f.rightsByCity,quotes=new Set(f.originalMarket.view.quotes.map(q=>q[0])),reviewed=rights.filter(r=>{const covered=new Set([...r.verifiedAvailableUnits,...r.verifiedDeniedUnits]);return r.complete===true&&catalogue.cities[r.city].listings.every(([unit])=>!quotes.has(unit)||covered.has(unit))}).length;
  return {originalOldCatalogueUnits:oldCatalogueCount,originalCurrentQuotedUnits:quotes.size,
   originalReviewedRightsCities:reviewed,originalUnreviewedRightsCities:63-reviewed,
   actualLegalAreaKnown:null,actualBedCapacityKnown:null,actualEntryVerified:null,hasExistingTitle:!!me.homeTitle,hasActiveLease:!!me.lease&&me.lease.until>f.packet.tick};
 }
 async function run(method,q,auth){
  if(auth!==authority||q?.signal?.aborted||method==='search'&&(q?.domain!=='housing'||!validQuery(q.query)))return deny('invalid-original-national-housing-request');
  if(op)return deny('original-national-housing-read-in-progress');
  const x={signal:q?.signal,frame:null,frameDigest:null,mapPin:null,rights:null,cityMaps:new Map()};op=x;
  try{
   const checked=await regional[method==='prepareOriginalSelection'?'validateOriginalSelection':method](q,R);
   if(!checked?.ok)return checked;
   if(method==='prepareOriginalSelection'){
    // Server-only exact original review. One additional original frame check
    // follows the existing regional validation, no external mutation/POST.
    const ownerInput=checked.ownerInput,asked={...ownerInput,regionId:ownerInput.scope.regionId},prior=await binding(asked);if(!prior)return deny('original-national-housing-review-changed');
    const p=await native.prepareOriginalIntent(ownerInput,H);
    if(!p?.ok||p.readyToConfirm!==true||p.authorizesWrite!==false||p.review?.id!==ownerInput.id||p.review.version!==ownerInput.version||!await fresh(x))return deny('original-national-housing-review-changed');
    const after=await binding(asked);if(!after||after.version!==prior.version)return deny('original-national-housing-review-changed');
    return {...p,ownerInput,originalConfirmationRequired:true,authorizesWrite:false};
   }
   return {...checked,scopeReason:'original-native-housing-national-only',housingSourceCoverage:coverage(x)};
  }finally{x.cityMaps.clear();x.frame=null;x.frameDigest=null;x.rights=null;if(op===x)op=null}
 }
 return Object.freeze({search:(q,auth)=>run('search',q,auth),validateOriginalSelection:(q,auth)=>run('validateOriginalSelection',q,auth),
  // Host must still invoke its existing exact original CAS explicitly. This
  // is server review input only, never a browser auto-confirm callback.
  prepareOriginalSelection:(q,auth)=>run('prepareOriginalSelection',q,auth),
  clear(auth){return auth===authority&&!op&&regional.clear(R)}});
}
