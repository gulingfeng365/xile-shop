import {shiftMs} from '../../../site/city2d-jobs.js';
import {projectRelationship} from '../mind/relationship.mjs';
// Stored inside the existing world snapshot, with its receipt in the same batch.
// This is a bounded private relay, not the canonical bank or public news archive.
const MAX_EVENTS=512,MAX_DEPTH=8;
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const id=s=>typeof s==='string'&&s.length>0&&s.length<=160&&!/[\u0000-\u001f]/.test(s);
const reunionKinds=['appointment.scheduled','appointment.kept','appointment.cancelled'];
const sourceFor=(actor,receipt)=>JSON.stringify([actor,receipt]);

function payload(kind,data) {
 if(kind==='item.purchased'&&integer(data?.firm)&&integer(data?.sector)&&integer(data?.amountMinor)&&data.amountMinor>0)
  return {firm:data.firm,sector:data.sector,amountMinor:data.amountMinor};
 if(kind==='stall.purchased'&&integer(data?.stallNo)&&integer(data?.sector)&&integer(data?.amountMinor)&&data.amountMinor>0)
  return {stallNo:data.stallNo,sector:data.sector,amountMinor:data.amountMinor};
 if(kind==='resale.purchased'&&integer(data?.sale)&&integer(data?.item)&&integer(data?.amountMinor)&&data.amountMinor>0)
  return {sale:data.sale,item:data.item,amountMinor:data.amountMinor};
 if(kind==='neighbor.helped'&&integer(data?.resident)&&
    ['garden','school','meal','resume','errand','clinic'].includes(data.task))
  return {resident:data.resident,task:data.task};
 if(kind==='neighbor.mealShared'&&integer(data?.resident)) return {resident:data.resident};
 if(['gift.received','item.borrowed','item.returned'].includes(kind)&&integer(data?.item)) return {item:data.item};
 if(reunionKinds.includes(kind)&&id(data?.resident)&&integer(data?.at)&&data.at>0)
  return {resident:data.resident,at:data.at};
 if(kind==='school.graduated'&&integer(data?.school)) return {school:data.school};
 if(kind==='life.succeeded'&&integer(data?.fromGeneration)&&data.fromGeneration>0&&
    integer(data?.generation)&&data.generation===data.fromGeneration+1&&['new','relative'].includes(data.method))
  return {fromGeneration:data.fromGeneration,generation:data.generation,method:data.method};
 if(kind==='organization.founded'&&integer(data?.firm)&&integer(data?.city)&&integer(data?.sector)&&
    integer(data?.capitalMinor)&&data.capitalMinor>0)
  return {firm:data.firm,city:data.city,sector:data.sector,capitalMinor:data.capitalMinor};
 if(kind==='job.started'&&integer(data?.firm)&&integer(data?.role))
  return {firm:data.firm,role:data.role};
 if(kind==='work.paid'&&integer(data?.firm)&&integer(data?.role)&&integer(data?.amountMinor)&&data.amountMinor>0&&
    (data.settlement===undefined||data.settlement==='early'))
  return {firm:data.firm,role:data.role,amountMinor:data.amountMinor,...(data.settlement?{settlement:data.settlement}:{})};
 if(kind==='job.left'&&integer(data?.firm)&&integer(data?.role)){
  const {firm,role,finalWageMinor,settlement}=data;
  if(finalWageMinor===undefined&&settlement===undefined)return {firm,role};
  if(integer(finalWageMinor)&&finalWageMinor>0&&['early','full'].includes(settlement))
   return {firm,role,finalWageMinor,settlement};
 }
 throw new Error('world event payload invalid');
}

