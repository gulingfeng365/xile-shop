// Isolated frontend boundary only. Not imported by R139, 7fc or any route.
// The host provides a current local session epoch and increments visit on every
// accepted movement, even if the avatar later returns to exactly the old point.
// The service alone verifies and consumes its opaque own-session invitation.
export function createIsolatedShoreInvitation({readCurrent,consume,now=()=>performance.now()}){
 const MAX_TTL=10_000,MAX_CLOSED=64;
 let pending,offer,blockedUntil=-Infinity;
 const closed=new Map();
 function pin(){
  const c=readCurrent(),f=c?.foot;
  if(c?.active!==true||typeof c.sessionEpoch!=='string'||!c.sessionEpoch||
   typeof c.cid!=='string'||!c.cid||typeof c.scope!=='string'||!(/^[0-9a-f]{64}$/).test(c.scope)||
   !Number.isSafeInteger(c.generation)||c.generation<1||!Number.isSafeInteger(c.visit)||c.visit<0||
   f?.kind!=='shore'||typeof f.lake!=='string'||!f.lake||
   !Number.isFinite(f.x)||!Number.isFinite(f.y))return null;
  return {id:JSON.stringify([c.sessionEpoch,c.cid,c.scope,c.generation,c.visit,f.lake,f.x,f.y]),
   scope:c.scope,cid:c.cid,generation:c.generation,lake:f.lake,x:f.x,y:f.y};
 }
 function sweep(t){
  for(const [id,until] of closed)if(until<=t)closed.delete(id);
 }
 function drop(){
  if(!offer)return;
  const t=now(),id=offer.id;offer=null;sweep(t);
  if(closed.size>=MAX_CLOSED){blockedUntil=t+MAX_TTL;closed.clear()}
  closed.set(id,t+MAX_TTL);
 }
 function invalidate(){pending=null;drop()}
 function beginRead(){
  const binding=pin(),time=now();
  if(offer&&(!binding||binding.id!==offer.bind.id||time>=offer.until))invalidate();
  pending=binding?{ticket:Symbol(),binding,time}:null;
  return pending?.ticket??null;
 }
 function accept(ticket,projection){
  if(!pending||pending.ticket!==ticket)return false;
  const request=pending;pending=null;
  const binding=pin(),t=now();
  if(!binding||binding.id!==request.binding.id){invalidate();return false}
  const p=projection?.practiceOffer,id=p?.offerId,ttl=p?.expiresInMs;
  const finite=Number.isSafeInteger(ttl)&&ttl>0&&ttl<=MAX_TTL;
  sweep(t);
  if(t<blockedUntil||typeof id!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(id)||!finite||
     t>=request.time+ttl||closed.has(id)){drop();return false}
  if(offer?.id===id){
   if(offer.bind.id!==binding.id||offer.until<=t){drop();return false}
   // A second GET can't extend the expiry of an existing invitation.
   offer.until=Math.min(offer.until,request.time+ttl);
   return true;
  }
  drop();
  if(t<blockedUntil)return false;
  const next={id,bind:binding,until:request.time+ttl};
  next.view=Object.freeze({enabled:true,offerId:id,scope:binding.scope,cid:binding.cid,generation:binding.generation,
   lake:binding.lake,x:binding.x,y:binding.y,
   open(){
    // Capture the exact invitation that was displayed, not a replacement
    // returned by a later GET between contact and acceptance.
    if(offer!==next||!current())return false;
    invalidate();
    return consume({action:'open',offerId:id});
   }});
  offer=next;
  return true;
 }
 function current(){
  if(offer&&(now()>=offer.until||pin()?.id!==offer.bind.id))invalidate();
  return offer?.view??null;
 }
 return Object.freeze({beginRead,accept,current,invalidate});
}
