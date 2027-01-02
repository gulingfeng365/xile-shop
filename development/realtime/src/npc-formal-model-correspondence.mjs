// Adopt existing #1316 permutation ONLY as an expressly approved,
// immutable model-preference correspondence, not an identity/tenure/job link.
// A district-level proof covers all its model slots; no 25M mapping rows.
const sourceCommit='79767f5394c1d64939ad17af81202a39cef624ec';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=128,N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max,same=(a,b,k)=>k.every(v=>a?.[v]===b?.[v]);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
export const modelCorrespondenceDigest=p=>hash(['formal-model-slot-correspondence-v1',sourceCommit,p.epochId,p.epochAt,p.originDistrict,p.firstOrdinal,p.lastOrdinal,p.archiveRoot,p.canonicalManifestDigest,p.approvalReceipt,p.issuedRealMs,p.expiresRealMs]);
export function createApprovedDistrictModelCorrespondence({readApprovedDistrictMapping,verifyApprovedDistrictMapping,readOriginalCrosswalk,now=Date.now}={}){
 const branded=new WeakMap();
 async function read(env,q){
  if(![readApprovedDistrictMapping,verifyApprovedDistrictMapping,readOriginalCrosswalk,now].every(f=>typeof f==='function')||!K(q?.epochId)||!N(q.epochAt,1)||!K(q.originDistrict)||!N(q.ordinal,1,25000000)||!K(q.cid)||!N(q.generation,1))return null;
  try{
   const p=await readApprovedDistrictMapping(env,{epochId:q.epochId,epochAt:q.epochAt,originDistrict:q.originDistrict});
   if(p?.verified!==true||p.source!=='approved-district-model-correspondence-v1'||p.modelSource!==sourceCommit||p.modelOnly!==true||p.authorizesIdentityAssignment!==false||p.authorizesFormalRights!==false||!same(p,q,['epochId','epochAt','originDistrict'])||!N(p.firstOrdinal,1,25000000)||!N(p.lastOrdinal,p.firstOrdinal,25000000)||!N(q.ordinal,p.firstOrdinal,p.lastOrdinal)||!H(p.archiveRoot)||!H(p.canonicalManifestDigest)||!H(p.mappingDigest)||p.mappingDigest!==await modelCorrespondenceDigest(p)||!K(p.approvalReceipt)||!N(p.issuedRealMs)||!N(p.expiresRealMs,p.issuedRealMs+1)||now()<p.issuedRealMs||now()>=p.expiresRealMs||await verifyApprovedDistrictMapping(env,p,q)!==true)return null;
   // #1316 openingPosition is an existing isolated model comparison.
   // The distinct approved pin above adopts its bijection as *schedule
   // correspondence only*. Actual identity is independently read by caller.
   const x=await readOriginalCrosswalk(env,{modelSource:sourceCommit,archiveRoot:p.archiveRoot,originDistrict:p.originDistrict,ordinal:q.ordinal});
   if(x?.verified!==true||x.modelOnly!==true||x.authorizesIdentityAssignment!==false||x.modelSource!==sourceCommit||!same(x,p,['archiveRoot','originDistrict'])||x.ordinal!==q.ordinal||x.inverseOrdinal!==q.ordinal||!N(x.slot,p.firstOrdinal,p.lastOrdinal)||x.actualAssignment!==false)return null;
   if(await verifyApprovedDistrictMapping(env,p,q)!==true||now()>=p.expiresRealMs)return null;
   const v=Object.freeze({verified:true,source:'formal-model-slot-correspondence-v1',modelSource:sourceCommit,modelOnly:true,authorizesIdentityAssignment:false,...Object.fromEntries(['epochId','epochAt','originDistrict','ordinal','cid','generation'].map(k=>[k,q[k]])),slot:x.slot,archiveRoot:p.archiveRoot,mappingDigest:p.mappingDigest,approvalReceipt:p.approvalReceipt,issuedRealMs:p.issuedRealMs,expiresRealMs:p.expiresRealMs});
   branded.set(v,{p:Object.freeze({...p}),q:Object.freeze({...q})});return v;
  }catch{return null}
 }
 async function verify(env,v,identity){
  const b=branded.get(v);return !!b&&identity?.verified===true&&identity.active===true&&same(identity,b.q,['epochId','epochAt','originDistrict','ordinal','cid','generation'])&&now()>=v.issuedRealMs&&now()<v.expiresRealMs&&await verifyApprovedDistrictMapping(env,b.p,b.q)===true;
 }
 return Object.freeze({read,verify});
}
