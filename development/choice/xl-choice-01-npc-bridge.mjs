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
export async function reviewNpcChoiceBatch(events,{readOwnedDecision,createAuthorizedReader}={},authority){
 if(authority!==npcChoiceReviewAuthority||typeof readOwnedDecision!=='function'||typeof createAuthorizedReader!=='function'||
    !Array.isArray(events)||events.length>32||events.some(e=>!valid(e))||
    new Set(events.map(e=>e.eventId)).size!==events.length||
    new Set(events.map(e=>JSON.stringify([e.epochId,e.actorKey,e.domain]))).size!==events.length)
   return {ok:false,code:'invalid-or-uncoalesced-bounded-owner-batch',outcomes:[],writes:0};
 const outcomes=[];
 for(const e of events){
  try{
   const p=await readOwnedDecision(e);
   if(!match(e,p)||p.ownerVerified!==true||p.roleKind!=='npc'||!key(p.ownerReceipt)||!nat(p.processedRevision)||
      !nat(p.cooldownUntilWorldMs)||!key(p.regionId)||!key(p.query)||!p.preferences||!p.filters){
    outcomes.push(result(e,'unverified-owner-state'));continue;
   }
   if(p.processedRevision>=e.revision){outcomes.push(result(e,'already-processed-by-owner'));continue}
   if(p.cooldownUntilWorldMs>e.worldMs){outcomes.push(result(e,'cooldown-active'));continue}
   if(p.needActive!==true){outcomes.push(result(e,'no-verified-active-need'));continue}
   // The owner supplies a reader bound to this NPC; never cache personal options.
   const r=await createAuthorizedReader(p);
   if(typeof r?.search!=='function'){outcomes.push(result(e,'source-unavailable'));continue}
   const scope={epochId:e.epochId,worldVersion:e.worldVersion,worldMs:e.worldMs,regionId:p.regionId};
   const s=await r.search({domain:e.domain,scope,query:p.query,preferences:p.preferences,filters:p.filters,limit:100},choiceReadAuthority);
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
   const current=await readOwnedDecision(e);
   if(!match(e,current)||current.ownerVerified!==true||current.ownerReceipt!==p.ownerReceipt||
      JSON.stringify(current)!==JSON.stringify(p)){
    outcomes.push(result(e,'owner-state-changed'));continue;
   }
   outcomes.push(result(e,'proposal-only',{optionId:selected.id,optionVersion:selected.version,ownerReceipt:p.ownerReceipt,
      proposedEventRevision:e.revision,requiresOriginalOwnerConfirmation:true}));
  }catch{outcomes.push(result(e,'owner-source-unavailable'))}
 }
 return {ok:true,outcomes,writes:0,notEventAcknowledgement:true};
}
