// Read-only same NPC bridge + original isolated NPC rent planner. Never
// settles a lease, changes a household/account, or creates an event.
import {planAutonomousNpcRent,autonomousNpcRentPlanningAuthority} from '../society/world63-autonomous-npc-rent-planning.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
import {npcChoiceReviewAuthority,reviewCoalescedNpcChoiceBatch,reviewNpcChoiceBatch} from './xl-choice-01-npc-bridge.mjs';
import {npcPopScopeKeys as scopeKeys,npcKey as key,npcNat as nat,npcSame as same,validNpcCheckpoint,readCurrentNpcPopEvent,npcAbortableReadDb} from './xl-choice-01-npc-pop-event.mjs';
import catalogue from '../society/housing-supply/housing-supply-catalogue.json' with {type:'json'};
export const npcOriginalRentReadAuthority=Symbol('existing original isolated rental and event read owners');
const pref=x=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length>0&&Object.entries(x).every(([k,v])=>['totalCost','bedCapacity'].includes(k)&&nat(v)&&v<=100)&&Object.values(x).some(v=>v>0);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const denied=new Set(['preserve-existing-native-right','insufficient-verified-beds','rent-exceeds-planning-affordability','insufficient-verified-available-balance']);
const planScope=['epochId','epochAt','worldVersion','tick'];
export async function reviewOriginalNpcRentEvents(events,{db,readOwnedEvent,readRentNeed,readCandidateScope,signal,alreadyCoalesced=false}={},authority){
 if(authority!==npcOriginalRentReadAuthority||!db?.prepare||[readOwnedEvent,readRentNeed,readCandidateScope].some(f=>typeof f!=='function')||!Array.isArray(events)||events.some(e=>e?.domain!=='housing'))return {ok:false,code:'original-npc-rent-read-owners-required',outcomes:[],writes:0};
 db=npcAbortableReadDb(db,signal);
 const readOwnedDecision=async e=>{
  if(signal?.aborted)return null;
  const x=await readOwnedEvent(e,{signal});if(signal?.aborted)return null;
  if(!validNpcCheckpoint(x,e)||!pref(x.preferences)||!nat(x.city)||!catalogue.cities[x.city]||!nat(x.tick))return null;
  const [member,need]=await Promise.all([readCurrentNpcPopEvent(db,x),readRentNeed(x.q,{signal})]);
  if(signal?.aborted||!member||need?.committed!==true||need.source!=='isolated-original-npc-rent-need-owner'||!same(need,x.q,scopeKeys)||!key(need.receiptId)||need.tick!==x.tick||typeof need.seekingRental!=='boolean'||!nat(need.householdSize)||need.householdSize<1)return null;
  return {...e,ownerVerified:true,roleKind:'npc',ownerReceipt:x.ownerReceipt,processedRevision:x.processedRevision,cooldownUntilWorldMs:x.cooldownUntilWorldMs,
   needActive:need.seekingRental,regionId:x.regionId,query:'original-npc-rent-options',preferences:x.preferences,filters:{},householdSize:need.householdSize,
   q:Object.fromEntries(scopeKeys.map(k=>[k,x.q[k]])),memberRevision:x.memberRevision,memberEventRequestId:x.memberEventRequestId,candidateScopeVersion:x.candidateScopeVersion,needReceipt:need.receiptId,tick:x.tick,city:x.city};
 };
 const createAuthorizedReader=async p=>createChoiceReader({readSnapshot:async({domain,scope,query})=>{
  if(signal?.aborted)return {authorized:false};
  const result=await readCandidateScope({q:p.q,ownerReceipt:p.ownerReceipt,needReceipt:p.needReceipt,regionId:p.regionId,city:p.city,tick:p.tick},{signal});
  if(signal?.aborted||result?.authorized!==true||result.complete!==true||result.version!==p.candidateScopeVersion||!same(result.q,p.q,scopeKeys)||result.ownerReceipt!==p.ownerReceipt||result.needReceipt!==p.needReceipt||result.regionId!==p.regionId||result.city!==p.city||
     !result.state||!result.actor||!result.household||!result.income||!result.account||!Array.isArray(result.candidates)||result.candidates.length>30||new Set(result.candidates.map(r=>r?.unit?.nativeMarketUnit)).size!==result.candidates.length||domain!=='housing'||query!==p.query||!same(scope,p,['epochId','worldVersion','worldMs','regionId']))return {authorized:false};
  const options=[];
  for(const row of result.candidates){
   if(signal?.aborted)return {authorized:false};
   if(row?.state!==result.state||row?.actor!==result.actor||row?.household!==result.household||row?.income!==result.income||row?.account!==result.account||!same(row?.scope,{...p.q,tick:p.tick},planScope)||row.state?.now!==p.q.worldMs||row.state?.tick!==p.tick||row.actor?.cid!==p.q.cid||row.actor.generation!==p.q.generation||
      row.actor.kind!=='autonomous-synthetic-npc'||row.actor.approvalScope!=='isolated-rental-planning'||row.household?.memberCount!==p.householdSize||
      !catalogue.cities[p.city].listings.some(x=>x[0]===row.unit?.nativeMarketUnit)||!nat(row.expiresAt)||row.expiresAt<=scope.worldMs)return {authorized:false};
   const proposal=planAutonomousNpcRent(row,autonomousNpcRentPlanningAuthority);
   if(!proposal||proposal.writes!==0||proposal.mayPay!==false||proposal.maySignLease!==false||proposal.mayMove!==false)return {authorized:false};
   const id='native-rent:'+row.unit.nativeMarketUnit;
   const version=await hash([result.version,p.needReceipt,p.memberEventRequestId,row.unit.nativeMarketUnit,proposal.status,proposal.reason??null,proposal.quotedRent??null,proposal.periodShifts??null,proposal.bedCapacity??null,proposal.originalCommandProposal?.revision??null,proposal.verifiedSettledIncome??null,proposal.availableBalance??null]);
   const ok=proposal.status==='eligible-for-original-writer-review';
   if(ok&&(proposal.actorCid!==p.q.cid||proposal.generation!==p.q.generation||proposal.householdSize!==p.householdSize||!nat(proposal.bedCapacity)||!nat(proposal.quotedRent)||proposal.atomicWriterRevalidationRequired!==true))return {authorized:false};
   options.push({id,version,source:'original-isolated-npc-rent-planner',label:'原租赁候选 '+row.unit.nativeMarketUnit,availability:ok?'available':denied.has(proposal.reason)?'unavailable':'unknown',
    scope,updatedAt:scope.worldMs,expiresAt:row.expiresAt,metrics:{totalCost:ok?proposal.quotedRent:null,bedCapacity:ok?proposal.bedCapacity:null}});
  }
  if(signal?.aborted)return {authorized:false};
  return {authorized:true,query,scope,version:result.version,complete:options.every(o=>o.availability!=='unknown'),options};
 },readCurrentOption:async()=>null},choiceReadAuthority);
 return (alreadyCoalesced?reviewNpcChoiceBatch:reviewCoalescedNpcChoiceBatch)(events,{readOwnedDecision,createAuthorizedReader,signal},npcChoiceReviewAuthority);
}
