// Candidate continuity domain. Only trusted adapters submit facts. UID
// (owner of an estate) survives. CID (person in the world) does not.
// Persist the whole result and frame receipt in the existing world CAS
// transaction. This reducer never calls bank, user, population or HTTP APIs.
class Rejection extends Error {}
const need=(ok,code)=>{if(!ok)throw new Rejection(code)};
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const key=x=>typeof x==='string'&&/^[A-Za-z0-9_.:@-]{1,120}$/.test(x)&&
  !['__proto__','prototype','constructor'].includes(x);
const get=(map,id)=>Object.hasOwn(map,id)?map[id]:undefined;
const order=(a,b)=>a.worldMs===b.worldMs?a.order-b.order:a.worldMs-b.worldMs;

export function newContinuity(){
 return {version:0,throughMs:null,lastClockRevision:null,actors:{},characters:{},npcWaiting:[],lastFrame:null};
}
function actor(state,uid,kind,cid,estateRef){
 need(key(uid)&&key(cid)&&key(estateRef)&&['npc','human'].includes(kind),'invalid-actor');
 need(!get(state.actors,uid),'uid-in-use');
 state.actors[uid]={uid,kind,cid,generation:1,estateRef,pending:null};
}
function succeed(state,a,c,method,event,records){
 need(a.pending&&a.cid===a.pending.cid,'not-waiting');
 need(!c.controllerUid&&c.status==='living','successor-in-use');
 const fromCid=a.cid;
 need(natural(a.generation+1),'generation-overflow');
 a.cid=c.cid;
 a.generation++;
 a.pending=null;
 c.controllerUid=a.uid;
 c.adoptable=false;
 records.push({type:'life.succeeded',eventId:event.eventId,worldMs:event.worldMs,
  uid:a.uid,fromCid,cid:a.cid,generation:a.generation,kind:a.kind,method});
}
function amend(state,e,approved,vacant,records){
 let a,c;
 switch(e.type){
 case 'initial':
  need(key(e.cid)&&!get(state.characters,e.cid)&&key(e.profileRef),'invalid-initial-character');
  actor(state,e.uid,e.kind,e.cid,e.estateRef);
  state.characters[e.cid]={cid:e.cid,profileRef:e.profileRef,controllerUid:e.uid,status:'living',adoptable:false};
  return;
 case 'death':
  a=get(state.actors,e.uid);c=get(state.characters,e.cid);
  need(a&&c&&a.cid===e.cid&&c.controllerUid===e.uid,'stale-death');
  need(!a.pending&&c.status==='living','already-dead');
  c.status='dead';
  a.pending={cid:c.cid,worldMs:e.worldMs,order:e.order,eventId:e.eventId};
  if(a.kind==='npc')state.npcWaiting.push(a.uid);
  records.push({type:'life.ended',eventId:e.eventId,worldMs:e.worldMs,uid:a.uid,cid:c.cid});
  return;
 case 'birth':
  need(key(e.cid)&&!get(state.characters,e.cid)&&key(e.profileRef),'invalid-birth');
  need(typeof e.adoptable==='boolean','missing-eligibility');
  need(!(e.adoptable&&e.naturalUid),'owned-character-not-adoptable');
  c={cid:e.cid,profileRef:e.profileRef,controllerUid:null,status:'living',adoptable:e.adoptable};
  state.characters[e.cid]=c;
  // A trusted, complete chronological frame gives one birth one claimant.
  // The scheduler may provide a default UID/estate only when this birth
  // doesn't already receive a waiting NPC identity.
  const next=state.npcWaiting[0];
  if(next){
   a=get(state.actors,next);
   need(a?.kind==='npc'&&a.pending&&order(a.pending,e)<0,'invalid-npc-queue');
   state.npcWaiting.shift();
   succeed(state,a,c,'first-newborn',e,records);
  }else if(e.naturalUid){
   actor(state,e.naturalUid,'npc',c.cid,e.estateRef);
   c.controllerUid=e.naturalUid;
  }
  return;
 case 'choose':
  need(approved.has(e.uid),'account-confirmation-required');
  a=get(state.actors,e.uid);
  need(a?.kind==='human'&&a.pending&&key(e.deathEventId)&&a.pending.eventId===e.deathEventId&&
    a.pending.cid===e.fromCid,'stale-human-choice');
  if(e.method==='new'){
   need(key(e.cid)&&key(e.profileRef)&&!get(state.characters,e.cid),'invalid-custom-character');
   c={cid:e.cid,profileRef:e.profileRef,controllerUid:null,status:'living',adoptable:false};
   state.characters[c.cid]=c;
  }else if(e.method==='adopt'){
   c=get(state.characters,e.cid);
   need(vacant.has(e.cid)&&c?.adoptable&&!c.controllerUid&&c.status==='living','character-not-available');
  }else need(false,'unknown-choice');
  succeed(state,a,c,e.method,e,records);
  return;
 default:need(false,'unknown-event');
 }
}

