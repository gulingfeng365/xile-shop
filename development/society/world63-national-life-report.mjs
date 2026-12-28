// Public statistics only. The immutable, epoch-specific daily result is
// separate from the employment ledger and the anonymous live scene feed.
import {populationIndexInfo} from './world63-pop-generated-index.mjs';

export const lifeReportMode='owner-approved-model-aggregate-v1';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const dayMs=86400000,offset=28800000;
export function lifeCalendar(epochAt,ms){
 if(!nat(epochAt)||!nat(ms)||ms<epochAt||!nat(ms+offset+dayMs))return null;
 // Discard the partial opening day. Never charge a full shift for it.
 const start=Math.ceil((epochAt+offset)/dayMs)*dayMs-offset;
 return {start,days:Math.max(0,Math.floor((ms-start)/dayMs))};
}
export function lifeNamespace({epochId,epochAt},root){
 if(!/^national-initial-world\.formal\.v[12]$/.test(epochId)||!nat(epochAt)||!sha(root))return null;
 return 'national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/';
}
export const lifeMetrics=Object.freeze(['population','households','employed','employedNow','temporary','worked',
 'resting','underfunded','unreachable','jobseekers','students','inactive','minor','retired',
 'commuteLegs','busRiders','shoppers','earned','spent','hungry']);
export const publicCounts=row=>Object.fromEntries(lifeMetrics.map(k=>[k,row[k]]));
const valid=r=>r&&lifeMetrics.every(k=>nat(r[k]))&&r.employedNow+r.temporary===r.worked+r.resting+r.underfunded+r.unreachable&&
 r.employedNow+r.temporary+r.jobseekers+r.students+r.inactive+r.minor+r.retired===r.population&&
 r.commuteLegs===r.worked*2&&r.busRiders<=r.worked&&r.shoppers<=r.households&&r.households<=r.population&&
 r.hungry<=r.population&&r.employed<=r.population;

export function selectLifeReport(report,scope,district=null){
 const {epochId,epochAt,worldVersion,processedWorldMs,root}=scope;
 const clock=lifeCalendar(epochAt,processedWorldMs);
 if(!clock||!lifeNamespace(scope,root)||!nat(worldVersion)||report?.root!==root||
  report.epochId!==epochId||report.epochAt!==epochAt||!nat(report.worldVersion)||!report.worldVersion||
  report.worldVersion>worldVersion||report.modelOnly!==true||!sha(report.closedHash)||
  report.day!==clock.days||!clock.days||report.through!==clock.start+clock.days*dayMs||
  !Array.isArray(report.rows)||report.rows.length!==296||!valid(report.totals))return null;
 const original=populationIndexInfo().districts,totals=Object.fromEntries(lifeMetrics.map(k=>[k,0]));
 let chosen=district===null?report.totals:null;
 for(const [i,r] of report.rows.entries()){
  const d=original[i];
  if(!valid(r)||r.district!==d?.district||r.population!==d.population||r.employed!==d.baselineEmployed)return null;
  for(const key of lifeMetrics)totals[key]+=r[key];
  if(district===d.district)chosen=r;
 }
 if(!chosen||!lifeMetrics.every(k=>totals[k]===report.totals[k]))return null;
 return {source:'national-settled-model-v1',modelOnly:true,actualAssignment:false,district,
  day:report.day,through:report.through,...publicCounts(chosen)};
}
export async function attachLifeReport(env,result){
 try{
  if(!result?.readOnly||result.resident||(!result.index&&!result.district)||
   env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_DUAL_PHASE!=='cutover-v1'||
   env.WORLD63_NATIONAL_LIFE_VIEW!==lifeReportMode)return result;
  const root=env.WORLD63_NATIONAL_LIFE_SOURCE,archive=env.WORLD63_NATIONAL_LIFE_ARCHIVE;
  const {epochId,epochAt,worldVersion,asOfWorldMs:processedWorldMs}=result;
  const scope={epochId,epochAt,worldVersion,processedWorldMs,root},prefix=lifeNamespace(scope,root);
  const day=lifeCalendar(epochAt,processedWorldMs)?.days;
  if(!day||!prefix||!archive?.get)return result;
  const file=await archive.get(prefix+'reports/'+day);
  if(!file||file.size<1||file.size>512*1024||!sha(file.customMetadata?.digest))return result;
  const bytes=await file.arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  if(hash!==file.customMetadata.digest||file.size!==bytes.byteLength||archive!==env.WORLD63_NATIONAL_LIFE_ARCHIVE||
   root!==env.WORLD63_NATIONAL_LIFE_SOURCE||env.WORLD63_NATIONAL_LIFE_VIEW!==lifeReportMode)return result;
  const modelDay=selectLifeReport(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),scope,result.district?.district??null);
  return modelDay?{...result,modelDay}:result;
 }catch{return result}
}