export function appendWorldEvent(state,{kind,actor,receipt,worldMs,data,parentId=null,archivedParent=null}) {
 if(!id(actor)||!id(receipt)||!integer(worldMs)) throw new Error('world event identity invalid');
 const body=payload(kind,data),source=sourceFor(actor,receipt);
 const stream=state.worldEventRelay??{schema:1,events:[]};
 if(stream.schema!==1||!Array.isArray(stream.events)||stream.events.length>MAX_EVENTS)
  throw new Error('world event relay invalid');
 const existing=stream.events.find(e=>e.source===source);
 if(existing) {
  if(existing.kind!==kind||existing.worldMs!==worldMs||existing.parentId!==parentId||
     JSON.stringify(existing.data)!==JSON.stringify(body)) throw new Error('world event source conflict');
  return existing;
 }
 if(stream.events.length>=MAX_EVENTS) throw new Error('world event relay requires archiving');
 const tail=stream.events.at(-1),archivedThrough=stream.archivedThrough??0,archiveWorldMs=stream.archiveWorldMs??0;
 if(!integer(archivedThrough)||!integer(archiveWorldMs)||
    (tail&&(!integer(tail.sequence)||tail.sequence<archivedThrough+1))||
    worldMs<Math.max(tail?.worldMs??0,archiveWorldMs)) throw new Error('world event clock rollback');
 const parent=parentId===null?null:stream.events.find(e=>e.id===parentId&&e.actor===actor)??
  (archivedParent?.id===parentId&&archivedParent.actor===actor&&integer(archivedParent.sequence)&&
   archivedParent.sequence<=archivedThrough&&archivedParent.worldMs<=worldMs?archivedParent:null);
 if(parentId!==null&&(!parent||!integer(parent.depth)||parent.depth>=MAX_DEPTH))
  throw new Error('world event parent missing or depth exceeded');
 const sequence=(tail?.sequence??archivedThrough)+1;
 if(!integer(sequence)) throw new Error('world event sequence exhausted');
 const event={id:'world-event-'+sequence,sequence,kind,actor,source,worldMs,parentId,depth:parent?parent.depth+1:0,
  confidence:'confirmed',visibility:'participant',data:body};
 state.worldEventRelay={...stream,schema:1,events:[...stream.events,event]};
 return event;
}

// Caller must have resolved the principal from the existing authenticated session.
export function readParticipantEvents(state,authenticatedActor,{after=0,limit=32}={}) {
 if(!id(authenticatedActor)||!integer(after)||!integer(limit)||limit<1||limit>64) return [];
 return (state.worldEventRelay?.events??[]).filter(e=>e.actor===authenticatedActor&&e.sequence>after)
   .slice(0,limit).map(({id,sequence,kind,worldMs,parentId,confidence,data})=>
    ({id,sequence,kind,worldMs,parentId,confidence,data:{...data}}));
}

// Compact read model for the existing contacts panel. Cold entries have
// already been actor-filtered and bounded to the same world's archive cursor.
export function recentAppointmentOutcomes(state,authenticatedActor,archived=[]) {
 if(!id(authenticatedActor))return [];
 const result=[],events=[...archived,...(state.worldEventRelay?.events??[])];
 for(let i=events.length-1;i>=0&&result.length<5;i--){
  const e=events[i];
  if(e.actor!==authenticatedActor||!['appointment.kept','appointment.cancelled'].includes(e.kind))continue;
  const {resident,at}=e.data;
  const name=state.people[authenticatedActor]?.streetBonds?.[resident]?.name;
  if(typeof name!=='string'||!name||!integer(at)||at>8640000000000000)continue;
  result.push({name,at,status:e.kind==='appointment.kept'?'kept':'cancelled'});
 }
 return result;
}

