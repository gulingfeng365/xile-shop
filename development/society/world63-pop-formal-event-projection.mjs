// Pure, server-side read projection for a future independently approved
// formal materialization ledger. No database creation, write or HTTP authority.
// The current deployed candidate does not have a formal overlay store and must
// therefore return the base record's unknown current state.
import {resolveGeneratedPopulation,populationIndexVersion,populationIndexInfo} from './world63-pop-generated-index.mjs';
export const verifiedFormalPopulationEvents=Symbol('server-verified-formal-pop-identity-and-event-receipts');
const knownDistrict=new Set(populationIndexInfo().districts.map(d=>d.district));
const nat=n=>Number.isSafeInteger(n)&&n>=0, key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
export function projectFormalGeneratedEvents({ordinal,epochId,epochAt,registration,events,expectedLastRevision}={},authority){
 if(authority!==verifiedFormalPopulationEvents)return null;
 const base=resolveGeneratedPopulation(ordinal,{epochId,epochAt});
 if(!base||registration?.source!=='formal-pop-identity-registry-v1'||registration.epochId!==epochId||registration.epochAt!==epochAt||
 registration.populationReference!==base.populationReference||registration.ordinal!==ordinal||!key(registration.cid)||registration.cid===base.populationReference||
 /^(?:npc-pilot|local-pilot|pop-pilot|synthetic):/.test(registration.cid)||!nat(registration.generation)||registration.generation<1||
 !nat(registration.revision)||!registration.revision||registration.uniqueVerified!==true||!Array.isArray(events)||events.length>1000||
 !nat(expectedLastRevision)||expectedLastRevision<registration.revision)return null;
 if(registration.existingCid!=null&&registration.existingCid!==registration.cid)return null;
 const current={...base.current,reason:'formal-materialized-event-overlay'},seen=new Map();
 let revision=registration.revision,lastWorldMs=0;
 for(const e of events){
  if(!e||!key(e.requestId)||e.source!=='formal-pop-verified-event-v1'||e.populationReference!==base.populationReference||e.cid!==registration.cid||
   e.generation!==registration.generation||e.epochId!==epochId||e.epochAt!==epochAt||!nat(e.revision)||!nat(e.worldMs))return null;
  const fingerprint=canonical(e);
  if(seen.has(e.requestId)){if(seen.get(e.requestId)!==fingerprint)return null;continue}
  if(e.revision!==revision+1||e.worldMs<lastWorldMs||!key(e.proofReceipt))return null;
  switch(e.type){
   case 'residence':if(!knownDistrict.has(e.district)||!key(e.homeId))return null;current.district=e.district;current.homeId=e.homeId;break;
   case 'household':if(!key(e.householdId))return null;current.household=e.householdId;break;
   case 'appointment':if(!nat(e.sector)||e.sector>=12||!key(e.employerId)||!key(e.roleKey)||!key(e.assignmentId))return null;
    current.occupation={employerId:e.employerId,sector:e.sector,roleKey:e.roleKey,assignmentId:e.assignmentId};current.attendance=null;break;
   case 'leave':if(!current.occupation||e.assignmentId!==current.occupation.assignmentId)return null;current.occupation=null;current.attendance=null;break;
   case 'attendance':if(!current.occupation||e.assignmentId!==current.occupation.assignmentId||!key(e.siteId)||!['on-duty','off-duty'].includes(e.duty))return null;
    current.attendance={assignmentId:e.assignmentId,siteId:e.siteId,duty:e.duty,worldMs:e.worldMs};break;
   default:return null; // no arbitrary mutable fields, wages, assets or deaths
  }
  seen.set(e.requestId,fingerprint);revision=e.revision;lastWorldMs=e.worldMs;
 }
 if(revision!==expectedLastRevision)return null;
 return {...base,definition:populationIndexVersion,registeredCid:registration.cid,registeredGeneration:registration.generation,materialized:true,
  current,overlayRevision:revision,addedPopulation:0};
}