// Frames can have events in any input order. The trusted scheduler must
// collect ALL events through the supplied watermark before committing the
// frame; an earlier event submitted after the watermark cannot displace an
// already assigned successor. Equal-time births use trusted event order.
export function advanceContinuity(current,frame,{clock,confirmedUids=[],vacantCids=[]}={}){
 try{
  need(current&&natural(current.version)&&natural(current.version+1),'invalid-state');
  need(clock?.paused===false&&clock.rate===50&&natural(clock.worldMs)&&natural(clock.revision),'authoritative-clock-required');
  need(current.lastClockRevision===null||clock.revision>=current.lastClockRevision,'stale-clock');
  need(frame&&key(frame.frameId)&&natural(frame.expectedVersion)&&natural(frame.throughMs)&&
    frame.throughMs<=clock.worldMs&&Array.isArray(frame.events)&&frame.events.length<=1024,'invalid-frame');
  need(Array.isArray(confirmedUids)&&confirmedUids.every(key),'invalid-confirmations');
  // Recheck externally held roles, assets and claims in the same CAS. The
  // persisted birth flag alone is not enough to claim a stand-in later.
  need(Array.isArray(vacantCids)&&vacantCids.every(key),'invalid-eligibility');
  const approved=new Set(confirmedUids),vacant=new Set(vacantCids),seen=new Set();
  for(const e of frame.events){
   need(e&&key(e.eventId)&&natural(e.worldMs)&&natural(e.order)&&e.worldMs<=frame.throughMs&&
    !seen.has(e.eventId),'invalid-event');
   seen.add(e.eventId);
   if(e.type==='choose')need(approved.has(e.uid),'account-confirmation-required');
  }
  const events=structuredClone(frame.events).sort(order);
  for(let j=1;j<events.length;j++)need(order(events[j-1],events[j])<0,'ambiguous-event-order');
  if(current.lastFrame?.frameId===frame.frameId){
   need(current.lastFrame.expectedVersion===frame.expectedVersion&&current.lastFrame.throughMs===frame.throughMs&&
    JSON.stringify(current.lastFrame.events)===JSON.stringify(events),'conflicting-replay');
   return {ok:true,state:current,replay:true,records:[]};
  }
  need(frame.expectedVersion===current.version,'version-conflict');
  need(current.throughMs===null||current.throughMs<frame.throughMs,'frame-not-forward');
  need(!events.length||current.throughMs===null||current.throughMs<events[0].worldMs,'late-event');
  const next=structuredClone(current),records=[];
  for(const event of events)amend(next,event,approved,vacant,records);
  next.version++;
  next.throughMs=frame.throughMs;
  next.lastClockRevision=clock.revision;
  next.lastFrame={frameId:frame.frameId,expectedVersion:frame.expectedVersion,throughMs:frame.throughMs,events};
  return {ok:true,state:next,replay:false,records};
 }catch(e){if(e instanceof Rejection)return {ok:false,state:current,reason:e.message};throw e}
}
