import {choiceReadAuthority} from './xl-choice-01-core.mjs';
// An adapter for the existing POP event owner and existing job/rental/family
// controllers. No polling, clock, new ledger, actor creation, event ack, durable
// cooldown update, application or debit. Caller chooses when to enqueue events.
export const npcChoiceReviewAuthority=Symbol('existing NPC event/decision owner');
const triggers=new Set(['need-changed','price-changed','stock-changed','unemployed','housing-right-changed','route-changed']);
const domains=new Set(['shopping','jobs','housing','transport']);
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),b=>b.toString(16).padStart(2,'0')).join('');
const valid=e=>key(e?.eventId)&&key(e.actorKey)&&domains.has(e.domain)&&triggers.has(e.trigger)&&key(e.epochId)&&nat(e.worldVersion)&&nat(e.worldMs)&&nat(e.revision)&&e.revision>0;
const match=(e,p)=>['eventId','actorKey','domain','trigger','epochId','worldVersion','worldMs','revision'].every(k=>e[k]===p?.[k]);
const result=(e,status,extra={})=>({eventId:e.eventId,status,...extra,authorizesWrite:false,authorizesEmployment:false,authorizesDebit:false});
export async function reviewNpcChoiceBatch(events,{readOwnedDecision,createAuthorizedReader,signal}={},authority){
 if(authority!==npcChoiceReviewAuthority||typeof readOwnedDecision!=='function'||typeof createAuthorizedReader!=='function'||
    !Array.isArray(events)||events.length>32||events.some(e=>!valid(e))||
    new Set(events.map(e=>e.eventId)).size!==events.length||
    new Set(events.map(e=>JSON.stringify([e.epochId,e.actorKey,e.domain]))).size!==events.length)
   return {ok:false,code:'invalid-or-uncoalesced-bounded-owner-batch',outcomes:[],writes:0};
 const outcomes=[];
 for(const e of events){
  if(signal?.aborted){outcomes.push(result(e,'owner-review-cancelled'));continue}
  try{
   const p=await readOwnedDecision(e,{signal});
   if(signal?.aborted){outcomes.push(result(e,'owner-review-cancelled'));continue}
   if(!match(e,p)||p.ownerVerified!==true||p.roleKind!=='npc'||!key(p.ownerReceipt)||!nat(p.processedRevision)||
      !nat(p.cooldownUntilWorldMs)||!key(p.regionId)||!key(p.query)||!p.preferences||!p.filters){
    outcomes.push(result(e,'unverified-owner-state'));continue;
   }
   if(p.processedRevision>=e.revision){outcomes.push(result(e,'already-processed-by-owner'));continue}
   if(p.cooldownUntilWorldMs>e.worldMs){outcomes.push(result(e,'cooldown-active'));continue}
   if(p.needActive!==true){outcomes.push(result(e,'no-verified-active-need'));continue}
   // The owner supplies a reader bound to this NPC; never cache personal options.
   const r=await createAuthorizedReader(p,{signal});
   if(signal?.aborted){outcomes.push(result(e,'owner-review-cancelled'));continue}
   if(typeof r?.search!=='function'){outcomes.push(result(e,'source-unavailable'));continue}
   const scope={epochId:e.epochId,worldVersion:e.worldVersion,worldMs:e.worldMs,regionId:p.regionId,...(key(p.actorScope)?{actorScope:p.actorScope}:{})};
   const s=await r.search({domain:e.domain,scope,query:p.query,preferences:p.preferences,filters:p.filters,limit:100,signal},choiceReadAuthority);
   if(signal?.aborted){outcomes.push(result(e,'owner-review-cancelled'));continue}
   // A bounded exact scope, not arbitrary first page. Never manufacture a
   // choice when source cannot certify complete or the best is unknown.
   if(s?.ok!==true||s.complete!==true||s.nextCursor!==null||s.uncertainFilterCount>0){outcomes.push(result(e,'incomplete-bounded-candidate-scope'));continue}
   const available=s.options.filter(o=>o.availability==='available'&&o.score!==null);
   if(!available.length){outcomes.push(result(e,'no-verified-choice'));continue}
   const best=Math.max(...available.map(o=>o.score));
   const ties=available.filter(o=>o.score===best);
   const keyed=await Promise.all(ties.map(async o=>({o,tie:await hash([e.epochId,e.actorKey,e.domain,e.revision,o.id])})));
   keyed.sort((a,b)=>a.tie<b.tie?-1:a.tie>b.tie?1:0);
   const selected=keyed[0].o;
   // Recheck the unchanged event/need checkpoint and do not propose on a
   // concurrent owner decision, cooldown, preference or region change.
   const current=await readOwnedDecision(e,{signal});
   if(signal?.aborted){outcomes.push(result(e,'owner-review-cancelled'));continue}
   if(!match(e,current)||current.ownerVerified!==true||current.ownerReceipt!==p.ownerReceipt||
      JSON.stringify(current)!==JSON.stringify(p)){
    outcomes.push(result(e,'owner-state-changed'));continue;
   }
   outcomes.push(result(e,'proposal-only',{optionId:selected.id,optionVersion:selected.version,ownerReceipt:p.ownerReceipt,
      proposedEventRevision:e.revision,requiresOriginalOwnerConfirmation:true}));
  }catch{outcomes.push(result(e,signal?.aborted?'owner-review-cancelled':'owner-source-unavailable'))}
 }
 return {ok:true,outcomes:signal?.aborted?events.map(e=>result(e,'owner-review-cancelled')):outcomes,writes:0,notEventAcknowledgement:true};
}

