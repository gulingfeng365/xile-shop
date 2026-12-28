// Model statistics and optional anonymous schedules. Each day's seal is
// separate from the employment ledger and the anonymous live scene feed.
import {publishedMonth} from './world63-national-life-income.mjs';
import {lifeDigest,publicCounts,publicLifeHash,lifeMetrics,validLifeCounts,validNationalCounts,validLifeClosure,validLifeProgress} from './world63-national-life-closure.mjs';
export {publicCounts,lifeMetrics};
import {lastCollection} from './offline-district-cycle/national-evening.mjs';
import {visibleJourney,followsJourney} from './world63-national-life-traveller.mjs';
import {lifeFamilyMode,publicModelHousehold} from './world63-national-life-family.mjs';
import {readLifeStreet} from './world63-national-life-street.mjs';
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
export function selectLifeReport(report,scope,district=null){
 const {epochId,epochAt,worldVersion,processedWorldMs,root}=scope;
 const clock=lifeCalendar(epochAt,processedWorldMs);
 if(!clock||!lifeNamespace(scope,root)||!nat(worldVersion)||report?.root!==root||
  report.epochId!==epochId||report.epochAt!==epochAt||!nat(report.worldVersion)||!report.worldVersion||
  report.worldVersion>worldVersion||report.modelOnly!==true||!sha(report.closedHash)||
  report.day!==clock.days||!clock.days||report.through!==clock.start+clock.days*dayMs||
  !Array.isArray(report.rows)||report.rows.length!==296||!validNationalCounts(report.totals))return null;
 const original=populationIndexInfo().districts,totals=Object.fromEntries(lifeMetrics.map(k=>[k,0]));
 let chosen=district===null?report.totals:null;
 for(const [i,r] of report.rows.entries()){
  const d=original[i];
  if(!validLifeCounts(r)||r.district!==d?.district||r.population!==d.population||r.employed!==d.baselineEmployed)return null;
  for(const key of lifeMetrics)totals[key]+=r[key];
  if(district===d.district)chosen=r;
 }
 if(!chosen||!lifeMetrics.every(k=>totals[k]===report.totals[k]))return null;
 return {source:'national-settled-model-v1',modelOnly:true,actualAssignment:false,district,
  day:report.day,through:report.through,seal:report.closedHash,...publicCounts(chosen)};
}
// Never turn an orphan report into a public result. All three archive
// objects must agree. No individual checkpoint data is needed by auth.
async function readLifeObject(archive,key,limit,expected,active){
 if(!active())return null;
 const file=await archive.get(key);
 if(!active()||!nat(file?.size)||!file.size||file.size>limit||!sha(file.customMetadata?.digest)||
  expected&&file.customMetadata.digest!==expected)return null;
 const bytes=await file.arrayBuffer();
 if(!active()||bytes.byteLength!==file.size)return null;
 const hash=await lifeDigest(bytes);
 if(!active()||hash!==file.customMetadata.digest||expected&&hash!==expected)return null;
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}

export async function readSealedLifeReport(archive,scope,p,active,district=null){
 if(!validLifeProgress(p,scope))return null;
 const day=p.day-1,prefix=lifeNamespace(scope,scope.root),through=lifeCalendar(scope.epochAt,scope.processedWorldMs);
 const head=lifeCalendar(scope.epochAt,p.processedWorldMs);
 if(!prefix||!through||!head||day<1||p.worldVersion>scope.worldVersion||
  p.processedWorldMs>scope.processedWorldMs||day+Number(p.offset>0)>head.days)return null;
 const report=await readLifeObject(archive,prefix+'reports/'+day,512*1024,p.reportHash,active);
 if(!report||report.closedHash!==p.closedHash||report.worldVersion>p.worldVersion)return null;
 const selected=selectLifeReport(report,{...scope,processedWorldMs:through.start+day*dayMs},district);
 if(!selected)return null;
 const closed=await readLifeObject(archive,prefix+'national-life/'+scope.root+'/'+day+'/complete',4*1024*1024,p.closedHash,active);
 if(!validLifeClosure(closed,{root:scope.root,day})||!lifeMetrics.every(k=>closed.totals[k]===report.totals[k])||
  await publicLifeHash(report.totals,report.rows)!==closed.publicHash||!active())return null;
 if(district!==null){
  const entry=closed.entries.find(e=>e.district===district);
  const key=prefix+'national-life/'+scope.root+'/'+day+'/street/'+district;
  const data=await readLifeObject(archive,key,4*1024*1024,entry.streetHash,active);
  const places=readLifeStreet(data,selected,entry);
  if(!places||!active())return null;
  return {...selected,places};
 }
 const lastMonth=publishedMonth(closed.lastMonth,day,report.totals);
 return lastMonth?{...selected,lastMonth}:selected;
}

