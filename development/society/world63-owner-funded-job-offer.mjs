// Independent prehire offer escrow, using the existing organization cash and
// society receipt/CAS transaction. Never appoints, certifies vacancy, or pays.
import {ownerFundedOfferQuote,ownerFundedEconomyAuthority} from './world63-owner-funded-offer-economy.mjs';
import {shiftMs,frontage,towns} from '../../site/city2d-jobs.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace} from './world63-workplace-space.mjs';
export const ownerFundedOfferAuthority=Symbol('original firm owner offer transaction');
const DOMAIN='world63-owner-funded-job-offer-v1';
const N=x=>Number.isSafeInteger(x)&&x>=0;
const K=x=>typeof x==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(x);
const R=x=>Number.isInteger(x)&&x>=0&&x<5;
const fail=code=>({ok:false,code});
const exact=(a,k)=>a&&Object.keys(a).sort().join(',')===k.split(',').sort().join(',');
const originalOffer=x=>x?.source===DOMAIN&&K(x.offerId)&&typeof x.owner==='string'&&x.owner.length>0&&N(x.firm)&&R(x.role)&&typeof x.siteId==='string'&&x.siteId.length<=160&&N(x.amount)&&x.amount>0&&x.amount<=10000000&&['original-role-quote-v1','linked-nonpersonal-role-quote-v1'].includes(x.quoteBasis)&&['original-firm-cash-v1','linked-operating-cash-v1'].includes(x.cashBasis)&&N(x.createdAt)&&N(x.shiftStart)&&N(x.shiftEnd)&&x.createdAt<x.shiftStart&&x.shiftEnd-x.shiftStart===shiftMs;
const roleFree=(s,f,role)=>Array.isArray(f.staff)&&new Set(f.staff).size===f.staff.length&&f.staff.every(id=>typeof id==='string'&&s.people?.[id]&&s.people[id].firm===s.firms.indexOf(f)&&R(s.people[id].role)&&s.people[id].role!==role);
function siteFor(s,i,role){
 const f=s.firms[i]; if(!Array.isArray(f.sites)||!f.sites.length||f.sites.length>128||!N(f.city)||f.city>=towns.length||!N(f.sector)||f.sector>11||typeof f.name!=='string'||!f.name.length)return null;
 const fronts=new Map(),claimed=new Set();
 for(const [j,g] of s.firms.entries()){
  if(!g||g.sites==null)continue;if(!Array.isArray(g.sites)||!N(g.city)||g.city>=towns.length||g.sites.length>128)return null;
  if(g.city!==f.city)continue;
  for(const k of g.sites){if(!N(k)||k>=648||claimed.has(k))return null;claimed.add(k)}
  if(g.sites.length)fronts.set(j,g);
 }
 const map=expand(region(simulate(0)),0,()=>{});map.syncWorks(s.works??{});map.syncSites(s.development??{});map.syncFronts(fronts);
 const compatible=[];
 for(const k of f.sites){const loc=frontage(f.city,k);if(!loc||loc.id!==`front-${f.city}-${k}`)return null;
  const space=workplaceSpace(map,loc.id,1);
  if(!space||space.type!=='firm'||space.scope!=='world63-workplace-v1'||space.city!==f.city||space.sector!==f.sector||space.plotId!==loc.id||map.venues?.get(loc.id)?.firm!==i||!Array.isArray(space.stations))return null;
  for(const station of space.stations){if(station.capacity!==1||!Array.isArray(station.roles)||typeof station.id!=='string')return null;if(station.roles.includes('base:'+role))compatible.push(station.id)}
 }
 return compatible.length&&new Set(compatible).size===compatible.length?compatible[0]:null;
}
const privateFirm=(f,actor)=>f?.owner===actor&&f.privateOwner===true&&!f.publicOffice&&f.open===true&&!f.sealed&&f.hiring===true;
// Legacy/generated occupancy and candidate qualification are separate unknowns;
// only the actual owner-funded recruitment intent and physical station are proven.
export function applyOwnerFundedOffer(s,actor,a,authority,economyPolicy=null){
 if(authority!==ownerFundedOfferAuthority||typeof actor!=='string'||!s.people?.[actor]||!N(s.now)||!N(a?.firm)||!K(a.request)||a.type!=='jobOffer')return fail('owner-authority');
 const f=s.firms?.[a.firm];if(!f||f.owner!==actor)return fail('owner-authority');
 if(a.op==='cancel'){
  if(!exact(a,'type,op,firm,request,offerId')||!K(a.offerId))return fail('bad-command');
  const o=f.fundedJobOffer;if(!originalOffer(o)||o.offerId!==a.offerId||o.firm!==a.firm||o.owner!==actor)return fail('offer-not-active');
  return releaseOwnerFundedOffer(s,a.firm,'owner-cancel',authority)?{ok:true,status:'cancelled',amount:o.amount,delta:0}:fail('release-invalid');
 }
 if(a.op!=='publish'||!exact(a,'type,op,firm,request,role,shiftStart,quote')||!N(a.quote)||!a.quote||!R(a.role)||!N(a.shiftStart)||a.shiftStart<=s.now||a.shiftStart-s.now>86400000||!N(a.shiftStart+shiftMs)||!privateFirm(f,actor)||!roleFree(s,f,a.role))return fail('offer-scope');
 if(f.fundedJobOffer!=null)return fail('active-offer-already-held');
 if(!N(f.cash)||!N(f.stock))return fail('invalid-firm-cash-or-stock');
 const actual=ownerFundedOfferQuote(economyPolicy,s,f,a.firm,a.role,ownerFundedEconomyAuthority);if(!actual)return fail('unverified-or-disabled-economy');
 const amount=actual.quote;if(a.quote!==amount)return fail('quote-changed');if(actual.canFund!==true)return fail('insufficient-firm-cash');
 // Never race an already-published formal target post; missing formal
 // appointment/occupancy evidence does not become an actual vacant position.
 const posts=f.formalPopPosts??[];
 if(!Array.isArray(posts)||posts.some(p=>!N(p?.shiftEnd)||p.shiftEnd>s.now))return fail('existing-formal-post-or-unknown');
 let siteId;try{siteId=siteFor(s,a.firm,a.role)}catch{return fail('physical-site-unverified')}
 if(!siteId)return fail('physical-site-unverified');
 const offer={source:DOMAIN,offerId:a.request,owner:actor,firm:a.firm,role:a.role,siteId,amount,quoteBasis:actual.source,cashBasis:actual.cashBasis,createdAt:s.now,shiftStart:a.shiftStart,shiftEnd:a.shiftStart+shiftMs};
 f.cash-=amount;f.fundedJobOffer=offer;
 return {ok:true,status:'owner-funded-offer',amount,delta:0,actualVacancy:null,authorizesHire:false,authorizesPay:false};
}
// No parallel account/ledger. Restore the same original reserved amount to the
// same firm only; corrupted escrow remains unspendable pending recovery.
export function releaseOwnerFundedOffer(s,i,reason,authority){
 if(authority!==ownerFundedOfferAuthority||!N(i)||!['owner-cancel','firm-closed','not-advertised','occupied','expired','owner-changed'].includes(reason))return false;
 const f=s.firms?.[i],o=f?.fundedJobOffer;
 if(!originalOffer(o)||o.firm!==i||!N(f.cash)||!N(f.cash+o.amount))return false;
 f.cash+=o.amount;delete f.fundedJobOffer;return true;
}
export function reconcileOwnerFundedOffers(s,authority,effectiveNow=s.now){
 if(authority!==ownerFundedOfferAuthority||!N(s.now)||!N(effectiveNow)||effectiveNow<s.now)return false;let changed=false;
 for(const [i,f] of s.firms.entries()){
  const o=f?.fundedJobOffer;if(!originalOffer(o)||o.firm!==i)continue;
  const why=f.owner!==o.owner?'owner-changed':!f.open||f.sealed?'firm-closed':!f.hiring?'not-advertised':!roleFree(s,f,o.role)?'occupied':effectiveNow>=o.shiftStart?'expired':null;
  if(why)changed=releaseOwnerFundedOffer(s,i,why,authority)||changed;
 }
 return changed;
}
export function viewOwnerFundedOffer(f,i,actor,now){
 const o=f?.fundedJobOffer;if(!originalOffer(o)||o.firm!==i||f.owner!==o.owner||!N(now)||now>=o.shiftStart||!f.open||f.sealed||!f.hiring)return null;
 const result={source:DOMAIN,role:o.role,siteId:o.siteId,quotePerShift:o.amount,quoteBasis:o.quoteBasis,cashBasis:o.cashBasis,shiftStart:o.shiftStart,shiftEnd:o.shiftEnd,actualVacancy:null,independentOccupancyVerificationRequired:true,authorizesHire:false,authorizesPay:false};
 return f.owner===actor?{...result,offerId:o.offerId,approvedReservedBudget:o.amount,canCancel:true}:result;
}
export function ownerFundedOfferEscrow(s,authority){
 if(authority!==ownerFundedOfferAuthority)return null;
 let total=0;for(const [i,f] of s.firms.entries()){if(f?.fundedJobOffer==null)continue;const o=f.fundedJobOffer;if(!originalOffer(o)||o.firm!==i||!N(total+o.amount))return null;total+=o.amount}return total;
}
// Current independent *owner-funded offer* evidence. Not #986's exact targeted
// NPC payroll certificate: no target identity, approved appointment or wage claim.
export async function readOwnerFundedOfferEvidence(db,actor,firm,authority){
 if(authority!==ownerFundedOfferAuthority||!db?.prepare||typeof actor!=='string'||!actor||!N(firm))return null;
 try{
  const r=await db.prepare(`SELECT w.version worldVersion,w.body head,f.revision firmRevision,f.body firmBody,
   p.revision personRevision,r.version receiptVersion,r.world_ms receiptWorldMs,r.command receiptCommand,r.delta receiptDelta
   FROM society_world w JOIN society_entities f ON f.kind='firms' AND f.entity_id=?
   JOIN society_entities p ON p.kind='people' AND p.entity_id=?
   LEFT JOIN society_receipts r ON r.actor=? AND r.request_id=json_extract(f.body,'$.fundedJobOffer.offerId')
   WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND json_extract(f.body,'$.owner')=?`).bind(String(firm),actor,actor,actor).first();
  if(!r||!N(r.worldVersion)||!N(r.firmRevision)||r.firmRevision>r.worldVersion||!N(r.personRevision)||r.personRevision>r.worldVersion)return null;
  const s=JSON.parse(r.head),f=JSON.parse(r.firmBody),o=f.fundedJobOffer;
  if(!N(s.now)||!privateFirm(f,actor)||!N(f.cash))return null;
  if(o==null)return {source:DOMAIN,worldVersion:r.worldVersion,firmRevision:r.firmRevision,approvedReservedBudget:0,activeOwnerFundedOffers:0,actualVacancy:null,authorizesPay:false,writes:0};
  if(!originalOffer(o)||o.firm!==firm||o.owner!==actor||s.now>=o.shiftStart||!N(r.receiptVersion)||r.receiptVersion>r.firmRevision||r.receiptWorldMs!==o.createdAt||r.receiptDelta!==0)return null;
  const c=JSON.parse(r.receiptCommand);
  if(!exact(c,'type,op,firm,request,role,shiftStart,quote')||c.quote!==o.amount||c.type!=='jobOffer'||c.op!=='publish'||c.firm!==firm||c.request!==o.offerId||c.role!==o.role||c.shiftStart!==o.shiftStart)return null;
  return {source:DOMAIN,worldVersion:r.worldVersion,firmRevision:r.firmRevision,offerId:o.offerId,approvedReservedBudget:o.amount,quoteBasis:o.quoteBasis,cashBasis:o.cashBasis,activeOwnerFundedOffers:1,role:o.role,siteId:o.siteId,shiftStart:o.shiftStart,shiftEnd:o.shiftEnd,actualVacancy:null,authorizesPay:false,requiresIndependentTargetProof:true,writes:0};
 }catch{return null}
}
