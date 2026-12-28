// Consumer contract only. The national identity ledger and movement owner remain
// separate sources; no generated index, model job, scheduled activity or slot
// can authorize a municipal act. No endpoint, persistence or NPC action here.
// Callbacks must be internal authenticated server readers, not HTTP inputs.
import {address,towns} from '../../site/city2d-jobs.js';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const cid=x=>key(x)&&!/^(?:world63-pop-index-v1|npc-pilot|local-pilot|pop-pilot|synthetic):/.test(x);
const roles={'base:1':[107,244],'base:2':[704,244]};
const no=reason=>({ok:false,eligible:false,authorizesAction:false,reason});
const sameEpoch=(x,e)=>x?.epochId===e.epochId&&x?.epochAt===e.epochAt;
const samePerson=(x,p)=>x?.populationReference===p.populationReference&&x?.cid===p.registeredCid&&x?.generation===p.registeredGeneration;
export async function municipalNpcDutyCandidate({populationReference,epoch,worksite,worldMs,realMs}={}, {readFormalPopulation,readVerifiedArrival}={}){
 // These arguments come from actual owners of epoch, municipal unit/site,
 // and committed event/movement records, not from the generated baseline.
 if(!key(populationReference)||!key(epoch?.epochId)||!nat(epoch?.epochAt)||!nat(worldMs)||!nat(realMs)||
  !nat(worksite?.city)||worksite.city>=towns.length||worksite.sector!==0||!Object.hasOwn(roles,worksite.roleKey)||
  !key(worksite.employerId)||!key(worksite.siteId)||worksite.room!==address(worksite.city,0).id+':1'||
  !Array.isArray(worksite.position)||worksite.position.length!==2||worksite.position.some((v,i)=>v!==roles[worksite.roleKey][i])||
  typeof readFormalPopulation!=='function'||typeof readVerifiedArrival!=='function')return no('missing-owner-contract');
 let p;
 try{p=await readFormalPopulation(populationReference,epoch)}catch{return no('formal-identity-unavailable')}
 if(!p||p.populationReference!==populationReference||p.generatedBase!==true||p.materialized!==true||p.addedPopulation!==0||
  !sameEpoch(p,epoch)||!cid(p.registeredCid)||!nat(p.registeredGeneration)||p.registeredGeneration<1||
  !nat(p.overlayRevision)||p.overlayRevision<1||p.current?.reason!=='formal-materialized-event-overlay')return no('formal-identity-unverified');
 const a=p.current.occupation,d=p.current.attendance;
 if(!a||a.employerId!==worksite.employerId||a.sector!==0||a.roleKey!==worksite.roleKey||!key(a.assignmentId))return no('formal-appointment-unverified');
 if(!d||d.assignmentId!==a.assignmentId||d.siteId!==worksite.siteId||d.duty!=='on-duty'||
  !key(d.proofReceipt)||!nat(d.revision)||d.revision<1||d.revision>p.overlayRevision||
  !nat(d.worldMs)||d.worldMs>worldMs)return no('formal-duty-receipt-unverified');
 let motion;
 try{motion=await readVerifiedArrival({populationReference:p.populationReference,cid:p.registeredCid,generation:p.registeredGeneration,epoch,assignmentId:a.assignmentId,siteId:worksite.siteId})}catch{return no('formal-motion-unavailable')}
 // Normalized result must originate in a verified actual movement service.
 // No current owner provides it yet. Do not substitute activity or current route.
 if(motion?.verified!==true||!sameEpoch(motion,epoch)||!samePerson(motion,p)||motion.assignmentId!==a.assignmentId||
  motion.siteId!==worksite.siteId||motion.room!==worksite.room||!key(motion.proofReceipt)||
  !nat(motion.worldMs)||motion.worldMs<d.worldMs||motion.worldMs>worldMs||!nat(motion.seenRealMs)||
  motion.seenRealMs>realMs||realMs-motion.seenRealMs>18000||
  !Number.isFinite(motion.x)||!Number.isFinite(motion.y)||Math.hypot(motion.x-worksite.position[0],motion.y-worksite.position[1])>70)
  return no('formal-arrival-unverified');
 // An admission candidate is not permission to adjudicate, a work receipt, wage
 // entitlement, a new identity, or evidence that a case was actually processed.
 return {ok:true,eligible:true,authorizesAction:false,reason:'verified-duty-candidate',public:false};
}
