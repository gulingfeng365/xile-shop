import {compressCurrentPhaseFrame,decompressCurrentPhaseFrame} from './current-phase-frame-gzip.mjs';
// Independent current-model elapsed activity cursor. No formal world/finance writes.
// Original roster and worksite/route adapters are supplied by the trusted host;
// the opening blob remains immutable and is the reference for all other columns.
const dayMs=86400000,minMs=60000,maxStep=14400000;
export const phaseNames=Object.freeze(['home','plannedOutbound','plannedWork','plannedReturn','rest','plannedStudy','seeking','retired','inactive','unreachable','plannedShopping','plannedLeisure']);
const assert=(ok,why)=>{if(!ok)throw Error(why)};
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const N=x=>Number.isSafeInteger(x)&&x>=0;
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
export const fingerprint=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
const json=x=>enc.encode(JSON.stringify(x));
const sum=a=>a.reduce((x,y)=>x+y,0);
const date=(t,epoch)=>Math.floor((t-epoch)/dayMs)+1;
const minute=(t,epoch)=>Math.floor(((t-epoch)%dayMs)/minMs);
export function buildPhasePlan({d,book,child,senior,resting,entryStatus,routeFor,epoch,openingWorldMs,first=0,count=d.population-first}){
 assert(N(first)&&N(count)&&count>0&&first+count<=d.population,'range');
 const origin=d.ordinalFirst??0;
 assert(N(epoch)&&N(openingWorldMs)&&openingWorldMs>=epoch,'phase policy anchor required');
 const mix=i=>Math.imul(i+origin,2654435761)>>>0;
 const oldPhase=(i,day,minute,route)=>{
  const f=book.flags[i],rank=book.assignment[i],daytime=minute>=480&&minute<960;
  if(f&child)return daytime?5:0;
  if(f&senior)return daytime?7:0;
  if(rank<0){if(!daytime)return 0;const x=entryStatus(i,origin,day);return x===6?5:x===7?8:6}
  if(resting(origin,i,day))return daytime?4:0;
  if(!route.reachable)return minute>=route.start&&minute<route.end?9:0;
  if(minute<route.depart||minute>=route.arrive)return 0;
  if(minute<route.start)return 1;
  if(minute<route.end)return 2;
  return 3;
 };
 return {population:count,first,policy:'current-phase-v3-staggered-planned-activities',forEach(fn){let local=0,end=d.places[0].population;for(let i=first;i<first+count;i++){
  while(i>=end){local++;end+=d.places[local].population}
  const rank=book.assignment[i],f=book.flags[i],h=mix(i),route=rank<0||(f&(child|senior))?null:routeFor(book,local,rank,i,false);
  const activation=openingWorldMs+(15+h%106)*minMs;
  // The v2 policy is explicitly modelled, not a measured actual arrival.
  // Stable person-specific time bands avoid all-city synchronized departures.
  const school=[450+h%75,480+h%75,900+(h>>>8)%180,930+(h>>>8)%180];
  const elder=[540+h%360,560+h%360,620+h%360,645+h%360];
  const seek=[510+h%180,540+h%180,870+(h>>>9)%180,900+(h>>>9)%180];
  const sector=rank<0?-1:book.sector[rank],shift=h%10;
  // Model job schedule version: office/education day shifts; health, public safety,
  // logistics and hospitality have staggered 8-hour evening/overnight shift plans.
  // No attendance or salary is authorized by these times.
  let workStart=450+h%151,workLength=480;
  if([1,4,8].includes(sector))workStart=(shift<4?360:shift<8?780:1260)+(h>>>6)%46;
  else if([6,7,11].includes(sector))workStart=(shift<5?420:shift<9?780:1080)+(h>>>6)%61;
  else if(sector===10){workStart=330+(h>>>6)%121;workLength=420}
  const walk=route?.reachable?route.walkMinutes:0;
  const workWindow=[workStart-walk,workStart,workStart+workLength,workStart+workLength+walk];
  const workPhase=(day,m)=>{
   for(const [d,t] of [[day-1,m+1440],[day,m],[day+1,m-1440]]){
    if(d<1||resting(origin,i,d)||t<workWindow[0]||t>=workWindow[3])continue;
    if(!route.reachable)return t>=workWindow[1]&&t<workWindow[2]?9:0;
    return t<workWindow[1]?1:t<workWindow[2]?2:3;
   }
   return 0;
  };
  const outStart=Math.max(960+(h>>>13)%180,workWindow[3]%1440)+10+h%30;
  const outing=[outStart,outStart+15,outStart+45+(h>>>8)%60,outStart+70+(h>>>8)%60].map(m=>Math.min(m,1430));
  const leisure=[960+h%180,975+h%180,1035+h%180,1060+h%180];
  const activity=(day,m,t)=>{
   if(t<activation)return oldPhase(i,day,m,route);
   const interval=(r,k)=>m>=r[0]&&m<r[3]?(m<r[1]?1:m<r[2]?k:3):0;
   if(f&child)return interval(school,5)||((h+day)%3!==0?interval(leisure,11):0);
   if(f&senior)return ((h+day)%3!==0?interval(elder,11):0)||((h+day)%7===0?interval(leisure,10):0);
   if(rank<0){
    const status=entryStatus(i,origin,day),target=status===6?5:status===7?11:6;
    return ((h+day)%7!==0?interval(seek,target):0)||((h+day)%3===0?interval(outing,10):interval(leisure,11));
   }
   const work=workPhase(day,m);
   if(work!==0)return work;
   if(resting(origin,i,day))return (h+day)%3===0?interval(elder,10)||interval(leisure,11):interval(elder,11)||interval(outing,10);
   return (h+day)%4===0?interval(outing,10):(h+day)%4===1?interval(outing,11):0;
  };
  fn(i-first,activity,[480,960,route?.depart,route?.start,route?.end,route?.arrive,...school,...elder,...seek,...outing,...leisure,...workWindow.map(x=>(x+1440)%1440)],activation);
 }}};
}
export function advancePhases({plan,previous,from,through,epoch}){
 assert(N(from)&&N(through)&&N(epoch)&&from>=epoch&&through>from&&through-from<=maxStep&&previous instanceof Uint8Array&&previous.length===plan.population,'invalid elapsed interval');
 const k=phaseNames.length,next=new Uint8Array(plan.population),counts=new Array(k).fill(0),personMs=new Array(k).fill(0),transitions=new Array(k*k).fill(0);
 let policyActivations=0,policyPhaseChanges=0;
 plan.forEach((i,phase,boundaries,activation)=>{
  let cursor=from,prior=phase(date(from,epoch),minute(from,epoch),from);assert(previous[i]===prior,'opening/current phase disagrees with pinned roster');
  // Each window spans at most two days. Gather only boundary instants
  // inside the interval once instead of rescanning all schedule bands for
  // every event. The final bound and activation classification are kept.
  const events=[through],startDay=date(from,epoch),endDay=date(through,epoch);
  if(activation>from&&activation<=through)events.push(activation);
  for(let day=startDay;day<=endDay;day++){
   const begin=epoch+(day-1)*dayMs,midnight=begin+dayMs;
   if(midnight>from&&midnight<=through)events.push(midnight);
   for(const m of boundaries){
    if(typeof m!=='number'||!Number.isFinite(m))continue;
    const at=begin+Math.ceil(m)*minMs;
    if(at>from&&at>=begin&&at<=through&&at<=midnight)events.push(at);
   }
  }
  events.sort((a,b)=>a-b);
  for(const bound of events){
   if(bound<=cursor)continue;
   personMs[prior]+=bound-cursor;
   const after=phase(date(bound,epoch),minute(bound,epoch),bound);
   if(bound===activation){policyActivations++;if(after!==prior)policyPhaseChanges++}
   else if(after!==prior)transitions[k*prior+after]++;
   prior=after;cursor=bound;
  }
  next[i]=prior;counts[prior]++;
 });
 assert(sum(counts)===plan.population&&sum(personMs)===plan.population*(through-from),'person-time conservation');
 return {next,counts,personMs,transitions,policyActivations,policyPhaseChanges};
}
// Immutable frame includes prior digest, range and aggregate transition proof.
// Only phase column changes: all other opening columns stay in the original
// sealed object. The host MUST verify that opening object, its source and book.
export function packPhaseFrame(meta,phase){
 const h=json(meta),n=Math.ceil((4+h.length)/8)*8,b=new Uint8Array(n+phase.length);
 new DataView(b.buffer).setUint32(0,h.length,true);b.set(h,4);b.set(phase,n);return b;
}
export function unpackPhaseFrame(b,population){
 assert(b instanceof Uint8Array&&b.length>=8&&b.length<=population+65536,'phase frame bound');
 const n=new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(0,true),offset=Math.ceil((4+n)/8)*8;
 assert(n>0&&n<=65528&&b.length===offset+population,'phase frame shape');
 return {meta:JSON.parse(dec.decode(b.subarray(4,4+n))),phase:b.subarray(offset)};
}
const read=async(bucket,key,max)=>{
 const r=await bucket.get(key);if(!r)return null;assert(r.size>0&&r.size<=max,'object bound');
 const bytes=new Uint8Array(await r.arrayBuffer());assert(bytes.length===r.size,'truncated object');return {bytes,etag:r.etag};
};
async function readStoredFrame(archive,lane,head,count){
 const frame=await read(archive,lane+head.digest+'.phase',count+65536+1024);assert(frame&&await fingerprint(frame.bytes)===head.digest,'checkpoint hash');
 const codec=head.codec??'raw-v1';assert(codec==='raw-v1'||codec==='gzip-v1','checkpoint codec');
 return unpackPhaseFrame(codec==='gzip-v1'?await decompressCurrentPhaseFrame(frame.bytes,count+65536):frame.bytes,count);
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const currentPhaseAuthority=Symbol('private current model continuation host');
export function createCurrentPhaseOwner({archive,manifestHash,epoch,epochId,openingWorldMs,districts,loadVerifiedOpening,readModelClock,enabled},authority){
 assert(authority===currentPhaseAuthority&&H(manifestHash)&&N(epoch)&&typeof epochId==='string'&&N(openingWorldMs)&&openingWorldMs>=epoch&&Array.isArray(districts)&&typeof loadVerifiedOpening==='function'&&typeof readModelClock==='function'&&typeof enabled==='function','owner authority');
 const byId=new Map(districts.map(d=>[d.district,d]));assert(byId.size===districts.length,'duplicate district');
 const root='current-phase-v3/'+manifestHash+'/wide-v1/';
 const clockValid=(c,through)=>c?.ok===true&&c.source==='authoritative-anonymous-model-elapsed-v1'&&c.epochId===epochId&&c.epochAt===epoch&&N(c.elapsedWorldMs)&&c.elapsedWorldMs>=openingWorldMs-epoch&&through-epoch<=c.elapsedWorldMs&&N(c.clockRevision)&&N(c.motionMs)&&c.paused===false&&[1.5,50].includes(c.rate)&&c.authorizesPay===false&&c.clockWrites===0&&c.formalWrites===0;
 const sameClock=(fresh,old,through)=>clockValid(fresh,through)&&fresh.clockRevision===old.clockRevision&&fresh.rate===old.rate&&fresh.elapsedWorldMs>=old.elapsedWorldMs&&fresh.motionMs>=old.motionMs;

 async function inspect({district,first=0}){
  assert(enabled(),'inactive');
  const row=byId.get(district),block=65536;
  assert(row&&N(first)&&first%block===0&&first<row.population,'invalid range');
  const count=Math.min(block,row.population-first),lane=root+district+'/'+first+'/';
  const h=await read(archive,lane+'head.json',16384);
  if(!h)return {district,first,count,sequence:0,through:openingWorldMs,digest:row.sha,modelOnly:true};
  const head=JSON.parse(dec.decode(h.bytes));
  assert(head.kind==='current-phase-head-v1'&&head.manifestHash===manifestHash&&head.district===district&&head.openingSha===row.sha&&head.first===first&&head.count===count&&H(head.digest)&&N(head.sequence)&&head.sequence>0&&N(head.through)&&head.through>openingWorldMs&&N(head.clockRevision)&&N(head.motionMs),'head integrity');
  const {meta,phase}=await readStoredFrame(archive,lane,head,count);
  assert(meta.kind==='current-phase-frame-v1'&&meta.manifestHash===manifestHash&&meta.district===district&&meta.openingSha===row.sha&&meta.first===first&&meta.count===count&&meta.policy==='current-phase-v3-staggered-planned-activities'&&meta.sequence===head.sequence&&meta.through===head.through&&N(meta.from)&&meta.through>meta.from&&H(meta.parent)&&meta.formal===false&&meta.modelOnly===true&&meta.financialEvents===0,'frame integrity');
  const counts=new Array(phaseNames.length).fill(0);for(const p of phase){assert(p<phaseNames.length,'phase range');counts[p]++}
  assert(same(meta.counts,counts)&&sum(meta.personMs)===count*(meta.through-meta.from),'frame proof');
  return {district,first,count,sequence:head.sequence,through:head.through,digest:head.digest,counts,modelOnly:true,financialEvents:0};
 }
 async function advance({district,first=0,expectedSequence,through}){
  assert(enabled()&&N(expectedSequence)&&N(through),'inactive or invalid request');
  const row=byId.get(district);assert(row&&/^YD-[A-Z0-9-]{3,40}$/.test(district)&&N(row.population)&&row.population>0&&H(row.sha),'unverified district');
  const block=65536;assert(N(first)&&first%block===0&&first<row.population,'invalid range');const count=Math.min(block,row.population-first);
  const clock=await readModelClock();assert(clockValid(clock,through),'authoritative model elapsed time unavailable');
  const lane=root+district+'/'+first+'/';const key=lane+'head.json',prev=await read(archive,key,16384);
  const head=prev?JSON.parse(dec.decode(prev.bytes)):null;
  const start=await loadVerifiedOpening(row,{first,count});
  assert(start?.verified===true&&start.openingSha===row.sha&&start.plan?.population===count&&start.plan?.first===first&&start.plan?.policy==='current-phase-v3-staggered-planned-activities'&&start.phase?.length===count&&start.phase instanceof Uint8Array,'unverified immutable opening');
  if(head){assert(head.kind==='current-phase-head-v1'&&head.manifestHash===manifestHash&&head.district===district&&head.openingSha===row.sha&&head.first===first&&head.count===count&&H(head.digest)&&N(head.sequence)&&head.sequence>0&&N(head.through)&&head.through>openingWorldMs&&N(head.clockRevision)&&N(head.motionMs)&&clock.clockRevision>=head.clockRevision&&clock.motionMs>=head.motionMs&&clock.elapsedWorldMs>=head.through-epoch,'head integrity')}
  const seq=head?.sequence??0,from=head?.through??openingWorldMs;
  let phase=start.phase,parent=head?.digest??row.sha;
  if(head){
   const parsed=await readStoredFrame(archive,lane,head,count);
   assert(parsed.meta.manifestHash===manifestHash&&parsed.meta.district===district&&parsed.meta.openingSha===row.sha&&parsed.meta.first===first&&parsed.meta.count===count&&parsed.meta.policy===start.plan.policy&&parsed.meta.sequence===seq&&parsed.meta.through===from,'mixed checkpoint');phase=parsed.phase;
  }
  if(seq!==expectedSequence){
   if(seq===expectedSequence+1&&from===through)return {ok:true,replayed:true,sequence:seq,through,digest:head.digest,formal:false,modelOnly:true};
   return {ok:false,code:'head-conflict',sequence:seq,through:from,noResubmit:true}
  }
  assert(through>from&&through-from<=maxStep,'invalid advance range');
  const out=advancePhases({plan:start.plan,previous:phase,from,through,epoch});
  const meta={kind:'current-phase-frame-v1',manifestHash,district,openingSha:row.sha,first,count,policy:start.plan.policy,sequence:seq+1,parent,from,through,counts:out.counts,personMs:out.personMs,transitions:out.transitions,policyActivations:out.policyActivations,policyPhaseChanges:out.policyPhaseChanges,formal:false,modelOnly:true,financialEvents:0};
  const raw=packPhaseFrame(meta,out.next),z=await compressCurrentPhaseFrame(raw),codec=z.length<raw.length?'gzip-v1':'raw-v1',frame=codec==='gzip-v1'?z:raw,digest=await fingerprint(frame),frameKey=lane+digest+'.phase';
  const fresh=await readModelClock();assert(enabled()&&clockValid(fresh,through)&&sameClock(fresh,clock,through),'clock or authority changed');
  let inserted;try{inserted=await archive.put(frameKey,frame,{onlyIf:{etagDoesNotMatch:'*'}})}catch{}
  if(!inserted){const stored=await read(archive,frameKey,count+65536);assert(stored&&await fingerprint(stored.bytes)===digest,'immutable frame conflict')}
  const next={kind:'current-phase-head-v1',manifestHash,district,openingSha:row.sha,first,count,sequence:seq+1,digest,through,codec,clockRevision:fresh.clockRevision,motionMs:fresh.motionMs};
  const ready=await readModelClock();assert(enabled()&&clockValid(ready,through)&&sameClock(ready,fresh,through),'clock or authority changed before CAS');
  const cas=prev?{etagMatches:prev.etag}:{etagDoesNotMatch:'*'};
  let committed;try{committed=await archive.put(key,json(next),{onlyIf:cas})}catch{}
  const observed=await read(archive,key,16384);
  if(!observed||!same(JSON.parse(dec.decode(observed.bytes)),next))return {ok:false,code:'head-conflict-or-unconfirmed',noResubmit:true};
  return {ok:true,replayed:!committed,sequence:next.sequence,through,counts:out.counts,personMs:out.personMs,transitions:out.transitions,policyActivations:out.policyActivations,policyPhaseChanges:out.policyPhaseChanges,digest,formal:false,modelOnly:true,financialEvents:0};
 }
 return {advance,inspect};
}
