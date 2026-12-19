import {isolatedLakeSwimEvidence,isolatedLakeSwimEvidencePolicy} from './world63-lake-swim-evidence-preview.mjs';
import {isWorld63PracticeFixture} from './world63-swim-practice.mjs';

// A reconnect, process start, or trusted cursor rebind is not movement.
// Only installed isolated callers can arm this readiness gate after clearing UI.
export const isolatedLakeResumptionPolicy=Object.freeze({mode:'isolated-lake-fresh-action-resumption'});
const life=['uid','cid','generation','worldEpoch','epochWorldMs','sessionBinding','topologyVersion'];
const headFields=[...life,'version','processedWorldMs'];
const clockFields=['protocol','paused','rate','revision','worldMs','motionMs'];
const key=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v.trim()===v;
const integer=(v,min)=>Number.isSafeInteger(v)&&v>=min;
const same=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]);
const pick=(a,keys)=>Object.fromEntries(keys.map(k=>[k,a[k]]));
const pending=Object.freeze({mode:'pending-proof',visible:false,text:'',qualification:'unknown',
 canAsk:false,temporarilyDown:false,recoveryConfirmed:false,maySettle:false});
const positional=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const observed=s=>s?.maySettle===false&&['observed-deep','observed-shallows','observed-dry'].includes(s.mode);

function head(raw){
 if(!raw||!['uid','cid','worldEpoch','sessionBinding','topologyVersion'].every(k=>key(raw[k]))||
    !integer(raw.generation,1)||!integer(raw.epochWorldMs,0)||!integer(raw.version,1)||
    !integer(raw.processedWorldMs,raw.epochWorldMs)||
    !isWorld63PracticeFixture({key:raw.uid,cid:raw.cid,generation:raw.generation},{id:raw.worldEpoch,at:raw.epochWorldMs}))return null;
 return Object.freeze(pick(raw,headFields));
}
function clock(raw){
 return raw?.protocol==='world63-dual-phase-v1'&&raw.paused===false&&[1.5,50].includes(raw.rate)&&
  integer(raw.revision,0)&&integer(raw.worldMs,0)&&integer(raw.motionMs,0)?Object.freeze(pick(raw,clockFields)):null;
}
function freezeFrame(raw,pin,owner,base){
 const when=clock(raw?.clock),m=raw?.motion;
 if(raw?.owner!==owner||raw.source!=='isolated-world63-committed-foot-v1'||raw.committed!==true||
    raw.commitId!==pin.commitId||!same(raw,pin,headFields)||!same(when,pin.clock,clockFields)||
    !same(when,base.clock,['protocol','paused','rate','revision'])||when.worldMs<base.clock.worldMs||
    !integer(raw.frameRevision,1)||!integer(raw.blockerRevision,1)||
    m?.room!=='street'||!['continuous-footing','continuous-foot-immersion'].includes(m.kind)||
    !integer(m.from,base.clock.motionMs)||!integer(m.at,m.from+1)||m.at!==when.motionMs||
    !Array.isArray(m.segments)||m.segments.length<1||m.segments.length>64)return null;
 let moved=false;
 const segments=[];
 for(const part of m.segments){
  if(!part||!positional(part.start)||!positional(part.end)||
     !integer(part.from,m.from)||!integer(part.to,part.from+1)||part.to>m.at||
     !['held','linear'].includes(part.motion))return null;
  if(part.motion==='linear'&&part.start.some((n,i)=>n!==part.end[i]))moved=true;
  segments.push(Object.freeze({from:part.from,to:part.to,start:Object.freeze([...part.start]),
   end:Object.freeze([...part.end]),motion:part.motion}));
 }
 return {moved,frame:Object.freeze({...pick(raw,headFields),owner,source:raw.source,committed:true,
  commitId:raw.commitId,frameRevision:raw.frameRevision,blockerRevision:raw.blockerRevision,clock:when,
  motion:Object.freeze({kind:m.kind,room:m.room,from:m.from,at:m.at,segments:Object.freeze(segments)})})};
}