export async function attachLifeReport(env,result,query){
 try{
  const approved=()=>env?.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&
   env.WORLD63_DUAL_PHASE==='cutover-v1'&&env.WORLD63_NATIONAL_LIFE_VIEW===lifeReportMode;
  if(result?.readOnly!==true||result.resident||!!result.index===!!result.district||
   result.district&&typeof result.district.district!=='string'||!approved())return result;
  const root=env.WORLD63_NATIONAL_LIFE_SOURCE,archive=env.WORLD63_NATIONAL_LIFE_ARCHIVE;
  const active=()=>approved()&&archive===env.WORLD63_NATIONAL_LIFE_ARCHIVE&&root===env.WORLD63_NATIONAL_LIFE_SOURCE;
  const {epochId,epochAt,worldVersion,asOfWorldMs:processedWorldMs}=result;
  const scope={epochId,epochAt,worldVersion,processedWorldMs,root},prefix=lifeNamespace(scope,root);
  const day=lifeCalendar(epochAt,processedWorldMs)?.days;
  if(!day||!prefix||!archive?.get)return result;
  const p=await readLifeObject(archive,prefix+'progress',2048,null,active);
  if(p?.day!==day+1||p.offset!==0)return result;
  const modelDay=await readSealedLifeReport(archive,scope,p,active,result.district?.district??null);
  if(!modelDay||!active())return result;
  const reader=env.WORLD63_NATIONAL_LIFE_READER;
  const permitted=()=>active()&&env.WORLD63_NATIONAL_LIFE_HOUSEHOLDS===lifeFamilyMode&&
   reader===env.WORLD63_NATIONAL_LIFE_READER&&typeof reader?.readHousehold==='function';
  if(!query)return {...result,modelDay:permitted()?{...modelDay,householdLookup:true}:modelDay};
  if(!result.district||!permitted()||query.day!==day)return result;
  const {place,group,minute,after}=query,row=modelDay.places.find(r=>r.id===place);
  const moving=query.local===undefined;
  if(!row||(moving?!visibleJourney(row,query):!nat(query.local)||query.local<1||query.local>row.population||
   [group,minute,after].some(k=>k!==undefined)))return result;
  const {district}=modelDay,closedHash=p.closedHash;
  const selector=moving?{group,minute,after}:{local:query.local};
  const answer=await reader.readHousehold({epochId,epochAt,root,closedHash,day,district,place,...selector});
  if(!permitted()||answer?.root!==root||answer.closedHash!==closedHash||
   answer.epochAt!==epochAt||answer.epochId!==epochId)return result;
  const local=moving?answer.family?.local:query.local;
  const household=publicModelHousehold(answer.family,{day,district,place,local,population:row.population,lastPickup:lastCollection(row)});
  if(!household||household.receipt.packSales===undefined||(moving?answer.journey?.group!==group||answer.journey.minute!==minute||
   answer.journey.after!==after||!followsJourney(household,query):answer.journey!==undefined))return result;
  const destinations=new Set(modelDay.places.map(r=>r.id));
  if(household.members.some(m=>m.work&&!destinations.has(m.work.destination)))return result;
  // A late reply must not appear under a newly opened or revoked day.
  const now=await readLifeObject(archive,prefix+'progress',2048,null,permitted);
  if(!permitted()||!validLifeProgress(now,scope)||now.day!==p.day||now.offset!==0||
   now.closedHash!==closedHash||now.reportHash!==p.reportHash)return result;
  const {places,...summary}=modelDay;
  return {...result,modelDay:{...summary,household,...(moving?{journey:selector}:{})}};
 }catch{return result}
}
