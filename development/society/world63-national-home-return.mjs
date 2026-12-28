// One paid employee, one authorized route, at most one committed movement.
// These APIs have no HTTP entry, scheduled activation or schema installer.
import {bakeryCommuteBytes as bytes} from './world63-npc-bakery-commute-owner.mjs';
import {footGait} from '../../site/city2d-journey-guide.js';
import {planHomeRoute} from './world63-national-home-route.mjs';
import {returnSurface} from './world63-national-home-surface.mjs';
import {createReturnLedger,returnLedgerAuthority} from './world63-national-return-ledger.mjs';

export const nationalHomeReturnAuthority=Symbol('isolated signed return to a verified residence');
const domain='npc-discharged-workday-return-v1';
const hex=data=>Array.from(new Uint8Array(data),v=>v.toString(16).padStart(2,'0')).join('');
const hash=async x=>hex(await crypto.subtle.digest('SHA-256',bytes(x)));
const canonical=x=>new TextDecoder().decode(bytes(x));
const equal=(a,b)=>canonical(a)===canonical(b);
const key=x=>typeof x==='string'&&x.length>0&&x.length<=256;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1];
const bad=code=>({ok:false,code});
const fields=['epochId','epochAt','ordinal','cid','generation','principalKey','choiceId','reservationId',
 'assignmentId','subjectHash','firmKey','siteId','approvalDigest','budgetApprovalId','memberRevision','homeId'];
const take=(q,keys)=>Object.fromEntries(keys.map(k=>[k,q[k]]));
const basis=q=>({...take(q,fields),landing:q.landing,residence:q.residence});

// Signers and tests can compute the exact request in advance. This operation
// grants no authority. A different home, job, floor or path changes the claim.
export async function homeReturnRequest(scope,plan){
 if(!Array.isArray(plan)||!plan.length||plan.length>4096)return null;
 return {domain,...take(scope,fields),landingHash:await hash(scope.landing),residenceHash:await hash(scope.residence),
  topologyHash:scope.residence.topologyHash,routeDigest:await hash(plan)};
}
async function approval(options,request){
 const record=structuredClone(await options.readApproval(structuredClone(request)));
 const {policy,signature}=record??{},now=options.now();
 if(record?.authorityVerified!==true||record.revoked!==false||!policy||!equal(policy.request,request)||
  !key(policy.grantId)||!key(policy.issuerKeyId)||!nat(now)||!nat(policy.issuedAt)||!nat(policy.expiresAt)||
  now<policy.issuedAt||now>=policy.expiresAt||policy.expiresAt-policy.issuedAt>86400000||
  typeof signature!=='string'||!/^[0-9a-f]{128}$/.test(signature))return null;
 const issuer=await options.readTrustedIssuer(policy.issuerKeyId,domain);
 if(issuer?.valid!==true||issuer.purpose!==domain||!await crypto.subtle.verify('Ed25519',issuer.publicKey,
  Uint8Array.from(signature.match(/../g),v=>parseInt(v,16)),bytes(policy)))return null;
 return {grantId:policy.grantId,grantDigest:await hash([policy,signature]),issuedAt:policy.issuedAt,expiresAt:policy.expiresAt};
}

function candidate(next,prev,elapsed){
 if(elapsed<100)return null;
 if(next.action!=='walk'&&next.action!=='bridge')return next;
 if(elapsed>2000){
  const hold={phase:prev.room==='street'?'street':'floor',action:'hold',floor:prev.floor,
   room:prev.room,position:prev.position};
  if(prev.bridge&&prev.bridge.lift>0)hold.bridge=prev.bridge;
  return hold;
 }
 const pace=footGait({formal:true,outside:next.room==='street'}).walking;
 const dist=Math.abs(next.position[0]-prev.position[0])+Math.abs(next.position[1]-prev.position[1]);
 return dist>0&&dist<=Math.min(32,Math.floor(pace*elapsed/1000))?next:null;
}
function progress(q,journey,plan,grant){
 const {steps,head}=journey;
 if(!head||head.topology_hash!==q.residence.topologyHash||!Array.isArray(steps)||steps.length>4096)return null;
 let index=0,street=plan[0].position,prev={position:[q.landing.x,q.landing.y],phase:'landing',
  realMs:steps.length?0:head.real_ms,worldMs:q.landing.world_ms};
 for(const step of steps){
  if(index===plan.length||!nat(step.realMs)||!nat(step.worldMs)||step.worldMs<=prev.worldMs||
   step.worldMs>q.worldMs||step.realMs<=prev.realMs||!same(step.from,prev.position)||
   step.grantId!==grant.grantId||step.grantDigest!==grant.grantDigest||
   step.realMs<grant.issuedAt||step.realMs>=grant.expiresAt||step.topologyHash!==q.residence.topologyHash||
   !key(step.surfaceReceipt)||!key(step.receiptId))return null;
  const expected=candidate(plan[index],prev,step.realMs-prev.realMs);
  if(!expected||step.phase!==expected.phase||step.action!==expected.action||step.room!==expected.room||
   step.floor!==expected.floor||!same(step.position,expected.position)||!equal(step.bridge??null,expected.bridge??null))return null;
  if(step.room==='street')street=step.position;
  if(step.action!=='hold')index++;
  prev=step;
 }
 if(!same([head.x,head.y],street))return null;
 return {prev,index};
}

