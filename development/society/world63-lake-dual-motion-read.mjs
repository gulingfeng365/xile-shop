// Isolated bridge between the trusted game clock and a committed-foot provider.
// Never mount as a Worker route or grant a receipt/scene consequence from this output.
const protocol='world63-dual-phase-v1';
const id=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const positive=x=>integer(x)&&x>0;
const none=reason=>Object.freeze({observed:false,reason,maySettle:false});
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const headFields=['uid','cid','sessionBinding','generation','worldEpoch','epochWorldMs','topologyVersion','version','processedWorldMs'];

async function readIsolatedDualClock(env){
 const response=await env.WORLD_CLOCK.fetch(new Request('https://xn--fjqs1p.shop/api/world/clock'));
 if(!response.ok)return null;
 const packet=await response.json();
 if(packet?.protocol!==protocol||packet.paused!==false||![1.5,50].includes(packet.rate)||
    !integer(packet.worldMs)||!integer(packet.motionMs)||!integer(packet.revision))return null;
 return Object.freeze({protocol,paused:false,rate:packet.rate,revision:packet.revision,
  worldMs:packet.worldMs,motionMs:packet.motionMs});
}
function snapshot(h,clock){
 if(!clock||!id(h?.uid)||!id(h.cid)||!id(h.sessionBinding)||!positive(h.generation)||!id(h.worldEpoch)||!id(h.topologyVersion)||
    !integer(h.epochWorldMs)||!positive(h.version)||!integer(h.processedWorldMs)||
    h.epochWorldMs>h.processedWorldMs||h.processedWorldMs>clock.worldMs)return null;
 return Object.freeze(Object.fromEntries(headFields.map(k=>[k,h[k]])));
}

export function isolatedLakeMotionRead(sources){return createObservation(sources,false)}
export function isolatedLakeMotionReadWithProvenance(sources){return createObservation(sources,true)}

// Internal-only: these two clocks came from the same trusted sample and keep
// their original domain. The motion range is not a world-time interval.
function createObservation({env,owner,readLifeHead,readCommittedFoot,officialWorld,detectFooting}={},includeProvenance){
 let latest=null;
 const lifeFields=headFields.slice(0,7);
 const clockFields=['protocol','paused','rate','revision','worldMs','motionMs'];
 const enabled=env?.SOCIETY==='sandbox'&&env.WORLD63_DUAL_PHASE==='isolated-v1'&&typeof env?.WORLD_CLOCK?.fetch==='function'&&
  !!owner&&typeof owner==='object'&&typeof readLifeHead==='function'&&typeof readCommittedFoot==='function'&&
  typeof officialWorld?.at==='function'&&typeof detectFooting==='function';
 return async function observe(caller,commitId){
  if(!enabled||caller!==owner)return none('isolated-motion-source-required');
  if(!id(commitId))return none('unbound-commit');
  try {
   const clock=await readIsolatedDualClock(env);
   const head=snapshot(await readLifeHead(),clock);
   if(!head)return none('running-dual-clock-and-life-required');
   // Exactly one requested commit, in the same issued phase. Position comes only
   // from the provider's committed sequence; neither request nor head supplies x/y.
   const pin=Object.freeze({...head,clock,commitId});
   const frame=await readCommittedFoot(pin);
   if(!frame||frame.owner!==owner||frame.source!=='isolated-world63-committed-foot-v1'||
      frame.committed!==true||frame.commitId!==commitId||!same(frame,head,headFields)||
      !same(frame.clock,clock,['protocol','paused','rate','revision','worldMs','motionMs'])||
      !positive(frame.frameRevision)||!positive(frame.blockerRevision)||
      !integer(frame.motion?.from)||frame.motion.from>=clock.motionMs||frame.motion.at!==clock.motionMs||
      !['continuous-footing','continuous-foot-immersion'].includes(frame.motion.kind)||
      frame.motion.room!=='street'||!Array.isArray(frame.motion.segments)||frame.motion.segments.length<1||
      frame.motion.segments.length>64)return none('no-current-committed-foot-path');
   const provenance=includeProvenance?Object.freeze({
    source:frame.source,commitId,frameRevision:frame.frameRevision,blockerRevision:frame.blockerRevision,
    clock,motionFromMs:frame.motion.from,motionAtMs:frame.motion.at,
    ...(integer(frame.sceneFrameRevision)&&integer(frame.sceneControlRevision)?{
     sceneFrameRevision:frame.sceneFrameRevision,sceneControlRevision:frame.sceneControlRevision}:{}),
   }):null;
   const points=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
   // Snapshot the private sequence before another await; providers cannot mutate
   // the submitted trace while the current account and phase are being re-read.
   const stable=[];
   for(const seg of frame.motion.segments){
    if(!points(seg?.start)||!points(seg?.end))return none('no-current-committed-foot-path');
    stable.push({from:seg.from,to:seg.to,start:[...seg.start],end:[...seg.end],motion:seg.motion});
   }
   const record={kind:frame.motion.kind,room:'street',from:frame.motion.from,at:clock.motionMs,segments:stable};
   // Recheck asynchronous movement reads before the detector gets any coordinates.
   // This second sample is a fence only; it cannot advance the observed window.
   const currentClock=await readIsolatedDualClock(env);
   const current=snapshot(await readLifeHead(),currentClock);
   if(!current||!same(current,head,headFields)||!same(currentClock,clock,['protocol','rate','revision'])||
      currentClock.worldMs<clock.worldMs||currentClock.motionMs<clock.motionMs||
      currentClock.motionMs-clock.motionMs>250)return none('motion-head-changed');
   if(provenance&&latest&&same(latest.head,head,lifeFields)){
    const old=latest.provenance;
    const repeated=provenance.commitId===old.commitId&&provenance.frameRevision===old.frameRevision&&
     provenance.blockerRevision===old.blockerRevision&&provenance.motionFromMs===old.motionFromMs&&
     provenance.sceneFrameRevision===old.sceneFrameRevision&&provenance.sceneControlRevision===old.sceneControlRevision&&
     same(clock,old.clock,clockFields);
    if(!repeated&&(provenance.commitId===old.commitId||provenance.frameRevision<=old.frameRevision||
       provenance.blockerRevision<old.blockerRevision||clock.revision<old.clock.revision||
       clock.motionMs<=old.clock.motionMs||clock.worldMs<old.clock.worldMs))
     return none('committed-motion-out-of-order');
   }
   const foot=detectFooting(officialWorld,record);
   if(!foot||!['dry','shore','deep'].includes(foot.region)||typeof foot.completeDeep!=='boolean'||
      (foot.completeDeep&&foot.region!=='deep'))return none('footing-not-verified');
   if(provenance)latest={head,provenance};
   return Object.freeze({observed:true,region:foot.region,completeDeep:foot.completeDeep,maySettle:false,
    ...(provenance?{provenance}:{})});
  }catch{return none('motion-read-failed')}
 };
}
