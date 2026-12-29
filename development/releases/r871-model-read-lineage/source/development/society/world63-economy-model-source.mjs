// Read canonical #1316 closure objects via the already approved archive.
// Does not advance days, create a bucket, write a checkpoint or expose slot IDs.
import {lifeCalendar,lifeNamespace,selectLifeReport} from './world63-national-life-report.mjs';
import {lifeDigest,publicLifeHash,lifeMetrics,publicCounts,validLifeClosure,validLifeProgress} from './world63-national-life-closure.mjs';
import {publishedMonth} from './world63-national-life-income.mjs';
import {sumDistinctModelDays} from './world63-economy-two-layer.mjs';
const nat=v=>Number.isSafeInteger(v)&&v>=0;
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const dayMs=86400000;
const pick=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x[k]]));
const nationalFields=['openingCash','cash','openingBusiness','businessCash','productionTax','residentReturn','inventory','sent','received','freightPaid','freightEarned'];
export const modelEconomicArchiveAuthority=Symbol('existing authorized model archive reader');
async function object(archive,key,limit,expected,active){
 if(!active())return null;
 const f=await archive.get(key);
 if(!active()||!nat(f?.size)||f.size<1||f.size>limit||!hash(f.customMetadata?.digest)||
 expected&&f.customMetadata.digest!==expected)return null;
 const bytes=await f.arrayBuffer();
 if(!active()||bytes.byteLength!==f.size||await lifeDigest(bytes)!==f.customMetadata.digest||!active())return null;
 return {data:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),hash:f.customMetadata.digest};
}
async function frame(archive,scope,day,expected,active,knownPrior=null){
 const prefix=lifeNamespace(scope,scope.root),cal=lifeCalendar(scope.epochAt,scope.processedWorldMs);
 if(!prefix||!cal||!nat(day)||day<1||day>cal.days)return null;
 const report=await object(archive,prefix+'reports/'+day,512*1024,expected?.reportHash,active);
 if(!report||report.data.worldVersion>scope.worldVersion||
 expected?.closedHash&&report.data.closedHash!==expected.closedHash)return null;
 const selected=selectLifeReport(report.data,{...scope,processedWorldMs:cal.start+day*dayMs});
 if(!selected)return null;
 const key=prefix+'national-life/'+scope.root+'/'+day+'/complete';
 const closed=await object(archive,key,4*1024*1024,report.data.closedHash,active);
 if(!closed||!validLifeClosure(closed.data,{root:scope.root,day})||!lifeMetrics.every(k=>closed.data.totals[k]===report.data.totals[k])||
 await publicLifeHash(report.data.totals,report.data.rows)!==closed.data.publicHash||!active())return null;
 let previousSeal=null;
 if(day>1){
  // Previous closure is needed only to prove a period chain. It is not a
  // personal checkpoint; normal latest-day read can use the verified host
  // pointer, reducing the usual path to report+closure.
  if(knownPrior){
   const plan=await lifeDigest(new TextEncoder().encode(JSON.stringify([scope.root,day,knownPrior.hash,knownPrior.data.nextTransfers])));
   if(closed.data.plan!==plan)return null;
   previousSeal=knownPrior.hash;
  }
 }else if(knownPrior===null){
  const plan=await lifeDigest(new TextEncoder().encode(JSON.stringify([scope.root,1,null,[]])));
  if(closed.data.plan!==plan)return null;
 }
 return {frame:{schema:'xl5-model-economic-frame-v1',modelOnly:true,formal:false,actualAssignment:false,
  root:scope.root,epochId:scope.epochId,epochAt:scope.epochAt,worldVersion:report.data.worldVersion,day,
  through:report.data.through,seal:closed.hash,previousSeal,publicHash:closed.data.publicHash,
  rows:report.data.rows.map(r=>({district:r.district,...publicCounts(r)})),totals:publicCounts(report.data.totals),
  nationalClose:pick(closed.data.totals,nationalFields),lastMonth:publishedMonth(closed.data.lastMonth,day,report.data.totals)},
  closure:closed};
}
export async function readModelEconomicFrame(archive,scope,progress,active,authority){
 if(authority!==modelEconomicArchiveAuthority||!archive?.get||typeof active!=='function'||!active()||
 !validLifeProgress(progress,scope)||progress.worldVersion>scope.worldVersion||
 progress.processedWorldMs>scope.processedWorldMs||progress.day<2)return null;
 const current=lifeCalendar(scope.epochAt,progress.processedWorldMs);
 if(!current||progress.day-1+Number(progress.offset>0)>current.days)return null;
 try{
  const x=await frame(archive,scope,progress.day-1,progress,active);
  return x&&x.frame.worldVersion<=progress.worldVersion&&active()?x.frame:null;
 }catch{return null}
}
// Explicit heavy owner-only month read, never called in the default card.
// Up to 61 bounded aggregate/closure reads. Verify canonical plan chain and
// terminal progress seal before exposing regional monthly flow sums.
export async function readModelMonthAtSeal(archive,scope,progress,active,territories,authority){
 if(authority!==modelEconomicArchiveAuthority||!archive?.get||typeof active!=='function'||!active()||
 !validLifeProgress(progress,scope)||progress.worldVersion>scope.worldVersion||
 progress.processedWorldMs>scope.processedWorldMs||progress.day<31||(progress.day-1)%30!==0)return null;
 const last=progress.day-1,start=last-29,prefix=lifeNamespace(scope,scope.root);
 if(!prefix)return null;
 try{
  let previous=null;
  if(start>1){
   previous=await object(archive,prefix+'national-life/'+scope.root+'/'+(start-1)+'/complete',4*1024*1024,null,active);
   if(!previous||!validLifeClosure(previous.data,{root:scope.root,day:start-1}))return null;
  }
  const frames=[];
  for(let day=start;day<=last;day++){
   const result=await frame(archive,scope,day,day===last?progress:null,active,previous);
   if(!result||!active()||frames.length&&result.frame.worldVersion<frames.at(-1).worldVersion)return null;
   frames.push(result.frame);previous=result.closure;
  }
  if(frames.at(-1)?.seal!==progress.closedHash)return null;
  return sumDistinctModelDays(frames,territories);
 }catch{return null}
}