export function createNationalHomeReturn(input={},authority){
 const {env,isolated,readScene,residence,now=Date.now}=input;
 const options={...input,now},db=env?.XILE_DB;
 const enabled=()=>authority===nationalHomeReturnAuthority&&isolated===true&&db&&env.XILE_DB===db&&
  env.SOCIETY==='sandbox'&&env.WORLD63_DUAL_PHASE==='isolated-v1';
 const ledger=verifyStep=>createReturnLedger({env,isolated,verifyStep},returnLedgerAuthority);
 const reader=ledger(()=>false),routes=new Map();
 async function readResidence(q){
  if(!enabled())return null;
  const r=await residence.readResidence(structuredClone(q));
  return r?.verified===true&&r.homeId===q.homeId&&r.principalKey===q.principalKey&&
   r.memberRevision===q.memberRevision&&key(r.proofId)&&/^[a-f0-9]{64}$/.test(r.topologyHash)?structuredClone(r):null;
 }
 async function scene(q){
  const pin=take(q,['epochId','epochAt','ordinal','cid','generation','worldVersion','worldMs','firmKey','siteId']);
  const z=await readScene({...pin});
  if(z?.source!=='formal-current-workplace-scene-v1'||!z.map?.at||z.topologyHash!==q.residence.topologyHash||
   !equal(take(z,Object.keys(pin)),pin))return null;
  return z.map;
 }
 async function context(q,journey){
  if(!enabled()||!journey||!equal(await reader.readJourney(q),journey))return null;
  const map=await scene(q);
  if(!map)return null;
  // A bounded topology cache never stores identities for lookup, live
  // clearance, elapsed time, grants or an assertion of actual presence.
  const id=await hash(basis(q));
  let route=routes.get(id);
  if(!route){
   const plan=planHomeRoute(map,q);
   if(!plan)return null;
   route={plan,request:await homeReturnRequest(q,plan)};
   if(routes.size>=16)routes.delete(routes.keys().next().value);
   routes.set(id,route);
  }
  const grant=await approval(options,route.request);
  if(!grant)return null;
  const cursor=progress(q,journey,route.plan,grant);
  return cursor&&{map,grant,...cursor,...route};
 }
 async function verifyJourney(q,journey){
  try{return !!await context(structuredClone(q),structuredClone(journey))}catch{return false}
 }
 async function advance(input){
  try{
   const q=structuredClone(input);
   const ctx=await context(q,q.journey);
   if(!ctx||ctx.prev.phase!==q.phase)return bad('unauthorized-return');
   const {plan,prev,index,grant,map,request}=ctx;
   if(index===plan.length)return {ok:true,replayed:true};
   const realMs=now();
   if(!nat(realMs)||realMs<prev.realMs||realMs>=grant.expiresAt)return bad('return-clock');
   const next=candidate(plan[index],prev,realMs-prev.realMs);
   if(q.worldMs<=prev.worldMs||!next)return {ok:true,waiting:true};
   const step={...next,from:prev.position,realMs,worldMs:q.worldMs,topologyHash:request.topologyHash,
    grantId:grant.grantId,grantDigest:grant.grantDigest};
   const surface=await returnSurface(options,q,step,map);
   if(!surface||!await surface.current())return bad('return-obstructed');
   step.surfaceReceipt=await hash(surface.receipts);
   const prefix=step.bridge?'npc-return-bridge:':'npc-return:';
   step.receiptId=prefix+await hash([q.reservationId,prev.receiptId??q.journey.head.last_request,step]);
   // Use the unmodified evidence instance again during the ledger's final
   // compare-and-swap. A caller cannot present serialized clearance in a row.
   const writer=ledger(async(scope,proof)=>{
    if(!enabled()||!equal(step,proof)||scope.reservationId!==q.reservationId||
       !equal(await readResidence(take(q,[...fields,'worldMs','worldVersion','landing'])),q.residence)||
       !equal(await approval(options,request),grant)||!await scene(q))return false;
    const stamp=now();
    return nat(stamp)&&stamp>=realMs&&stamp-realMs<=2000&&stamp<grant.expiresAt&&await surface.current()&&enabled();
   });
   return await writer.commit(q,step);
  }catch{return bad('return-evidence-unavailable')}
 }
 return Object.freeze({readResidence,readJourney:q=>enabled()?reader.readJourney(q):null,verifyJourney,advance});
}
