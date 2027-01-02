// Internal common read of an original current POP event receipt; this is
// not a queue, ledger, event issuer or new population owner.
import {readFormalPopMember,formalPopDurableAuthority} from '../society/world63-pop-formal-durable.mjs';
export const npcPopScopeKeys=['epochId','epochAt','ordinal','cid','generation','populationReference','worldVersion','worldMs'];
export const npcEventKeys=['eventId','actorKey','domain','trigger','epochId','worldVersion','worldMs','revision'];
export const npcKey=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
export const npcNat=x=>Number.isSafeInteger(x)&&x>=0;
export const npcSame=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]);
export const validNpcScope=q=>npcKey(q?.epochId)&&npcNat(q.epochAt)&&npcNat(q.ordinal)&&q.ordinal>=1&&q.ordinal<=25000000&&npcKey(q.cid)&&q.generation===1&&npcKey(q.populationReference)&&npcNat(q.worldVersion)&&npcNat(q.worldMs);
export function validNpcCheckpoint(x,e){
 return x?.committed===true&&npcSame(x,e,npcEventKeys)&&npcKey(x.ownerReceipt)&&validNpcScope(x.q)&&x.q.cid===e.actorKey&&npcSame(x.q,e,['epochId','worldVersion','worldMs'])&&
  npcNat(x.processedRevision)&&npcNat(x.cooldownUntilWorldMs)&&npcNat(x.memberRevision)&&x.memberRevision>=2&&npcKey(x.memberEventRequestId)&&npcKey(x.candidateScopeVersion)&&npcKey(x.regionId);
}
export async function readCurrentNpcPopEvent(db,x){
 const [member,eventReceipt]=await Promise.all([readFormalPopMember(db,x.q,formalPopDurableAuthority),
  db.prepare('SELECT e.request_id,e.revision,e.world_ms FROM society_pop_events e JOIN society_pop_members m ON m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at AND m.ordinal=e.ordinal AND m.last_request=e.request_id AND m.revision=e.revision AND m.state_hash=e.next_state_hash AND m.last_world_ms=e.world_ms WHERE e.epoch_id=? AND e.epoch_at=? AND e.ordinal=? AND e.request_id=?').bind(x.q.epochId,x.q.epochAt,x.q.ordinal,x.memberEventRequestId).first()]);
 if(eventReceipt?.request_id!==x.memberEventRequestId||eventReceipt.revision!==x.memberRevision||!npcNat(eventReceipt.world_ms)||eventReceipt.world_ms>x.q.worldMs||
    member?.materialized!==true||member.sourceKind!=='generated-npc'||member.registeredCid!==x.q.cid||member.registeredGeneration!==1||member.populationReference!==x.q.populationReference||
    member.current?.lifeState!=='active'||member.overlayRevision!==x.memberRevision||!npcNat(member.current.age)||member.current.age<18||member.current.age>130)return null;
 return member;
}

// Cooperatively prevent subsequent original SQL calls on a cancelled route.
// In-flight external reads may settle; the caller suppresses their result.
export function npcAbortableReadDb(db,signal){
 if(!signal)return db;
 return new Proxy(db,{get(target,key){const value=Reflect.get(target,key,target);return typeof value==='function'?function(...args){if(signal.aborted)throw Error('original owner read cancelled');return value.apply(target,args)}:value}});
}