// Privacy is account-scoped through the caller's authenticated session and
// contains only confirmed transitions, not names, cause or estate details.
export async function readRecentLineage(db,state,actor){
 if(!id(actor))return [];
 const cap=6,relay=state.worldEventRelay,out=[];
 const push=e=>{
  if(e?.actor!==actor||e.kind!=='life.succeeded'||!integer(e.worldMs)||e.worldMs>8640000000000000)return;
  const {fromGeneration,generation,method}=payload(e.kind,e.data);
  out.push({fromGeneration,generation,method,worldMs:e.worldMs});
 };
 for(let i=(relay?.events?.length??0)-1;i>=0&&out.length<cap;i--)push(relay.events[i]);
 const last=relay?.archivedThrough??0;
 if(integer(last)&&last>0&&out.length<cap){
  const rows=await db.prepare(`SELECT body FROM freedom_event_archive
    WHERE actor=? AND sequence<=? AND json_extract(body,'$.kind')='life.succeeded'
    ORDER BY sequence DESC LIMIT ?`).bind(actor,last,cap-out.length).all();
  for(const {body} of rows.results)push(JSON.parse(body));
 }
 return out;
}
export function recordSocietyReceipt(state,{actor,command,delta,worldMs,previousJob,previousWork,previousAppointment,archivedAppointment,resale,acceptedGift,previousDiplomas,previousFirmCount,previousLoan,archivedLoan,previousLife}) {
 const base={actor,receipt:command.request,worldMs};
 if(command.type==='shop'&&delta<0) {
  const f=state.firms[command.firm];
  if(f) return appendWorldEvent(state,{...base,kind:'item.purchased',
   data:{firm:command.firm,sector:f.sector,amountMinor:-delta}});
 }
 if(command.type==='stall'&&command.op==='buy'&&delta<0) {
  const stall=Object.values(state.people).find(p=>p.stall?.number===command.number)?.stall;
  if(stall) return appendWorldEvent(state,{...base,kind:'stall.purchased',
   data:{stallNo:stall.number,sector:stall.item,amountMinor:-delta}});
 }
 if(command.type==='purchase'&&delta<0&&resale)
  return appendWorldEvent(state,{...base,kind:'resale.purchased',data:{...resale,amountMinor:-delta}});
 if(command.type==='helpNeighbor'){
  const event=appendWorldEvent(state,{...base,kind:'neighbor.helped',
   data:{resident:command.resident,task:command.kind}});
  const person=state.people[actor],contact='civic-'+event.data.resident;
  // The successful domain action has already resolved the real neighbor and
  // changed their state. Use the existing world identifiers and canonical receipt.
  const relationships=person.verifiedNeighborRelationships??={};
  relationships[contact]=projectRelationship(relationships[contact],{
   eventId:event.id,from:contact,to:actor,worldMs,kind:'verifiedHelp'});
  return event;
 }
 // A shared meal is not a request completed for the neighbor. Log the
 // inventory-backed act without fabricating a debt or replacing earlier help.
 if(command.type==='shareMeal')
  return appendWorldEvent(state,{...base,kind:'neighbor.mealShared',data:{resident:command.resident}});
 // Only the authenticated recipient can close a gift. The item is read
 // from their persisted offer before settlement, never from the posted body.
 if(command.type==='social'&&command.op==='giftAccept')
  return appendWorldEvent(state,{...base,kind:'gift.received',data:{item:acceptedGift}});
 // Only the authenticated borrower gets a private history. The physical
 // escrow is authoritative; the client cannot choose an item or parent event.
 if(command.type==='social'&&command.op==='loanAccept'){
  const held=state.people[actor]?.loanCustody;
  if(held?.key!==command.key||!integer(held?.item))throw new Error('loan acceptance receipt mismatch');
  const event=appendWorldEvent(state,{...base,kind:'item.borrowed',data:{item:held.item}});
  held.eventSequence=event.sequence;
  return event;
 }
 if(command.type==='social'&&command.op==='loanReturn'){
  if(previousLoan?.key!==command.key||!integer(previousLoan?.item)||state.people[actor]?.loanCustody)
   throw new Error('loan return receipt mismatch');
  const seq=previousLoan.eventSequence;
  const matches=e=>e?.actor===actor&&e.sequence===seq&&e.kind==='item.borrowed'&&e.data?.item===previousLoan.item;
  const parent=integer(seq)?state.worldEventRelay?.events?.find(matches)??(matches(archivedLoan)?archivedLoan:null):null;
  if(integer(seq)&&!parent)throw new Error('loan event parent missing');
  return appendWorldEvent(state,{...base,kind:'item.returned',data:{item:previousLoan.item},
   parentId:parent?.id??null,archivedParent:archivedLoan});
 }
 // Reuse the real appointment on the player's social bond and world clock.
 // A private follow-up can link to either store. A cold parent must be
 // resolved from an actual archived scheduling event by the Worker first.
 if(command.type==='outing'&&(command.op==='cancelReunion'||command.op==='topic'&&[4,5].includes(command.index))){
  const resident=command.resident,nowAt=state.people[actor]?.streetBonds?.[resident]?.appointment;
  if(command.op==='topic'&&command.index===4&&previousAppointment===undefined&&integer(nowAt)&&nowAt>worldMs)
   return appendWorldEvent(state,{...base,kind:'appointment.scheduled',data:{resident,at:nowAt}});
  if(integer(previousAppointment)&&previousAppointment>0&&nowAt===undefined){
   const parent=state.worldEventRelay?.events?.findLast(e=>e.actor===actor&&e.kind==='appointment.scheduled'&&
    e.data.resident===resident&&e.data.at===previousAppointment)??archivedAppointment;
   const event=appendWorldEvent(state,{...base,
    kind:command.op==='cancelReunion'?'appointment.cancelled':'appointment.kept',
    data:{resident,at:previousAppointment},parentId:parent?.id??null,archivedParent:archivedAppointment});
   if(event.kind==='appointment.kept'){
    const directed=state.people[actor].verifiedNeighborRelationships??={};
    directed[resident]=projectRelationship(directed[resident],{
     eventId:event.id,from:resident,to:actor,worldMs,kind:'keptCommitment'});
   }
   return event;
  }
 }
 // Only publish the new diploma's school ID to the participant's private
 // relay. An unsuccessful exam or promotion after a diploma earned earlier
 // must not generate a new graduation; grades and children's records stay put.
 if(command.type==='school'&&command.op==='answer'&&command.person==='self'&&integer(previousDiplomas)){
  const diplomas=state.people[actor]?.students?.self?.diplomas;
  if(diplomas?.length===previousDiplomas+1)
   return appendWorldEvent(state,{...base,kind:'school.graduated',data:{school:diplomas[previousDiplomas].school}});
 }
 if(command.type==='continueLife'){
  const p=state.people[actor],generation=p?.generation;
  if(previousLife?.stage!=='dead'||previousLife.number!==command.number||
     !integer(previousLife.generation)||generation!==previousLife.generation+1||p.incident||delta!==0)
   throw new Error('character succession receipt mismatch');
  return appendWorldEvent(state,{...base,kind:'life.succeeded',
   data:{fromGeneration:previousLife.generation,generation,method:command.heir==='new'?'new':'relative'}});
 }
 // The existing owner transaction appends one authoritative company. Do not
 // treat the capital transfer from the owner's account as a purchase.
 if(command.type==='found'&&delta<0&&integer(previousFirmCount)){
  const f=state.firms[previousFirmCount];
  if(state.firms.length!==previousFirmCount+1||f?.owner!==actor||f.cash!==-delta)
   throw new Error('organization funding receipt mismatch');
  return appendWorldEvent(state,{...base,kind:'organization.founded',
   data:{firm:previousFirmCount,city:f.city,sector:f.sector,capitalMinor:-delta}});
 }
 if(command.type==='apply') {
  const p=state.people[actor];
  if(p?.firm===command.firm&&p.role===command.role)
   return appendWorldEvent(state,{...base,kind:'job.started',data:{firm:p.firm,role:p.role}});
 }
 // 'duty' only reserves wages. The completed shift becomes income
 // on the existing bank settlement, in the same transaction as its receipt.
 if(['pay','cancel'].includes(command.type)&&delta>0){
  const early=command.type==='cancel', {done,escrow,elapsed}=previousWork??{};
  const settled=early?Math.floor(escrow*elapsed/shiftMs):escrow;
  if(!done||!integer(escrow)||!integer(elapsed)||elapsed>shiftMs||settled!==delta||state.people[actor]?.work!==null)
   throw new Error('wage settlement receipt mismatch');
  return appendWorldEvent(state,{...base,kind:'work.paid',
   data:{...previousJob,amountMinor:delta,...(early?{settlement:'early'}:{})}});
 }
 if(command.type==='quit'&&integer(previousJob?.firm)&&integer(previousJob?.role)) {
  const p=state.people[actor];
  if(p?.firm!==null||p.role!==null||p.work!==null||state.firms[previousJob.firm]?.staff?.includes(actor))
   throw new Error('job separation receipt mismatch');
  if(command.settle!==true) return appendWorldEvent(state,{...base,kind:'job.left',data:previousJob});
  const {done,escrow,elapsed}=previousWork??{};
  if(!done||!integer(escrow)||!integer(elapsed)||elapsed>shiftMs||delta!==Math.floor(escrow*elapsed/shiftMs))
   throw new Error('job separation wage mismatch');
  return appendWorldEvent(state,{...base,kind:'job.left',data:delta>0?{
   ...previousJob,finalWageMinor:delta,settlement:elapsed===shiftMs?'full':'early'
  }:previousJob});
 }
 return null;
}
