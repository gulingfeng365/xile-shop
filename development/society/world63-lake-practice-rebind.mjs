// A private input adapter for re-requesting practice after a real game
// rebind. It never schedules movement, writes a practice offer or restores
// an old observation. The strict shore inspector still owns scene freshness.
export const isolatedLakePracticeRebindPolicy=Object.freeze({mode:'isolated-lake-practice-rebind-v1'});
const absent=()=>Object.freeze({available:false,maySettle:false});
const bindNone=()=>Object.freeze({ok:false,maySettle:false});
const fields=['uid','cid','sessionBinding','generation','worldEpoch','epochWorldMs','topologyVersion','version','authorityId','entityId'];
const frameLife=fields.slice(0,8);
const clocks=['protocol','rate','paused','revision','motionMs','worldMs'];
const same=(a,b,set)=>!!a&&!!b&&set.every(k=>a[k]===b[k]);
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const id=s=>typeof s==='string'&&/^[A-Za-z0-9:._-]{1,128}$/.test(s);
const valid=h=>h?.room==='street'&&h.locomotion==='foot'&&
 ['uid','cid','sessionBinding','worldEpoch','topologyVersion','authorityId','entityId'].every(k=>id(h[k]))&&
 nat(h.generation)&&h.generation>0&&nat(h.epochWorldMs)&&nat(h.version)&&h.version>0&&
 h.clock?.protocol==='world63-dual-phase-v1'&&h.clock?.paused===false&&[1.5,50].includes(h.clock.rate)&&
 nat(h.clock.worldMs)&&nat(h.clock.motionMs)&&nat(h.clock.revision);
const pair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
export function isolatedLakePracticeRebind({policy,enabled=false,env,owner,lakeVenue,rebind,readCurrentHead,
 readCommittedFoot,inspectShore}={}){
 const on=policy===isolatedLakePracticeRebindPolicy&&enabled===true&&env?.SOCIETY==='sandbox'&&
  env.WORLD63_DUAL_PHASE==='isolated-v1'&&env.WORLD63_LAKE_PRACTICE==='isolated-v1'&&
  !!owner&&typeof owner==='object'&&id(lakeVenue)&&
  [rebind,readCurrentHead,readCommittedFoot,inspectShore].every(f=>typeof f==='function');
 let armed=null,busy=false;
 async function bind(caller){
  if(!on||caller!==owner||busy)return bindNone();
  busy=true;armed=null;
  try{
   const r=await rebind(owner);
   if(r?.ok!==true||!['current-foot-rebound','durable-current-foot-rebound'].includes(r.mode))return bindNone();
   const h=await readCurrentHead();
   if(!valid(h))return bindNone();
   armed={life:Object.freeze(Object.fromEntries(fields.map(k=>[k,h[k]]))), clock:Object.freeze({...h.clock}),seen:0};
   return Object.freeze({ok:true,mode:'practice-awaiting-new-footstep',maySettle:false});
  }catch{return bindNone()}finally{busy=false}
 }
 const moved=(s)=>s.motion==='linear'&&(s.start[0]!==s.end[0]||s.start[1]!==s.end[1]);
 async function currentFrame(base,frameRef){
  const h=await readCurrentHead();
  if(!valid(h)||!same(h,base.life,fields)||!same(h.clock,base.clock,clocks.slice(0,4))||
     h.clock.worldMs<base.clock.worldMs||h.clock.motionMs<=base.clock.motionMs)return null;
  const frame=await readCommittedFoot(owner,{...h,commitId:frameRef});
  const m=frame?.motion,s=m?.segments?.[0];
  if(frame?.owner!==owner||frame.source!=='isolated-world63-committed-foot-v1'||frame.committed!==true||
     frame.commitId!==frameRef||!nat(frame.frameRevision)||!same(frame,h,frameLife)||!same(frame.clock,h.clock,clocks)||
     m?.room!=='street'||m.kind!=='continuous-footing'||m.segments?.length!==1||
     !nat(m.from)||m.from<base.clock.motionMs||m.at!==h.clock.motionMs||m.from>=m.at||
     !['linear','held'].includes(s?.motion)||s.from!==m.from||s.to!==m.at||!pair(s.start)||!pair(s.end))return null;
  return {h,frame,m,s};
 }
 // Trusted runtime hook on a genuinely committed movement. This only tracks
 // provenance to connect the next settled native foot, and never invites.
 async function noteCommittedStep(caller,frameRef){
  if(!on||caller!==owner||busy||!armed||!id(frameRef))return false;
  busy=true;
  try{
   const base=armed,here=await currentFrame(base,frameRef);
   if(!here||!moved(here.s)||here.frame.frameRevision<=(base.move?.frameRevision??0))return false;
   base.move=Object.freeze({frameRevision:here.frame.frameRevision,at:here.m.at,end:Object.freeze([...here.s.end])});
   return true;
  }catch{return false}finally{busy=false}
 }
 async function request(caller,frameRef){
  if(!on||caller!==owner||busy||!armed||!id(frameRef))return absent();
  busy=true;
  try{
   const base=armed,here=await currentFrame(base,frameRef);
   if(!here)return absent();
   const {h,frame,m,s}=here;
   const prior=base.move;
   const settled=s.motion==='held'&&prior&&prior.frameRevision+1===frame.frameRevision&&prior.at===m.from&&
    prior.end.every((n,i)=>s.start[i]===n&&s.end[i]===n);
   if(frame.frameRevision<=base.seen||(!moved(s)&&!settled))return absent();
   // A given fresh frame can only be inspected once. A newly taken step can
   // still be explicitly requested if the previous one was not near the bank.
   base.seen=frame.frameRevision;
   const p=await inspectShore(owner,frameRef);
   const current=await readCurrentHead();
   if(p?.available!==true||p.source!=='isolated-world63-shallow-shore-v1'||p.lakeVenue!==lakeVenue||
      p.shore!=='shallow'||p.frameRef!==frameRef||!same(p.clock,h.clock,['worldMs','motionMs','revision'])||
      !valid(current)||!same(current,h,fields)||!same(current.clock,h.clock,clocks))return absent();
   return Object.freeze({available:true,source:p.source,lakeVenue,frameRef,
    clock:Object.freeze({worldMs:p.clock.worldMs,motionMs:p.clock.motionMs,revision:p.clock.revision}),
    shore:'shallow',maySettle:false});
  }catch{return absent()}finally{busy=false}
 }
 return Object.freeze({bind,noteCommittedStep,request});
}