// The existing event owner can hand over a short burst of repeated change
// notifications. Collapse exact duplicates and superseded revisions before
// any owner/candidate reads; no durable queue, time tick or acknowledgement.
export function coalesceNpcChoiceEvents(events,authority){
 const deny=code=>({ok:false,code,outcomes:[],writes:0,notEventAcknowledgement:true});
 if(authority!==npcChoiceReviewAuthority||!Array.isArray(events)||events.length<1||events.length>1024||events.some(e=>!valid(e)))return deny('invalid-bounded-owner-event-burst');
 const byEvent=new Map(),byActor=new Map();
 for(const e of events){
  // Only the declared existing event envelope is compared. Additional
  // owner data must be recovered via readOwnedDecision, not event payload.
  const exact=Object.fromEntries(['eventId','actorKey','domain','trigger','epochId','worldVersion','worldMs','revision'].map(k=>[k,e[k]]));
  const previous=byEvent.get(e.eventId);
  if(previous){if(!match(previous,e))return deny('conflicting-owner-event-id');continue}
  byEvent.set(e.eventId,exact);
  const k=JSON.stringify([e.epochId,e.actorKey,e.domain]),rows=byActor.get(k)??new Map(),old=rows.get(e.revision);
  if(old&&!match(old,e))return deny('conflicting-owner-event-revision');
  rows.set(e.revision,exact);byActor.set(k,rows);
  if(byActor.size>32)return deny('too-many-owner-actor-domains');
 }
 const selected=[];
 for(const rows of byActor.values()){
  const sorted=[...rows.values()].sort((a,b)=>a.revision-b.revision);
  for(let i=1;i<sorted.length;i++){if(sorted[i].worldVersion<sorted[i-1].worldVersion||sorted[i].worldMs<sorted[i-1].worldMs)return deny('owner-event-clock-or-revision-regressed')}
  selected.push(sorted.at(-1));
 }
 selected.sort((a,b)=>a.eventId<b.eventId?-1:a.eventId>b.eventId?1:0);
 return {ok:true,selected,inputEventCount:events.length,distinctEventCount:byEvent.size,coalescedActorDomainCount:selected.length,supersededOrDuplicateCount:events.length-selected.length};
}
export async function reviewCoalescedNpcChoiceBatch(events,dependencies,authority){
 const packed=coalesceNpcChoiceEvents(events,authority);if(!packed.ok)return packed;
 const {selected,...counts}=packed,result=await reviewNpcChoiceBatch(selected,dependencies,authority);return {...counts,...result};
}
