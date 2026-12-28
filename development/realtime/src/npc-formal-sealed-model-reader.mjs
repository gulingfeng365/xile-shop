// Owner-internal adapter for the existing #1316 sealed checkpoint API.
// Reads existing slotForOpening/openingPosition/household; no re-simulation,
// no public model identity, no wallet/position/household data leaves adapter.
const commit='79767f5394c1d64939ad17af81202a39cef624ec';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max,K=x=>typeof x==='string'&&x.length>0&&x.length<=128;
export function createSealedNationalModelIntentReader({readVerifiedSealedDistrict}={}){
 async function source(env,q){
  if(typeof readVerifiedSealedDistrict!=='function'||q.modelSource&&q.modelSource!==commit||!H(q.archiveRoot)||!K(q.originDistrict))return null;
  const a=await readVerifiedSealedDistrict(env,{modelSource:commit,archiveRoot:q.archiveRoot,originDistrict:q.originDistrict,...(q.day?{day:q.day}:{})});
  return a?.verified===true&&a.modelOnly===true&&a.modelSource===commit&&a.archiveRoot===q.archiveRoot&&a.originDistrict===q.originDistrict&&H(a.sealDigest)&&a.run? a:null;
 }
 async function readOriginalCrosswalk(env,q){
  try{if(!N(q.ordinal,1,25000000))return null;const a=await source(env,q);if(!a||typeof a.run.slotForOpening!=='function'||typeof a.run.openingPosition!=='function'||!N(a.firstOrdinal,1,25000000)||!N(a.lastOrdinal,a.firstOrdinal,25000000)||!N(q.ordinal,a.firstOrdinal,a.lastOrdinal))return null;
   const slot=await a.run.slotForOpening(q.ordinal),p=await a.run.openingPosition(slot);
   if(!N(slot,a.firstOrdinal,a.lastOrdinal)||p?.slot!==slot||p.ordinal!==q.ordinal||p.district!==q.originDistrict||p.modelOnly!==true||p.actualAssignment!==false)return null;
   return {verified:true,modelOnly:true,authorizesIdentityAssignment:false,modelSource:commit,archiveRoot:a.archiveRoot,originDistrict:a.originDistrict,ordinal:q.ordinal,inverseOrdinal:p.ordinal,slot,actualAssignment:false};
  }catch{return null}
 }
 async function readSealedModelMember(env,q){
  try{if(!N(q.slot,1,25000000)||!N(q.day,1)||!N(q.minute,0,1439)||!H(q.mappingDigest))return null;const a=await source(env,q);if(!a||a.day!==q.day||!N(q.slot,a.firstOrdinal,a.lastOrdinal)||typeof a.run.household!=='function')return null;
   const family=await a.run.household(q.slot,q.minute),members=family?.members;
   if(family?.day!==q.day||!Array.isArray(members)||members.length>32)return null;
   const found=members.filter(x=>x.slot===q.slot);if(found.length!==1||!K(found[0].activity))return null;
   // Strict projection: absolutely no position, salaries or model purchases.
   return {verified:true,modelOnly:true,modelSource:commit,archiveRoot:a.archiveRoot,originDistrict:a.originDistrict,mappingDigest:q.mappingDigest,slot:q.slot,day:q.day,minute:q.minute,sealDigest:a.sealDigest,activity:found[0].activity};
  }catch{return null}
 }
 return Object.freeze({readOriginalCrosswalk,readSealedModelMember});
}
