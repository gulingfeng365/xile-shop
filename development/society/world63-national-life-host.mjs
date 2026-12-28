// Internal server host, no autonomous access to a live database. Progress
// is bounded by a trusted, committed game clock. Every call advances at
// most one district, seals its group, or closes a completed national day.
import {createNationalLife,nationalLifeAuthority} from './world63-national-life.mjs';
import {fingerprint,textBytes,parseBytes} from './world63-national-life-checkpoint.mjs';
import {validLifeProgress} from './world63-national-life-closure.mjs';
import {lifeCalendar,lifeNamespace,publicCounts,selectLifeReport,readSealedLifeReport} from './world63-national-life-report.mjs';
import {check} from './offline-district-cycle/national-roster.mjs';
export {createNationalLife,nationalLifeAuthority};

export const nationalLifeHostAuthority=Symbol('server-only managed national life');
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const off=code=>({ok:false,code,formal:false});
const unit=86400000;
export async function createNationalLifeHost(options,authority){
 if(authority!==nationalLifeHostAuthority||!options?.archive?.get||!options.archive?.put||
  typeof options.readProcessedClock!=='function'||options.enabled!==true)return null;
 const {archive,readProcessedClock,root,epochId,epochAt}=options;
 const prefix=lifeNamespace({epochId,epochAt},root);
 if(!prefix)return null;
 const active=()=>options.enabled===true&&options.root===root&&options.archive===archive&&
  options.readProcessedClock===readProcessedClock&&options.epochAt===epochAt&&options.epochId===epochId;
 const isolated={
  get:k=>{check(active(),'inactive-simulation');return archive.get(prefix+k)},
  put:(k,v,opts)=>{check(active(),'inactive-simulation');return archive.put(prefix+k,v,opts)}
 };
 const life=await createNationalLife({root,archive:isolated,loadSource:options.loadSource,catalogue:options.catalogue,
  get enabled(){return active()},allowProgress:true},nationalLifeAuthority);
 if(!life)return null;
 async function clock(){
  if(!active())return null;
  const h=await readProcessedClock();
  const cal=lifeCalendar(epochAt,h?.processedWorldMs);
  if(!active()||!cal||h?.ok!==true||h.source!=='formal-committed-processed-clock-v1'||h.epochId!==epochId||
   h.epochAt!==epochAt||!valid(h.worldVersion)||!h.worldVersion||!valid(h.clockRevision)||h.paused!==false||
   h.readyForActualActivities!==true||!valid(h.authoritativeWorldMs)||h.authoritativeWorldMs<h.processedWorldMs||
   h.authoritativeWorldMs-h.processedWorldMs>300000)return null;
  return {...cal,worldVersion:h.worldVersion,clockRevision:h.clockRevision,processedWorldMs:h.processedWorldMs};
 }
 const pointer=prefix+'progress';
 async function readPosition(){
  check(active(),'inactive-simulation');
  const file=await archive.get(pointer);
  check(active(),'inactive-simulation');
  if(!file)return {day:1,offset:0,etag:null,closedHash:null,reportHash:null};
  check(file.size>0&&file.size<=2048&&file.etag,'progress-invalid');
  const bytes=new Uint8Array(await file.arrayBuffer());
  check(bytes.length===file.size&&await fingerprint(bytes)===file.customMetadata?.digest&&active(),'progress-checksum');
  const p=parseBytes(bytes);
  check(validLifeProgress(p,{root,epochId,epochAt})&&
   lifeCalendar(epochAt,p.processedWorldMs)?.days>=p.day-1+Number(p.offset>0),'progress-scope');
  return {...p,etag:file.etag};
 }
 async function publishReport(day,closed,head){
  const key=prefix+'reports/'+day;
  const report={epochId,epochAt,root,worldVersion:head.worldVersion,day,through:head.start+day*unit,
   modelOnly:true,closedHash:closed.hash,totals:publicCounts(closed.totals),rows:closed.districts};
  const scope={epochId,epochAt,root,worldVersion:head.worldVersion,processedWorldMs:report.through};
  check(selectLifeReport(report,scope),'report-invalid');
  const bytes=textBytes(report),hash=await fingerprint(bytes);
  check(active(),'inactive-simulation');
  let saved;
  try{saved=await archive.put(key,bytes,{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{digest:hash}})}catch{}
  check(active(),'inactive-simulation');
  if(saved)return hash;
  // The preceding host may have completed the same day at an earlier
  // world revision and lost its response. Never replace a closed report.
  const old=await archive.get(key);
  check(active()&&old&&old.size>0&&old.size<=512*1024,'missing-report');
  const raw=new Uint8Array(await old.arrayBuffer()),before=parseBytes(raw);
  const priorHash=await fingerprint(raw);
  check(active()&&raw.byteLength===old.size&&priorHash===old.customMetadata?.digest&&selectLifeReport(before,scope)&&
   await fingerprint(textBytes({...before,worldVersion:head.worldVersion}))===hash,'different-report');
  return priorHash;
 }
 const atLeast=(h,p)=>h&&h.processedWorldMs>=p.processedWorldMs&&h.worldVersion>=p.worldVersion&&h.clockRevision>=p.clockRevision;
 async function step(){
  try{
   const start=await clock();
   if(!start)return off('clock-unavailable');
   const prev=await readPosition(),{day,offset,etag}=prev;
   if(!active())return off('inactive-simulation');
   if(day>start.days+1||day>start.days&&offset||etag&&!atLeast(start,prev))return off('clock-behind-simulation');
   // Check the last completed day both while idle and before starting
   // another one. Unpublished reports and dangling pointers cannot advance.
   if(day>1&&offset===0&&!await readSealedLifeReport(archive,{root,epochId,epochAt,...start},prev,active))
    return off('unconfirmed-progress');
   if(day>start.days){
    const latest=await clock();
    if(!active()||!atLeast(latest,start)||latest.days!==start.days)return off('clock-changed');
    return {ok:true,formal:false,code:'current',completed:day-1};
   }
   let district=null,closed=null;
   const closing=offset===296;
   if(closing)closed=await life.close(day);
   else{
    const group=Math.floor(offset/8);
    district=life.groupDistricts(group)[offset%8];
    await life.advance(day,district);
    if(offset%8===7)await life.seal(day,group);
   }
   const latest=await clock();
   if(!active()||!atLeast(latest,start))return off('clock-changed');
   const reportHash=closing?await publishReport(day,closed,latest):prev.reportHash;
   const next={day:day+Number(closing),offset:closing?0:offset+1,closedHash:closed?.hash??prev.closedHash,reportHash,
    processedWorldMs:latest.processedWorldMs,clockRevision:latest.clockRevision,worldVersion:latest.worldVersion};
   const body=textBytes({root,epochId,epochAt,...next});
   const onlyIf=etag?{etagMatches:etag}:{etagDoesNotMatch:'*'};
   const metadata={digest:await fingerprint(body)};
   check(active(),'inactive-simulation');
   let saved;
   try{saved=await archive.put(pointer,body,{onlyIf,customMetadata:metadata})}catch{}
   if(!saved){
    const p=await readPosition();
    if(p.day!==next.day||p.offset!==next.offset||p.closedHash!==next.closedHash||p.reportHash!==next.reportHash)
     return off('unconfirmed-progress');
   }
   if(!active())return off('inactive-simulation');
   return {ok:true,formal:false,code:closing?'national-day-closed':'district-settled',day,district,
    completed:next.day-1,offset:next.offset,recovered:!saved};
  }catch{return off('unconfirmed-progress')}
 }
 return Object.freeze({step});
}