export function isolatedResumingLakeSwimEvidence({policy,owner,readResumeClock,readLifeHead,producer,render,...options}={}){
 if(policy!==isolatedLakeResumptionPolicy||!owner||typeof owner!=='object'||
    typeof readResumeClock!=='function'||typeof readLifeHead!=='function'||
    typeof producer?.readCommittedFoot!=='function'||options.environment?.SOCIETY!=='sandbox'||
    options.environment?.WORLD63_DUAL_PHASE!=='isolated-v1')throw Error('isolated current-motion resumption required');
 let generation=0,armed=null,view=pending,closed=false;
 function paint(next){view=next;if(typeof render==='function')render(view);return view}
 // Called as soon as a disconnect is observed, before asynchronous rebind.
 // Neither a late response nor non-owner input can revive a disposed reader.
 function invalidate(caller){
  if(closed||caller!==owner)return pending;
  generation++;const previous=armed;armed=null;previous?.observer.close();
  return paint(pending);
 }
 async function armCurrent(caller){
  if(closed||caller!==owner)return {armed:false,view:pending};
  invalidate(caller);const ticket=generation;
  try{
   const first=head(await readLifeHead()),sample=clock(await readResumeClock()),after=head(await readLifeHead());
   if(closed||ticket!==generation||!same(first,after,headFields)||!sample||sample.worldMs<after.processedWorldMs)
    return {armed:false,view:pending};
   const base=Object.freeze({head:after,clock:sample});
   const entry={base,proved:false,proofFloor:base.clock.motionMs,lastObserved:base.clock.motionMs,job:null,observer:null};
   const gatedProducer=Object.freeze({async readCommittedFoot(c,pin){
    const job=entry.job,current=head(pin);
    if(closed||armed!==entry||!job||c!==owner||pin?.commitId!==job.commitId)return null;
    if(!same(current,base.head,life)){job.scopeLost=true;return null}
    if(current.version<base.head.version||current.processedWorldMs<base.head.processedWorldMs)return null;
    const raw=await producer.readCommittedFoot(owner,pin);
    if(closed||armed!==entry||entry.job!==job)return null;
    const exact=freezeFrame(raw,pin,owner,base);
    if(!exact||!entry.proved&&(!exact.moved||exact.frame.motion.from<entry.proofFloor||
       exact.frame.motion.at<=entry.proofFloor))return null;
    job.moved=exact.moved;job.motionAt=exact.frame.motion.at;
    return exact.frame;
   }});
   async function readScopedLife(){
    const raw=await readLifeHead(),job=entry.job;
    if(closed||armed!==entry||!job)return null;
    if(!same(head(raw),base.head,life)){job.scopeLost=true;return null}
    return raw;
   }
   // New reader per trusted lifecycle arm, not per movement read. As in
   // 9fd1bc7, 6fa's within-session provenance fence therefore stays intact.
   entry.observer=isolatedLakeSwimEvidence({...options,policy:isolatedLakeSwimEvidencePolicy,owner,
    readLifeHead:readScopedLife,producer:gatedProducer});
   armed=entry;
   return {armed:true,view:pending};
  }catch{return {armed:false,view:pending}}
 }
 async function observe(caller,commitId){
  const entry=armed;
  if(closed||caller!==owner||!entry||entry.job||!key(commitId))return pending;
  const job={commitId,moved:false,scopeLost:false,motionAt:null};entry.job=job;
  try{
   const result=await entry.observer.observe(owner,commitId);
   if(closed||armed!==entry||entry.job!==job)return pending;
   if(job.scopeLost)return invalidate(owner);
   if(!observed(result)){
    // A lost current cut cannot be restored by merely re-reading the last
    // previously accepted action, even if its old frame still exists.
    entry.proved=false;entry.proofFloor=entry.lastObserved;
    return paint(pending);
   }
   if(integer(job.motionAt,entry.lastObserved))entry.lastObserved=job.motionAt;
   if(job.moved)entry.proved=true;
   if(!entry.proved)return paint(pending);
   return paint(result);
  }finally{if(entry.job===job)entry.job=null}
 }
 function close(){
  if(!closed){invalidate(owner);closed=true}
 }
 return Object.freeze({invalidate,armCurrent,observe,status:()=>view,close});
}
