// One existing event owner's *bounded read burst* across four domains. All
// actual source adapters remain the existing independent owner readers; no
// durable queue, event acknowledgement, hiring, purchase, lease or travel.
import {coalesceNpcChoiceEvents,npcChoiceReviewAuthority} from './xl-choice-01-npc-bridge.mjs';
import {reviewOriginalNpcJobEvents,npcOriginalJobReadAuthority} from './xl-choice-01-npc-job-owner.mjs';
import {reviewOriginalNpcRentEvents,npcOriginalRentReadAuthority} from './xl-choice-01-npc-rent-owner.mjs';
import {reviewOriginalNpcShoppingEvents,npcOriginalShoppingReadAuthority} from './xl-choice-01-npc-shopping-owner.mjs';
import {reviewOriginalNpcTransportEvents,npcOriginalTransportReadAuthority} from './xl-choice-01-npc-transport-owner.mjs';
export const npcMixedOwnerReadAuthority=Symbol('existing mixed event owner read only');
const adapters={jobs:[reviewOriginalNpcJobEvents,npcOriginalJobReadAuthority],housing:[reviewOriginalNpcRentEvents,npcOriginalRentReadAuthority],shopping:[reviewOriginalNpcShoppingEvents,npcOriginalShoppingReadAuthority],transport:[reviewOriginalNpcTransportEvents,npcOriginalTransportReadAuthority]};
const closed=(e,status)=>({eventId:e.eventId,domain:e.domain,status,authorizesWrite:false,authorizesEmployment:false,authorizesDebit:false});
const validSignal=s=>s==null||typeof s.aborted==='boolean'&&typeof s.addEventListener==='function'&&typeof s.removeEventListener==='function';
async function readDomain(domain,events,dependencies,signal){
 if(!validSignal(signal))return events.map(e=>closed(e,'domain-owner-unavailable'));
 if(signal?.aborted)return events.map(e=>closed(e,'domain-review-cancelled'));
 const [read,authority]=adapters[domain];
 // Cooperatively stop a bounded in-flight domain on its own abort; other
 // domains continue. If an external read ignores cancellation, suppress
 // its late result, with no subsequent owner reads after a checked abort.
 let cancel=null,listener;
 const abort=signal?new Promise(resolve=>{listener=()=>resolve(null);signal.addEventListener('abort',listener,{once:true})}):null;
 try{
  const source=Promise.resolve().then(()=>read(events,{...dependencies,signal,alreadyCoalesced:true},authority)).catch(()=>null);
  cancel=abort?await Promise.race([source,abort]):await source;
  if(signal?.aborted)return events.map(e=>closed(e,'domain-review-cancelled'));
  if(!cancel?.ok||cancel.writes!==0||cancel.notEventAcknowledgement!==true||!Array.isArray(cancel.outcomes)||cancel.outcomes.length!==events.length||
     new Set(cancel.outcomes.map(o=>o.eventId)).size!==events.length||cancel.outcomes.some(o=>o.authorizesWrite!==false||o.authorizesDebit!==false||o.authorizesEmployment!==false||!events.some(e=>e.eventId===o.eventId)))return events.map(e=>closed(e,'domain-owner-unavailable'));
  return cancel.outcomes.map(o=>({...o,domain}));
 }finally{if(listener)signal.removeEventListener('abort',listener)}
}
export async function reviewMixedNpcChoiceBurst(events,{domains={},signals={}}={},authority){
 if(authority!==npcMixedOwnerReadAuthority||!domains||typeof domains!=='object'||!signals||typeof signals!=='object')return {ok:false,code:'mixed-owner-required',outcomes:[],writes:0,notEventAcknowledgement:true};
 const packed=coalesceNpcChoiceEvents(events,npcChoiceReviewAuthority);
 if(!packed.ok)return packed;
 const {selected,...counts}=packed,groups=new Map();
 for(const e of selected){const rows=groups.get(e.domain)??[];rows.push(e);groups.set(e.domain,rows)}
 // At most four concurrently active domain groups, globally <=32 distinct
 // actor/domain pairs from the same one-time burst before any owner reads.
 const outcomes=(await Promise.all([...groups].map(async([domain,rows])=>{try{return await readDomain(domain,rows,domains[domain],signals[domain])}catch{return rows.map(e=>closed(e,'domain-owner-unavailable'))}}))).flat();
 const order=new Map(selected.map((e,i)=>[e.eventId,i]));outcomes.sort((a,b)=>order.get(a.eventId)-order.get(b.eventId));
 for(let i=0;i<outcomes.length;i++)if(signals[outcomes[i].domain]?.aborted)outcomes[i]=closed(outcomes[i],'domain-review-cancelled');
 return {...counts,ok:true,outcomes,domainCounts:Object.fromEntries([...groups].map(([d,rows])=>[d,rows.length])),writes:0,notEventAcknowledgement:true};
}
