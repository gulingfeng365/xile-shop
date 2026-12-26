// One developer-approved signed public-use scope can cover many exact verified
// homes/families. Internal child grants are not separate human approvals.
export const initialHousingBatchAuthority=Symbol('approved initial housing batch owner');
const H=/^[a-f0-9]{64}$/,N=n=>Number.isSafeInteger(n)&&n>=0,K=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s.trim()===s;
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const bytes=x=>new TextEncoder().encode(canonical(x)),hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(x))),b=>b.toString(16).padStart(2,'0')).join(''),raw=x=>Uint8Array.from(x.match(/../g).map(b=>parseInt(b,16)));
export const housingBatchBytes=bytes;
const fields=['domain','basis','approvalId','issuerKeyId','epochId','epochAt','quotaPlanSha','geometryProofSha','maxHomes','maxPeople','issuedAt','expiresAt','allowed'];
const rowFields=['homeId','geometrySha','householdId','sourceDigest','district','settlementClass','cohort','memberCount'];
const exact=(x,k)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const get=(db,s,...a)=>db.prepare(s).bind(...a).first();
const fail=code=>({ok:false,code,writes:0});
export function createInitialHousingBatchOwner({db,readTrustedIssuer,validateCandidate,now=()=>Date.now()}={}){
 if(!db?.prepare||![readTrustedIssuer,validateCandidate,now].every(f=>typeof f==='function'))throw Error('trusted housing owner required');
 const valid=p=>exact(p,fields)&&p.domain==='world63-initial-public-occupancy-batch-v1'&&p.basis==='new-public-initial-occupancy-use-no-existing-title-or-lease-change'&&[p.approvalId,p.issuerKeyId,p.epochId].every(K)&&N(p.epochAt)&&H.test(p.quotaPlanSha)&&H.test(p.geometryProofSha)&&N(p.maxHomes)&&p.maxHomes>=1&&p.maxHomes<=1000&&N(p.maxPeople)&&p.maxPeople>=p.maxHomes&&p.maxPeople<=4*p.maxHomes&&N(p.issuedAt)&&N(p.expiresAt)&&p.expiresAt>p.issuedAt&&p.expiresAt-p.issuedAt<=86400000&&Array.isArray(p.allowed)&&p.allowed.length===p.maxHomes&&new Set(p.allowed.map(x=>x.homeId)).size===p.maxHomes&&new Set(p.allowed.map(x=>x.householdId)).size===p.maxHomes&&p.allowed.reduce((a,x)=>a+x.memberCount,0)===p.maxPeople&&p.allowed.every(x=>exact(x,rowFields)&&[x.homeId,x.householdId,x.district].every(K)&&[x.geometrySha,x.sourceDigest].every(y=>H.test(y))&&['main','satellite','town','village','hamlet','dispersed'].includes(x.settlementClass)&&['first','append'].includes(x.cohort)&&N(x.memberCount)&&x.memberCount>=1&&x.memberCount<=4);
 const read=(epochId,epochAt,id)=>get(db,'SELECT * FROM world63_initial_housing_batch_approval_v1 WHERE epoch_id=? AND epoch_at=? AND approval_id=?',epochId,epochAt,id);
 async function verify(p,signature){if(!valid(p)||!/^[0-9a-f]{128}$/.test(signature))return false;const k=await readTrustedIssuer(p.issuerKeyId,'housing-batch');return k?.valid===true&&!!k.publicKey&&await crypto.subtle.verify('Ed25519',k.publicKey,raw(signature),housingBatchBytes(p));}
 return Object.freeze({
  async register({scope:p,signature}={},authority){if(authority!==initialHousingBatchAuthority)return fail('owner-required');
   try{if(!await verify(p,signature))return fail('batch-signature-invalid');const h=await hash([p,signature]),prior=await read(p.epochId,p.epochAt,p.approvalId);if(prior)return prior.approval_hash===h?{ok:true,replayed:true,writes:0}:fail('batch-conflict');const t=now();if(!N(t)||t<p.issuedAt||t>=p.expiresAt)return fail('batch-expired');
    // Real candidate proof, not a grant that silently takes a private house.
    for(const v of p.allowed)if(await validateCandidate(p,v)!==true)return fail('batch-candidate-unverified');
    try{await db.prepare('INSERT INTO world63_initial_housing_batch_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(p.epochId,p.epochAt,p.approvalId,p.issuerKeyId,p.quotaPlanSha,p.geometryProofSha,p.maxHomes,p.maxPeople,p.issuedAt,p.expiresAt,t,canonical(p),signature,h).run()}catch{}
    const r=await read(p.epochId,p.epochAt,p.approvalId);return r?.approval_hash===h?{ok:true,writes:1,approvedHomes:p.maxHomes,approvedPeople:p.maxPeople}:fail('batch-cas-conflict');
   }catch{return fail('batch-unavailable')}
  },
  async revoke({grant:p,signature}={},authority){if(authority!==initialHousingBatchAuthority)return fail('owner-required');
   try{const keys=['domain','epochId','epochAt','approvalId','issuerKeyId','revocationReceipt','revokedAt'];if(!exact(p,keys)||p.domain!=='world63-initial-housing-batch-revocation-v1'||![p.epochId,p.approvalId,p.issuerKeyId,p.revocationReceipt].every(K)||!N(p.epochAt)||!N(p.revokedAt)||p.revokedAt>now()||!/^[0-9a-f]{128}$/.test(signature))return fail('revocation-invalid');
    const a=await read(p.epochId,p.epochAt,p.approvalId),k=await readTrustedIssuer(p.issuerKeyId,'housing-batch');if(!a||a.issuer_key_id!==p.issuerKeyId||k?.valid!==true||!await crypto.subtle.verify('Ed25519',k.publicKey,raw(signature),housingBatchBytes(p)))return fail('revocation-authority-required');
    const existing=await get(db,'SELECT * FROM world63_initial_housing_batch_revocation_v1 WHERE epoch_id=? AND epoch_at=? AND approval_id=?',p.epochId,p.epochAt,p.approvalId);if(existing)return existing.revocation_receipt===p.revocationReceipt&&existing.signature_hex===signature?{ok:true,replayed:true,writes:0}:fail('revocation-conflict');
    try{await db.prepare('INSERT INTO world63_initial_housing_batch_revocation_v1 VALUES(?,?,?,?,?,?)').bind(p.epochId,p.epochAt,p.approvalId,p.revocationReceipt,p.revokedAt,signature).run()}catch{}const r=await get(db,'SELECT * FROM world63_initial_housing_batch_revocation_v1 WHERE epoch_id=? AND epoch_at=? AND approval_id=?',p.epochId,p.epochAt,p.approvalId);return r?.signature_hex===signature?{ok:true,newAllocationsFrozen:true,existingRightsPreserved:true,writes:1}:fail('revocation-unavailable')
   }catch{return fail('revocation-unavailable')}
  },
  async decision(p,authority){if(authority!==initialHousingBatchAuthority)return null;
   try{const r=await read(p.epochId,p.epochAt,p.batchApprovalId);if(!r||now()<r.issued_at||now()>=r.expires_at||await get(db,'SELECT 1 revoked FROM world63_initial_housing_batch_revocation_v1 WHERE epoch_id=? AND epoch_at=? AND approval_id=?',p.epochId,p.epochAt,p.batchApprovalId))return null;
    const scope=JSON.parse(r.scope_json);if(!await verify(scope,r.signature_hex)||await hash([scope,r.signature_hex])!==r.approval_hash)return null;
    const registering=p.domain==='world63-physical-unit-registration-v1';const x=scope.allowed.find(a=>registering?a.homeId===p.homeId&&a.geometrySha===p.geometrySha:a.householdId===p.householdId&&a.district===p.district&&a.cohort===p.cohort&&a.memberCount===p.householdSize);
    if(!x||p.sourceDigest&&p.sourceDigest!==x.sourceDigest||p.homeId&&p.homeId!==x.homeId||p.geometrySha&&p.geometrySha!==x.geometrySha||p.settlementClass&&p.settlementClass!==x.settlementClass)return null;
    return {valid:true,batchApprovalId:p.batchApprovalId,decisionReceipt:p.decisionReceipt,initialHouseholdAuthorized:!registering,initialLifeStateAuthorized:!registering,publicOccupancyAuthorized:!registering,homeId:x.homeId,publicAvailabilityReceipt:'public-initial-use:'+r.approval_id+':'+x.homeId,householdId:x.householdId,basis:p.basis,worldVersion:p.worldVersion};
   }catch{return null}
  }
 });
}
