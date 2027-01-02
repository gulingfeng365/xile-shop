// Native original G29 recruitment guard + existing regional sorter + exact
// A public source worksite pins. No jobs created, no new application writer,
// no POP roster, budget ledger, simulated commute or physical position.
import {territories} from '../../site/city2d-territories.js';
import {cities,baseFirms,address} from '../../site/city2d-jobs.js';
import {choiceRegionalAuthority as R,createRegionalChoiceReader} from './xl-choice-01-regional.mjs';
import {playerJobsAuthority as J,createOriginalPlayerJobsReader,projectOriginalNationalJobsFrame,originalPlayerJobDoorIds} from './xl-choice-01-player-jobs.mjs';
import {choiceDirectoryAuthority as D} from './xl-choice-01-public-directory.mjs';
export const playerJobsRegionalAuthority=Symbol('original authenticated country-wide native job scope only');
const nat=x=>Number.isSafeInteger(x)&&x>=0,key=x=>typeof x==='string'&&x.length>0&&x.length<=180&&x===x.trim(),sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const fields=['epochId','worldVersion','worldMs','actorScope','motionMs','clockRevision'];
const same=(a,b)=>!!a&&!!b&&fields.every(k=>a[k]===b[k]);
const pinSame=(a,b)=>!!a&&!!b&&['world','revision','manifestDigest','registryDigest'].every(k=>a[k]===b[k]);
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const districts=territories.filter(t=>t.tier==='district'),byDistrict=new Map(districts.map(d=>[d.id,cities.findIndex(c=>c.id===d.parentId)]));
const knownBaseIds=new Set(Array.from({length:baseFirms},(_,i)=>address(Math.floor(i/12),i%12).id));
const deny=code=>({ok:false,code,options:[],complete:false,highestWage:null,authorizesWrite:false});
function publicPinValid(p){return key(p?.world)&&key(p.revision)&&sha(p.manifestDigest)&&sha(p.registryDigest)}
// One public-only projection cache can be shared across authenticated roles.
// Existing A kind pages, exact content/district pins, no original map rebuild
// and no copies of unrelated public objects or private firms/availability.
export function createNativeJobPublicWorksiteReader({getRegistry}={},auth){
 if(auth!==playerJobsRegionalAuthority||typeof getRegistry!=='function')throw Error('original A public source owner required');
 let cache=null,pending=null;
 const copyMap=r=>({...r,pin:{...r.pin},source:new Map([...r.source].map(([k,v])=>[k,v?{...v}:null])),districtPins:new Map(r.districtPins)});
 async function build(registry,p,signal){
  const source=new Map(),districtPins=new Map();let pages=0,records=0;
  for(const d of districts){
   if(signal?.aborted)return null;
   const meta=await registry.readDistrictKindPin({...p,districtId:d.id,kind:'public-entrance'});
   if(meta?.districtId!==d.id||meta.kind!=='public-entrance'||meta.registryDigest!==p.registryDigest||!sha(meta.districtDigest)||!nat(meta.total)||meta.activationEligible!==false)return null;
   districtPins.set(d.id,meta.districtDigest);
   for(let offset=0;;){
    const page=await registry.readDistrict({...p,districtId:d.id,kind:'public-entrance',expectedDistrictDigest:meta.districtDigest,offset,limit:200});
    if(page?.scope!=='candidate-public-source-only'||page.activationEligible!==false||page.districtId!==d.id||page.registryDigest!==p.registryDigest||page.districtDigest!==meta.districtDigest||page.total!==meta.total||page.offset!==offset||page.limit!==200||!Array.isArray(page.records)||page.records.length!==Math.min(200,meta.total-offset))return null;
    pages++;records+=page.records.length;
    for(const r of page.records){
     if(!knownBaseIds.has(r.id)&&!/^front-\d{1,2}-\d+$/.test(r.id))continue;
     // An ambiguous or multi-district marker is not an exact worksite.
     if(r.kind!=='public-entrance'||r.status!=='source-record'||!sha(r.recordDigest)){source.set(r.id,null);continue}
     if(source.has(r.id)){source.set(r.id,null);continue}source.set(r.id,{districtId:d.id,recordDigest:r.recordDigest});
    }
    offset+=page.records.length;if(page.nextOffset!==(offset<meta.total?offset:null))return null;if(offset>=meta.total)break;
   }
  }
  if(signal?.aborted||!pinSame(p,await registry.pin()))return null;
  return {pin:p,source,districtPins,pages,records,verifiedBase: [...knownBaseIds].filter(id=>source.get(id)).length};
 }
 return Object.freeze({
  async read({signal}={},token){
   if(token!==auth||signal?.aborted||baseFirms!==756||districts.length!==296)return null;
   try{
    const registry=await getRegistry(),p=await registry?.pin();if(!publicPinValid(p)||typeof registry.readDistrictKindPin!=='function'||typeof registry.readDistrict!=='function')return null;
    if(signal?.aborted)return null;if(cache&&pinSame(cache.pin,p))return copyMap(cache);
    // Coalesce only immutable public source reads. Abort of one requester
    // may discard this public build but can never expose another private role.
    if(!pending||!pinSame(pending.pin,p)){
     const work={pin:p,promise:build(registry,p,signal)};pending=work;
     work.promise.finally(()=>{if(pending===work)pending=null}).catch(()=>{});
    }
    const r=await pending.promise;
    if(!r||signal?.aborted||!pinSame(r.pin,p)||!pinSame(r.pin,await registry.pin()))return null;
    cache=r;return copyMap(r);
   }catch{return null}
  },
  async pin(token){if(token!==auth)return null;try{const r=await getRegistry(),p=await r?.pin();return publicPinValid(p)?p:null}catch{return null}}
 });
}
function mappedFirms(frame,map){
 const mapped=new Map(),missingByCity=new Map();let missing=0,missingInvalid=0;
 for(let i=0;i<frame.packet.firms.length;i++){
  const f=frame.packet.firms[i],city=i<baseFirms?Math.floor(i/12):f?.city;
  const doors=originalPlayerJobDoorIds(f,i,J);
  const matches=Array.isArray(doors)&&doors.length?doors.map(id=>map.source.get(id)):null;
  if(!matches||matches.some(x=>!x||byDistrict.get(x.districtId)!==city)||new Set(matches.map(x=>x.districtId)).size!==1||i<baseFirms&&(f.city!==city||f.sector!==i%12)){
   missing++;if(nat(city)&&cities[city])missingByCity.set(city,(missingByCity.get(city)??0)+1);else missingInvalid++;continue;
  }
  const id=matches[0].districtId,rows=mapped.get(id)??new Map();rows.set(i,{doors,proofs:matches.map(x=>x.recordDigest)});mapped.set(id,rows);
 }
 return {mapped,missing,missingByCity,missingInvalid};
}
export function createOriginalNationalPlayerJobsReader({directory,worksites,readOriginalFrame,actorScope,concurrency=8,maxCandidates=4096,ttlMs=30000,now=()=>Date.now()}={},authority){
 if(authority!==playerJobsRegionalAuthority||typeof readOriginalFrame!=='function'||typeof directory?.readPublicPin!=='function'||typeof worksites?.read!=='function'||typeof worksites?.pin!=='function'||!key(actorScope))throw Error('original per-role regional job owners required');
 let op=null;
 const current=(scope,signal)=>op?.frame&&same(op.frame.context,scope)&&!(signal??op.signal)?.aborted?op:null;
 const cityReader=createOriginalPlayerJobsReader({
  readOwnerSnapshot:async({scope,query,signal})=>{
   const x=current(scope,signal),city=cities.findIndex(c=>c.id===scope.regionId);if(!x||city<0)return null;
   return {...x.frame,source:'original-player-recruitment-packet-v1',scope,city,firmIndices:x.frame.packet.firms.flatMap((f,i)=>f?.city===city?[i]:[])};
  },
  // G36 original packet alone never proves dynamic route, journey time,
  // physical arrival, present shift or new employment. B/actual movement
  // source is a separate owner; no inferred route in this read.
  readCommuteProof:async()=>null
 },J);
 const cityScope=(scope,city)=>({...scope,regionId:cities[city].id});
 async function binding({regionId,scope,query,domain,signal}){
  const x=current(scope,signal),city=byDistrict.get(regionId);if(!x||domain!=='jobs'||!nat(city))return null;
  const p=await directory.readPublicPin({regionId,signal},D);
  if(p?.ok!==true||p.regionId!==regionId||p.registryDigest!==x.map.pin.registryDigest||p.districtDigest!==x.map.districtPins.get(regionId)||signal?.aborted)return null;
  return {authorized:true,scope,version:await digest([x.frameDigest,query,scope,p.registryDigest,p.districtDigest]),p,x,city};
 }
 function citySnapshot(x,scope,query,city,signal){
  const old=x.cities.get(city);if(old)return old;
  const work=cityReader.readJobsSnapshot({domain:'jobs',scope:cityScope(scope,city),query,signal},J);x.cities.set(city,work);return work;
 }
 async function option(o,scope,binding,firm){
  const proof=binding.x.mapping.mapped.get(scope.regionId)?.get(firm);if(!proof)return null;
  return {...o,scope,version:await digest([o.version,binding.p.registryDigest,binding.p.districtDigest,scope,proof])};
 }
 const regional=createRegionalChoiceReader({concurrency,maxCandidates,ttlMs,now,
  readActorContext:async()=>{
   const x=op;if(!x||x.signal?.aborted)return null;
   const p=await projectOriginalNationalJobsFrame(await readOriginalFrame({signal:x.signal}),J);
   if(!p||p.frame.context.actorScope!==actorScope||op!==x||x.signal?.aborted||x.frame&&x.frameDigest!==p.digest){if(op===x)x.frame=null;return null}
   if(!x.frame){
    const map=await worksites.read({signal:x.signal},authority);
    if(!map||op!==x||x.signal?.aborted)return null;
    x.frame=p.frame;x.frameDigest=p.digest;x.map=map;x.mapping=mappedFirms(p.frame,map);
   }else if(!pinSame(x.map.pin,await worksites.pin(authority)))return null;
   return {authorized:true,context:x.frame.context};
  },
  readRegionAuthority:async({regionId,context,domain,query,signal})=>{const b=await binding({regionId,scope:{...context,regionId},domain,query,signal});return b?{authorized:true,scope:b.scope,version:b.version}:null},
  readRegionSnapshot:async q=>{
   const b=await binding(q);if(!b)return null;const {x,city}=b,rows=x.mapping.mapped.get(q.regionId)??new Map(),options=[];
   let complete=x.frame.complete===true&&!x.mapping.missingInvalid&&!x.mapping.missingByCity.has(city);
   if(rows.size){
    const raw=await citySnapshot(x,q.scope,q.query,city,q.signal);if(!raw?.authorized||q.signal?.aborted)return null;
    complete&&=raw.complete===true;
    for(const o of raw.options){
     const i=Number(o.id.split(':')[1]);if(!rows.has(i))continue;
     const v=await option(o,q.scope,b,i);if(v)options.push(v);else complete=false;
    }
   }
   return {authorized:true,scope:q.scope,query:q.query,version:b.version,complete,options};
  },
  readRegionCurrentOption:async q=>{
   const b=await binding(q);if(!b||!/^player-job:\d+:[0-4]$/.test(q.id))return null;
   const i=Number(q.id.split(':')[1]);if(!b.x.mapping.mapped.get(q.regionId)?.has(i))return null;
   const raw=await cityReader.readJobsOption({...q,scope:cityScope(q.scope,b.city)},J);
   return raw?.authorized&&raw.option?{authorized:true,option:await option(raw.option,q.scope,b,i)}:null;
  }
 },R);
 async function run(method,q,auth){
  if(auth!==authority||q?.signal?.aborted||method==='search'&&(q?.domain!=='jobs'||!key(q.query)||q.query.length>80))return deny('invalid-original-regional-jobs-request');
  if(op)return deny('original-regional-jobs-read-in-progress');
  const x={signal:q?.signal,frame:null,frameDigest:null,map:null,mapping:null,cities:new Map()};op=x;
  try{const r=await regional[method](q,R),m=x.mapping;
   return r?.ok&&m?{...r,scopeReason:'original-native-jobs-packet-only',sourceWorksiteCoverage:{originalRegisteredFirms:x.frame?.totalFirmCount??null,sourceMappedFirms:[...m.mapped.values()].reduce((n,v)=>n+v.size,0),unmappedFirms:m.missing,unmappedNativePlayerSlots:m.missing*5},...(method==='validateOriginalSelection'?{confirmationPolicy:'review-only'}:{})}:r
  }finally{x.cities.clear();x.frame=null;x.frameDigest=null;x.mapping=null;if(op===x)op=null}
 }
 return Object.freeze({search:(q,auth)=>run('search',q,auth),validateOriginalSelection:(q,auth)=>run('validateOriginalSelection',q,auth),clear(auth){return auth===authority&&!op&&regional.clear(R)}});
}
