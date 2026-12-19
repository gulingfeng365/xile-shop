// Loopback-only invitation capability. No route, account client, persistent
// store or course issuer; it only opens an existing in-game exercise after
// the player explicitly chooses it.
export const isolatedShoreSwimInvitePolicy=Object.freeze({mode:'isolated-swim-invite-v1'});
const denied=Object.freeze({ok:false});
const accepted=Object.freeze({ok:true});
const bound=v=>typeof v==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(v);
const int=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const opaque=v=>typeof v==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(v);
const session=x=>x!==null&&typeof x==='object';
const same=(a,b,fields)=>fields.every(k=>a[k]===b[k]);
const context=['uid','cid','generation','worldEpoch','epochWorldMs','lakeVenue','topologyVersion'];
function scoped(raw){
 if(raw?.source!=='isolated-world63-shallow-shore-v1'||raw.available!==true||raw.shore!=='shallow'||raw.maySettle!==false||
    !bound(raw.uid)||!raw.uid.startsWith('practice-account-')||!bound(raw.cid)||!raw.cid.startsWith('practice-CID-')||
    !int(raw.generation,1)||!bound(raw.worldEpoch)||!raw.worldEpoch.startsWith('practice-epoch-')||
    !int(raw.epochWorldMs)||!bound(raw.lakeVenue)||!bound(raw.topologyVersion)||!bound(raw.frameRef)||
    !int(raw.frameRevision,1)||!int(raw.blockerRevision,1)||!int(raw.clock?.revision)||
    !int(raw.clock.worldMs,raw.epochWorldMs)||!int(raw.clock.motionMs))return null;
 return Object.freeze({...Object.fromEntries(context.map(k=>[k,raw[k]])),
  frameRef:raw.frameRef,frameRevision:raw.frameRevision,blockerRevision:raw.blockerRevision,
  clock:Object.freeze({worldMs:raw.clock.worldMs,motionMs:raw.clock.motionMs,revision:raw.clock.revision})});
}
const current=(before,after)=>!!after&&same(before,after,context)&&before.clock.revision===after.clock.revision&&
 before.clock.worldMs<=after.clock.worldMs&&before.clock.motionMs<=after.clock.motionMs&&
 before.frameRef===after.frameRef&&before.frameRevision===after.frameRevision&&before.blockerRevision===after.blockerRevision;
const buttonClick=input=>input!==null&&typeof input==='object'&&Object.keys(input).length===2&&
 input.action==='open'&&opaque(input.offerId);

export function createIsolatedShoreSwimInvite({policy,enabled=false,verifyShore,openExistingExercise,now=()=>performance.now(),ttlMs=10_000}={}){
 const disabled=Object.freeze({enabled:false,offer:async()=>null,accept:async()=>denied});
 if(policy!==isolatedShoreSwimInvitePolicy||enabled!==true)return disabled;
 if(typeof verifyShore!=='function'||typeof openExistingExercise!=='function'||typeof now!=='function'||
    !int(ttlMs,10)||ttlMs>15_000)throw Error('isolated verified shore and existing exercise required');
 const pending=new Map(),bySession=new WeakMap(),inFlight=new WeakSet();
 let clock=-1;
 function sample(){
  const n=now();
  if(!Number.isFinite(n)||n<0||n<clock){pending.clear();return null}
  clock=n;return n;
 }
 function expire(at){for(const [id,v] of pending)if(v.expires<=at)pending.delete(id)}
 const publicOffer=(id,entry,at)=>Object.freeze({offerId:id,expiresInMs:Math.ceil(entry.expires-at)});
 return Object.freeze({enabled:true,async offer(owner){
  if(!session(owner)||inFlight.has(owner))return null;
  try{
   const witness=scoped(await verifyShore(owner));
   const at=sample();if(at===null||inFlight.has(owner))return null;
   expire(at);
   const priorId=bySession.get(owner),prior=pending.get(priorId);
   if(!witness){if(priorId)pending.delete(priorId);return null;}
   if(prior&&current(prior.witness,witness))return publicOffer(priorId,prior,at);
   if(priorId)pending.delete(priorId);
   if(pending.size>=64)return null;
   const id=crypto.randomUUID(),entry={owner,witness,expires:at+ttlMs};
   // A UUID collision is not authority to replace somebody's invitation.
   if(pending.has(id))return null;
   pending.set(id,entry);bySession.set(owner,id);
   return publicOffer(id,entry,at);
  }catch{return null}
 },async accept(owner,input){
  if(!session(owner)||inFlight.has(owner)||!buttonClick(input))return denied;
  let claiming=false;
  try{
   const at=sample();if(at===null)return denied;
   expire(at);
   const item=pending.get(input.offerId);
   if(!item||item.owner!==owner)return denied;
   // No async boundary before consumption; same-session concurrent presses
   // cannot both open. A different session cannot claim or consume this ID.
   pending.delete(input.offerId);
   inFlight.add(owner);claiming=true;
   const witness=scoped(await verifyShore(owner));
   const recheck=sample();
   if(recheck===null||item.expires<=recheck||!current(item.witness,witness))return denied;
   // The existing exercise owner rechecks this exact private movement frame
   // before opening, never by receiving a URL or requesting a client position.
   const stillValid=()=>{const t=sample();return t!==null&&t<item.expires};
   return await openExistingExercise(owner,witness,stillValid)===true?accepted:denied;
  }catch{return denied}finally{if(claiming)inFlight.delete(owner)}
 }});
}
