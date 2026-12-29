// Private source-pinned one-job adapter. No queue producer, public route,
// scheduler, formal database, key provisioning or new resource is created.
// A separately authorized owner provides one bounded job per invocation.
import {createNationalMobilityMaterializer,mobilityCacheAuthority} from './world63-national-life-mobility-cache.mjs';
export const mobilitySealedJobAuthority=Symbol('private model-only source-pinned job');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),nat=x=>Number.isSafeInteger(x)&&x>=0;
const headKeys=['kind','root','epochId','epochAt','sourceDay','sourceSeal','reportHash','phase'];
const shapes=Object.freeze({district:['district'],rangePlan:['district'],rangeExtract:['district','range'],rangeScan:['district','range'],rangeQuota:['district'],
 rangeProject:['district','range'],rangeCloseDistrict:['district'],group:['group'],close:[]});
const off=code=>({ok:false,code,formal:false,modelOnly:true});
export function mobilityJobId(job){
 if(!job||job.kind!=='national-life-mobility-sealed-job-v1'||!sha(job.root)||!sha(job.sourceSeal)||!sha(job.reportHash)||!nat(job.epochAt)||
  !nat(job.sourceDay)||job.sourceDay<1||!/^national-initial-world\.formal\.v[12]$/.test(job.epochId)||!Object.hasOwn(shapes,job.phase))return null;
 const extra=shapes[job.phase],keys=[...headKeys,...extra];
 if(Object.keys(job).length!==keys.length||!keys.every(k=>Object.hasOwn(job,k))||
  extra.some(k=>!nat(job[k]))||('district' in job&&job.district>=296)||('group' in job&&job.group>=37)||
  ('range' in job&&(job.range>=197||job.phase==='rangeExtract'&&job.range%8!==0)))return null;
 return [job.root,job.epochId,String(job.epochAt),job.sourceSeal,job.reportHash,String(job.sourceDay),job.phase,...extra.map(k=>String(job[k]))].join('/');
}
// Driver receives only owner-approved source scope, never browser payload.
// The actual materializer validates original catalogue+report+closure and
// exact job seal before any write. A stale message cannot choose a later day.
export function createMobilitySealedJobDriver(options,authority){
 if(authority!==mobilitySealedJobAuthority||options?.enabled!==true||!sha(options.root)||
  !/^national-initial-world\.formal\.v[12]$/.test(options.epochId)||!nat(options.epochAt)||typeof options.readScope!=='function'||
  !options.inputs?.get||!options.archive?.get||!options.cache?.get||!options.cache?.put||options.cache===options.archive||options.cache===options.inputs||
  !sha(options.approvedSeal)||!sha(options.approvedReportHash)||!nat(options.approvedDay)||options.approvedDay<1)return null;
 const {root,epochId,epochAt,approvedSeal,approvedReportHash,approvedDay,readScope,inputs,archive,cache,key}=options;
 const active=()=>options.enabled===true&&options.root===root&&options.epochId===epochId&&options.epochAt===epochAt&&
  options.approvedSeal===approvedSeal&&options.approvedReportHash===approvedReportHash&&options.approvedDay===approvedDay&&
  options.readScope===readScope&&options.inputs===inputs&&options.archive===archive&&options.cache===cache&&options.key===key;
 return Object.freeze({async run(job,operator){
  if(operator!==mobilitySealedJobAuthority||!active())return off('disabled');
  const id=mobilityJobId(job);
  if(!id||job.root!==root||job.epochId!==epochId||job.epochAt!==epochAt||job.sourceSeal!==approvedSeal||
    job.reportHash!==approvedReportHash||job.sourceDay!==approvedDay)return off('job-scope');
  try{
   const view={get enabled(){return active()},inputs,archive,cache,key,root,readScope,expectedSeal:approvedSeal,expectedReportHash:approvedReportHash,expectedDay:approvedDay};
   const owner=await createNationalMobilityMaterializer(view,mobilityCacheAuthority);if(!owner)return off('owner-unavailable');
   const args=shapes[job.phase].map(k=>job[k]),v=await owner[job.phase==='district'?'project':job.phase](...args,mobilityCacheAuthority);
   if(!active()||!v||typeof v.code!=='string')return off('disabled-or-unavailable');
   // Only durable owner readback codes can justify downstream dependency
   // advancement. A bounded-range-required result schedules rangePlan, not
   // a completed district. Do not acknowledge failures as finished.
   const result={ok:v.ok===true,code:v.code,jobId:id,formal:false,modelOnly:true,sourceSeal:approvedSeal,sourceDay:approvedDay,
    ...(sha(v.digest)?{digest:v.digest}:{}),...(nat(v.rangeCount)?{rangeCount:v.rangeCount}:{}),...(nat(v.count)?{count:v.count}:{}),
    ...(nat(v.first)?{first:v.first}:{}),...(nat(v.index)?{index:v.index}:{}),...(nat(v.group)?{group:v.group}:{}),
    ...(typeof v.district==='string'?{district:v.district}:{})};
   return result
  }catch{return off('job-unavailable')}
 }})
}
