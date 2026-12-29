// Independent private materializer. No public routes or formal writes.
// Original R2 owners supply read-only source/archives, dedicated cache is separate.
import {mobilityOverlayAuthority as auth,openSealedMobilityOverlay,projectSealedMobilityDistrict,restoreSealedMobilityDistrict,sealMobilityGroup,restoreMobilityGroup,closeSealedMobilityGroups,openMobilityDistrictRanges,scanMobilityRange,restoreMobilityRangeScan,closeMobilityRangeQuota,restoreMobilityRangeQuota,projectMobilityRange,restoreMobilityRangeResult,closeMobilityDistrictRanges,extractMobilityRangeBatch,restoreMobilityRangeSlice} from './world63-national-life-mobility-overlay.mjs';
import {lifeNamespace} from './world63-national-life-report.mjs';
import {fingerprint,checkpointLimit} from './world63-national-life-checkpoint.mjs';
export const mobilityCacheAuthority=Symbol('model-only bounded mobility cache operator');
const sha=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const encode=x=>new TextEncoder().encode(JSON.stringify(x)),parse=b=>JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(b));
const check=(ok,why)=>{if(!ok)throw Error(why)},off=code=>({ok:false,code,formal:false});
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const unhex=x=>Uint8Array.from(x.match(/.{2}/g),s=>parseInt(s,16));
const index=x=>Number.isSafeInteger(x);
export async function createNationalMobilityMaterializer(options,authority){
 if(authority!==mobilityCacheAuthority||options?.enabled!==true||!options.inputs?.get||!options.archive?.get||!options.cache?.get||!options.cache?.put||
  options.cache===options.archive||options.cache===options.inputs||typeof options.readScope!=='function'||!sha(options.root))return null;
 const {inputs,archive,cache,key,root,readScope,expectedSeal,expectedReportHash,expectedDay}=options;
 const pinned=expectedSeal!==undefined||expectedReportHash!==undefined||expectedDay!==undefined;
 if(pinned&&(!sha(expectedSeal)||!sha(expectedReportHash)||!index(expectedDay)||expectedDay<1))return null;
 if(key?.type!=='secret'||key.extractable||key.algorithm?.name!=='HMAC'||key.algorithm?.hash?.name!=='SHA-256'||
  !key.usages.includes('sign')||!key.usages.includes('verify'))return null;
 const active=()=>options.enabled===true&&options.inputs===inputs&&options.archive===archive&&options.cache===cache&&options.key===key&&options.root===root&&options.readScope===readScope&&options.expectedSeal===expectedSeal&&options.expectedReportHash===expectedReportHash&&options.expectedDay===expectedDay;
 const raw=async(store,id,limit,digest=null,metadata=true,optional=false)=>{
  check(active(),'disabled');const file=await store.get(id);check(active(),'disabled');
  if(!file&&optional)return null;
  check(index(file?.size)&&file.size>0&&file.size<=limit,'object-unavailable');
  const b=new Uint8Array(await file.arrayBuffer());check(active()&&b.byteLength===file.size,'object-invalid');
  const hash=await fingerprint(b);check((!metadata||file.customMetadata?.digest===hash)&&(!digest||digest===hash),'object-digest');
  return b
 };
 async function context(){
  check(active(),'disabled');
  const scope=await readScope();
  check(active()&&scope?.ok===true&&scope.source==='formal-committed-processed-clock-v1'&&scope.root===root&&scope.readyForActualActivities===true&&scope.paused===false,'owner-clock');
  const prefix=lifeNamespace(scope,root);check(prefix,'owner-scope');
  const progressBytes=await raw(archive,prefix+'progress',2048),p=parse(progressBytes);
  const day=p.day-1;check(index(day)&&day>=1,'no-sealed-day');
  const reportBytes=await raw(archive,prefix+'reports/'+day,512*1024,p.reportHash),
   closureBytes=await raw(archive,prefix+'national-life/'+root+'/'+day+'/complete',4*1024*1024,p.closedHash),
   catalogueBytes=await raw(inputs,'national-life-inputs/'+root+'/catalogue.json',512*1024,root,false);
  const pin=await openSealedMobilityOverlay({scope,catalogueBytes,progressBytes,reportBytes,closureBytes},auth);
  check(pin&&active(),'invalid-sealed-model');
  check(!pinned||pin.sourceSeal===expectedSeal&&pin.reportHash===expectedReportHash&&pin.sourceDay===expectedDay,'job-source-seal-changed');
  return {pin,entries:parse(closureBytes).entries,catalogue:parse(catalogueBytes),
   sourcePrefix:prefix+'national-life/'+root+'/'+day+'/',
   cachePrefix:'national-life-mobility-overlay-v1/'+scope.epochId+'/'+scope.epochAt+'/'+root+'/'+pin.sourceSeal+'/',
   pointer:prefix+'progress'}
 }
 const sameSeal=async c=>{
  const b=await raw(archive,c.pointer,2048),p=parse(b);
  const scope=await readScope();
  return active()&&scope?.root===root&&scope.epochId===c.pin.epochId&&scope.epochAt===c.pin.epochAt&&scope.readyForActualActivities===true&&scope.paused===false&&
   p.root===root&&p.epochId===scope.epochId&&p.epochAt===scope.epochAt&&scope.processedWorldMs>=p.processedWorldMs&&scope.worldVersion>=p.worldVersion&&p.day-1===c.pin.sourceDay&&p.closedHash===c.pin.sourceSeal&&p.reportHash===c.pin.reportHash
 };
 const signBody=(id,body)=>encode(['mobility-cache-envelope-v1',id,body]);
 async function verifyEnvelope(id,body,mac){
  return sha(mac)&&await crypto.subtle.verify('HMAC',key,unhex(mac),signBody(id,body));
 }
 async function readCache(c,part,optional=false){
  const id=c.cachePrefix+part,b=await raw(cache,id,256*1024,null,true,optional);
  if(!b)return null;
  const e=parse(b);check(e?.body&&await verifyEnvelope(id,e.body,e.mac),'cache-owner-signature');
  return {body:e.body,verify:async v=>v===e.body&&await verifyEnvelope(id,v,e.mac)}
 }
 async function publish(c,part,body){
  check(active()&&await sameSeal(c),'changed-source-seal');
  const id=c.cachePrefix+part,mac=hex(await crypto.subtle.sign('HMAC',key,signBody(id,body))),b=encode({body,mac}),digest=await fingerprint(b);
  check(b.byteLength<=256*1024,'cache-size');
  let saved;try{saved=await cache.put(id,b,{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{digest}})}catch{}
  const persisted=await raw(cache,id,256*1024,digest);
  check(persisted&&active()&&await sameSeal(c),'cache-readback');return {saved:Boolean(saved),digest};
 }
 async function project(indexNumber,operator){
  if(operator!==mobilityCacheAuthority||!index(indexNumber)||indexNumber<0||indexNumber>=296)return off('scope');
  try{
   const c=await context(),row=c.catalogue.rows[indexNumber],entry=c.entries[indexNumber],part='district/'+row.district;
   const existing=await readCache(c,part,true);
   if(existing){check(await restoreSealedMobilityDistrict(c.pin,existing.body,existing.verify,auth)&&await sameSeal(c),'cache-invalid');return {ok:true,code:'district-replayed',sourceSeal:c.pin.sourceSeal,district:row.district,formal:false,digest:existing.body.overlayDigest}}
   if(row.households>32768)return {ok:false,code:'bounded-range-required',formal:false,district:row.district};
   const sourceBytes=await raw(inputs,'national-life-inputs/'+root+'/districts/'+row.district+'.json',4*1024*1024,row.digest,false),
    checkpointBytes=await raw(archive,c.sourcePrefix+row.district,checkpointLimit(row),entry.hash);
   const result=await projectSealedMobilityDistrict(c.pin,{district:row.district,sourceBytes,checkpointBytes},auth);
   check(result,'district-computation');await publish(c,part,result);
   return {ok:true,code:'district-closed',sourceSeal:c.pin.sourceSeal,district:row.district,formal:false,digest:result.overlayDigest}
  }catch(e){return off(e.message?.slice(0,64)||'blocked')}
 }
 async function ranged(indexNumber){
  check(index(indexNumber)&&indexNumber>=0&&indexNumber<296,'scope');
  const c=await context(),row=c.catalogue.rows[indexNumber],entry=c.entries[indexNumber];
  const sourceBytes=await raw(inputs,'national-life-inputs/'+root+'/districts/'+row.district+'.json',4*1024*1024,row.digest,false);
  const plan=await openMobilityDistrictRanges(c.pin,{district:row.district,sourceBytes},auth);check(plan,'range-plan');
  const part='district/'+row.district,rangePrefix=part+'/ranges/';
  return {c,row,entry,plan,part,rangePrefix,checkpoint:()=>raw(archive,c.sourcePrefix+row.district,checkpointLimit(row),entry.hash)}
 }
 async function rangePlan(indexNumber,operator){
  if(operator!==mobilityCacheAuthority)return off('scope');
  try{const x=await ranged(indexNumber);check(await sameSeal(x.c),'changed-source-seal');return {ok:true,code:'range-plan',formal:false,district:x.row.district,sourceSeal:x.c.pin.sourceSeal,rangeCount:x.plan.ranges.length,planDigest:x.plan.planDigest}}catch(e){return off(e.message?.slice(0,64)||'blocked')}
 }
 const indexIn=(x,i)=>index(i)&&i>=0&&i<x.plan.ranges.length;
 async function loadScan(x,i){
  const e=await readCache(x.c,x.rangePrefix+'scan/'+i),v=await restoreMobilityRangeScan(x.plan,e.body,e.verify,auth);check(v,'range-scan-invalid');return v
 }
 // Binary verified slices are larger than aggregate JSON objects.
 // Authenticate digest plus exact physical cache key; original model
 // inputs/archive are never written and slices are not publicly readable.
 const sliceMessage=(id,digest)=>encode(['mobility-cache-binary-slice-v1',id,digest]);
 async function readSlice(x,i,optional=false){
  const id=x.c.cachePrefix+x.rangePrefix+'slice/'+i;
  check(active(),'disabled');const file=await cache.get(id);check(active(),'disabled');if(!file&&optional)return null;
  check(index(file?.size)&&file.size>0&&file.size<=5*1024*1024,'range-slice-required');
  const data=new Uint8Array(await file.arrayBuffer()),digest=await fingerprint(data),mac=file.customMetadata?.mac;
  check(active()&&data.byteLength===file.size&&digest===file.customMetadata?.digest&&sha(mac)&&await crypto.subtle.verify('HMAC',key,unhex(mac),sliceMessage(id,digest)),'range-slice-signature');
  return {data,verify:async v=>v===data&&await fingerprint(v)===digest&&await crypto.subtle.verify('HMAC',key,unhex(mac),sliceMessage(id,digest))}
 }
 async function publishSlice(x,r){
  check(active()&&await sameSeal(x.c),'changed-source-seal');const id=x.c.cachePrefix+x.rangePrefix+'slice/'+r.index,digest=await fingerprint(r.bytes);
  check(digest===r.digest&&r.bytes.length<=5*1024*1024,'range-slice-digest');const mac=hex(await crypto.subtle.sign('HMAC',key,sliceMessage(id,digest)));
  try{await cache.put(id,r.bytes,{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{digest,mac}})}catch{}
  const persisted=await readSlice(x,r.index);check(await fingerprint(persisted.data)===digest&&await sameSeal(x.c),'range-slice-readback')
 }
 async function sliceToken(x,i){
  const e=await readSlice(x,i),v=await restoreMobilityRangeSlice(x.plan,i,e.data,e.verify,auth);check(v,'range-slice-invalid');return v
 }
 async function rangeExtract(indexNumber,first,operator){
  if(operator!==mobilityCacheAuthority)return off('scope');
  try{
   const x=await ranged(indexNumber);check(indexIn(x,first)&&first%8===0,'range-batch-index');const count=Math.min(8,x.plan.ranges.length-first);
   let existing=true;
   for(let i=first;i<first+count;i++){const e=await readSlice(x,i,true);if(!e){existing=false;continue}check(await restoreMobilityRangeSlice(x.plan,i,e.data,e.verify,auth),'range-slice-cache-invalid')}
   if(existing){check(await sameSeal(x.c),'changed-source-seal');return {ok:true,code:'range-extract-replayed',formal:false,first,count}}
   const rows=await extractMobilityRangeBatch(x.plan,first,count,await x.checkpoint(),auth);check(rows?.length===count,'range-extract');
   for(const r of rows)await publishSlice(x,r);
   return {ok:true,code:'range-extract-closed',formal:false,first,count}
  }catch(e){return off(e.message?.slice(0,64)||'blocked')}
 }
 async function rangeScan(indexNumber,rangeIndex,operator){
  if(operator!==mobilityCacheAuthority)return off('scope');
  try{
   const x=await ranged(indexNumber);check(indexIn(x,rangeIndex),'range-index');const part=x.rangePrefix+'scan/'+rangeIndex,e=await readCache(x.c,part,true);
   if(e){const v=await restoreMobilityRangeScan(x.plan,e.body,e.verify,auth);check(v&&await sameSeal(x.c),'range-scan-cache-invalid');return {ok:true,code:'range-scan-replayed',formal:false,index:rangeIndex,digest:v.scanDigest}}
   const v=await scanMobilityRange(x.plan,rangeIndex,await sliceToken(x,rangeIndex),auth);check(v,'range-scan');
   await publish(x.c,part,v);return {ok:true,code:'range-scan-closed',formal:false,index:rangeIndex,digest:v.scanDigest}
  }catch(e){return off(e.message?.slice(0,64)||'blocked')}
 }
 async function rangeQuota(indexNumber,operator){
  if(operator!==mobilityCacheAuthority)return off('scope');
  try{
   const x=await ranged(indexNumber),part=x.rangePrefix+'quota',existing=await readCache(x.c,part,true),scans=[];
   if(existing){const first=await loadScan(x,0),v=await restoreMobilityRangeQuota(x.plan,existing.body,first,existing.verify,auth);check(v&&await sameSeal(x.c),'range-quota-cache-invalid');return {ok:true,code:'range-quota-replayed',formal:false,digest:v.quotaDigest}}
   for(let i=0;i<x.plan.ranges.length;i++)scans.push(await loadScan(x,i));
   const v=await closeMobilityRangeQuota(x.plan,scans,auth);check(v,'range-quota');
   await publish(x.c,part,v);return {ok:true,code:'range-quota-closed',formal:false,digest:v.quotaDigest}
  }catch(e){return off(e.message?.slice(0,64)||'blocked')}
 }
 async function loadQuota(x,i){
  const scan=await loadScan(x,i),e=await readCache(x.c,x.rangePrefix+'quota'),q=await restoreMobilityRangeQuota(x.plan,e.body,scan,e.verify,auth);check(q,'range-quota-invalid');return q
 }
 async function rangeProject(indexNumber,rangeIndex,operator){
  if(operator!==mobilityCacheAuthority)return off('scope');
  try{
   const x=await ranged(indexNumber);check(indexIn(x,rangeIndex),'range-index');const q=await loadQuota(x,rangeIndex),part=x.rangePrefix+'project/'+rangeIndex,e=await readCache(x.c,part,true);
   if(e){const v=await restoreMobilityRangeResult(x.plan,q,e.body,e.verify,auth);check(v&&await sameSeal(x.c),'range-result-cache-invalid');return {ok:true,code:'range-project-replayed',formal:false,index:rangeIndex,digest:v.rangeDigest}}
   const v=await projectMobilityRange(x.plan,q,rangeIndex,await sliceToken(x,rangeIndex),auth);check(v,'range-project');await publish(x.c,part,v);
   return {ok:true,code:'range-project-closed',formal:false,index:rangeIndex,digest:v.rangeDigest}
  }catch(e){return off(e.message?.slice(0,64)||'blocked')}
 }
 async function rangeCloseDistrict(indexNumber,operator){
  if(operator!==mobilityCacheAuthority)return off('scope');
  try{
   const x=await ranged(indexNumber),existing=await readCache(x.c,x.part,true);
   if(existing){const v=await restoreSealedMobilityDistrict(x.c.pin,existing.body,existing.verify,auth);check(v&&await sameSeal(x.c),'district-cache-invalid');return {ok:true,code:'district-replayed',formal:false,digest:v.overlayDigest}}
   const q=await loadQuota(x,0),rows=[];
   for(let i=0;i<x.plan.ranges.length;i++){
    const e=await readCache(x.c,x.rangePrefix+'project/'+i),v=await restoreMobilityRangeResult(x.plan,q,e.body,e.verify,auth);check(v,'range-result-invalid');rows.push(v)
   }
   const result=await closeMobilityDistrictRanges(x.plan,q,rows,auth);check(result,'range-district-close');
   await publish(x.c,x.part,result);return {ok:true,code:'bounded-district-closed',formal:false,digest:result.overlayDigest}
  }catch(e){return off(e.message?.slice(0,64)||'blocked')}
 }
 async function group(indexNumber,operator){
  if(operator!==mobilityCacheAuthority||!index(indexNumber)||indexNumber<0||indexNumber>=37)return off('scope');
  try{
   const c=await context(),part='group/'+indexNumber,existing=await readCache(c,part,true);
   if(existing){check(await restoreMobilityGroup(c.pin,existing.body,existing.verify,auth)&&await sameSeal(c),'cache-invalid');return {ok:true,code:'group-replayed',formal:false,group:indexNumber,digest:existing.body.groupDigest}}
   const rows=[];
   for(const r of c.catalogue.rows.slice(indexNumber*8,indexNumber*8+8)){
    const e=await readCache(c,'district/'+r.district);const row=await restoreSealedMobilityDistrict(c.pin,e.body,e.verify,auth);check(row,'district-cache-invalid');rows.push(row)
   }
   const result=await sealMobilityGroup(c.pin,indexNumber,rows,auth);check(result,'group-computation');
   await publish(c,part,result);return {ok:true,code:'group-closed',formal:false,group:indexNumber,digest:result.groupDigest}
  }catch(e){return off(e.message?.slice(0,64)||'blocked')}
 }
 async function close(operator){
  if(operator!==mobilityCacheAuthority)return off('scope');
  try{
   const c=await context(),existing=await readCache(c,'complete',true);
   if(existing){check(await sameSeal(c),'changed-source-seal');return {ok:true,code:'complete-replayed',formal:false,digest:existing.body.overlayDigest}}
   const groups=[];for(let i=0;i<37;i++){
    const e=await readCache(c,'group/'+i),row=await restoreMobilityGroup(c.pin,e.body,e.verify,auth);check(row,'group-cache-invalid');groups.push(row)
   }
   const result=await closeSealedMobilityGroups(c.pin,groups,auth);check(result,'close-computation');
   await publish(c,'complete',result);return {ok:true,code:'complete-closed',formal:false,digest:result.overlayDigest}
  }catch(e){return off(e.message?.slice(0,64)||'blocked')}
 }
 async function read(operator){
  if(operator!==mobilityCacheAuthority)return null;
  try{
   const c=await context(),e=await readCache(c,'complete',true);
   if(!e||!await sameSeal(c)||e.body.sourceRoot!==root||e.body.sourceSeal!==c.pin.sourceSeal||e.body.sourceDay!==c.pin.sourceDay||
    e.body.policy!==c.pin.policy||e.body.people!==25000000||e.body.households!==13227834||e.body.formalDebit!==0||
    e.body.modelOnly!==true||e.body.formalIdentityLink!==false||e.body.source!=='sealed-household-mobility-national-overlay-v1')return null;
   const {districts,...body}=e.body;return body
  }catch{return null}
 }
 return Object.freeze({project,rangePlan,rangeExtract,rangeScan,rangeQuota,rangeProject,rangeCloseDistrict,group,close,read})
}
