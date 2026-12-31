// Existing civil roster is the sole enrollment registry. These are
// authenticated self-service decisions, not identity creation, fake driving
// certificates, automatic licence grants, or consent on another's behalf.
import {bindFamilySource} from './world63-family-mobility-service.mjs';
import {familyLicenceOffice,readFamilyLicence} from './world63-family-mobility-rights.mjs';
import {familyActivityOffice} from './world63-family-mobility-assignment.mjs';
import {readFamily,sameFamilySnapshot} from './world63-family-mobility-roster.mjs';
import {createFamilySessionHandler,familyGatewayAuthority,familyVehiclePath} from './world63-family-mobility-gateway.mjs';
import {familyConsentScope} from './world63-family-mobility-player-consent.mjs';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
export const familyMemberConsentAuthority=Symbol('original legal family member self-service');
export const familyEnrollmentPath=familyVehiclePath+'/enrollment';
export const familyDriverLicencePath=familyVehiclePath+'/driver-licence';
export const familyMemberConsentPath=familyVehiclePath+'/member-consent';
const code=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b)=>!!a&&Object.keys(b).every(k=>a[k]===b[k]);
const pick=(v,keys)=>Object.fromEntries(keys.map(k=>[k,v[k]]));
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const read=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const headers={'Cache-Control':'private, no-store','Vary':'Cookie, X-Xile-Map-Mode','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'};
const reply=(v,status=200)=>Response.json(v,{status,headers});
function me(family,q){
 return family?.members.find(m=>m.sourceKind==='player'&&m.sourceKey===q.uid&&m.ordinal===q.ordinal&&
  m.cid===q.cid&&m.generation===q.generation&&m.revision===q.memberRevision&&m.stateHash===q.stateHash&&m.lifeState==='active')??null;
}
export function createNativeFamilyEnrollment(manifestId,authority,{authorizeIdentity}={}){
 if(authority!==familyMemberConsentAuthority||!code(manifestId))return null;
 return createFamilySessionHandler('enrollment',async(env,identity,input)=>{
  if(input)return reply({error:'read-only'},405);
  const q=familyConsentScope(identity,manifestId),db=env.XILE_DB;
  if(!q)return reply({error:'unavailable'},409);
  const family=await readFamily(db,q),member=me(family,q);
  if(!member)return reply({enrollment:{verified:false},ready:false});
  const account=await read(db,'SELECT a.frozen FROM bank_accounts a JOIN users u ON u.id=a.user_id WHERE a.user_id=?',q.uid);
  const licence=await readFamilyLicence(db,q,member);
  if(!sameFamilySnapshot(db,family,await readFamily(db,q)))return reply({error:'civil-changed'},409);
  return reply({enrollment:{verified:true,householdMemberCount:family.members.length,adult:nat(member.age)&&member.age>=18,
   accountReady:account?.frozen===0,licenceReady:!!licence,licenceRemainingMs:licence?licence.until-q.worldMs:null},ready:true});
 },familyGatewayAuthority,{authorizeIdentity});
}
const kinds={
 licence:{office:familyLicenceOffice,operation:'driver-licence'},
 sharing:{office:familyActivityOffice,operation:'member-consent'}
};
export function openNativeFamilyMemberConsent({manifestId,kind,readVerifiedDecision}={},authority){
 if(authority!==familyMemberConsentAuthority||!code(manifestId)||!Object.hasOwn(kinds,kind)||typeof readVerifiedDecision!=='function')return null;
 const {office,operation}=kinds[kind],pending=new Map();
 const channel=bindFamilySource(kind,async(env,q,receipt)=>{
  const slot=pending.get(receipt);return slot?.env===env&&same(slot.proof,q)?slot.proof:null;
 },office);
 if(!channel)return null;
 async function review(env,identity){
  const q=familyConsentScope(identity,manifestId),db=env?.XILE_DB;
  if(!q||!db?.prepare)return null;
  const family=await readFamily(db,q),member=me(family,q);
  if(!member||!nat(member.age)||member.age<18)return null;
  const result=await readVerifiedDecision(env,q,identity);
  if(!same(result,q)||result.verified!==true||result.modelOnly===true||result.automaticApproval===true||!code(result.sourceReceipt))return null;
  let proof,presentation;
  if(kind==='licence'){
   // No real driver certification is inferred from age, rentals, vehicle
   // title, client presence or a single park. The original qualification
   // office must prove an existing licence or a completed game examination.
   if(!['existing-driver-licence','completed-in-game-driving-exam'].includes(result.qualificationSource)||
    result.qualificationVerified!==true||result.result!=='passed'||!nat(result.passedAt)||result.passedAt>q.worldMs||
    !nat(result.until)||result.until<=q.worldMs)return null;
   const resource=JSON.stringify([member.ordinal,member.cid,member.generation]);
   const old=await read(db,`SELECT evidence,prior,world_version,issued_ms,until_ms FROM world63_family_vehicle_rights_v1
      WHERE epoch_id=? AND epoch_at=? AND domain='licence' AND resource=? ORDER BY revision DESC LIMIT 1`,q.epochId,q.epochAt,resource);
   const material=['verified-driver-qualification-v1',q,result.sourceReceipt,result.qualificationSource,result.passedAt,result.until];
   const receipt='driver-consent:'+await sha(material);
   proof={...q,verified:true,evidence:receipt,receipt,op:'issue',
    prior:old?.evidence===receipt?old.prior:old?.evidence??null,until:result.until,qualificationSource:result.qualificationSource,sourceReceipt:result.sourceReceipt};
   presentation={kind:'driver-licence',expires:result.until};
  }else{
   // Independent future bilateral consent must be recorded before another
   // household member can be assigned a car. No such consent is invented.
   if(result.ownerOrdinal!==member.ordinal||result.driverOrdinal!==member.ordinal||
     !vehicleInstanceId(result.vehicleInstanceId)||!code(result.activityRef)||!result.intent||
     !nat(result.expires)||result.expires<=q.worldMs||!['work','home','school','shopping','escort','long-distance'].includes(result.intent.purpose))return null;
   const intent=structuredClone(result.intent);
   if(JSON.stringify(intent).length>2048)return null;
   const owner=pick(member,['ordinal','cid','generation','revision']);
   const receipt='member-self-use:'+await sha(['verified-self-use-v1',q,result.sourceReceipt,result.vehicleInstanceId,result.activityRef,intent,result.expires]);
   proof={...q,verified:true,receipt,selectionId:receipt,activityRef:result.activityRef,sourceReceipt:result.sourceReceipt,
    ownerOrdinal:member.ordinal,driverOrdinal:member.ordinal,owner,driver:{...owner},vehicleInstanceId:result.vehicleInstanceId,
    intent,expires:result.expires};
   presentation={kind:'member-self-use',purpose:intent.purpose,expires:result.expires};
  }
  if(!sameFamilySnapshot(db,family,await readFamily(db,q)))return null;
  const actionRef=await sha(['voluntary-member-consent-v1',kind,proof.receipt,q]);
  return {proof:Object.freeze(proof),presentation,actionRef};
 }
 function handler(service){
  if(typeof service?.apply!=='function')return null;
  return createFamilySessionHandler(operation,async(env,identity,input)=>{
   const result=await review(env,identity);
   if(!input)return reply({ready:!!result,offer:result?{...result.presentation,actionRef:result.actionRef}:null});
   if(!result||result.actionRef!==input.actionRef)return reply({error:'decision-changed'},409);
   const {receipt,ordinal}=result.proof;
   let slot=pending.get(receipt);
   if(slot&&(slot.env!==env||slot.actionRef!==input.actionRef))return reply({error:'decision-conflict'},409);
   if(!slot){
    if(pending.size>=32)return reply({error:'decision-busy'},503);
    slot={env,actionRef:input.actionRef,proof:Object.freeze({...result.proof,consent:true,personalConfirmation:true}),users:0};
    pending.set(receipt,slot);
   }
   slot.users++;
   try{
    const response=await service.apply(env,{kind,ordinal,receipt});
    return ['recorded','replayed'].includes(response?.status)?reply({ok:true,replayed:response.status==='replayed'}):reply({error:'decision-unavailable'},409);
   }finally{if(!--slot.users&&pending.get(receipt)===slot)pending.delete(receipt)}
  },familyGatewayAuthority);
 }
 return Object.freeze({channel,handler});
}
