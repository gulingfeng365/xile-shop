// Worker-only factory. Do not include a private key in the Pages bundle.
// Supply currentUser(), sha256() from the existing Worker and the authenticated
// service-binding verifiers. No request parameters are authority. The owner
// must supply the existing voterTag as X-Xile-Civic-Session; publish has no body.
// Keep legacy non-C38 voting separate. Filter c38-ref-* before legacy LIMIT;
// never fall back from a blocked new request to player-only publication.
const origin='https://xn--fjqs1p.shop', scope='official-c38-joint-release';
const hash=/^[a-f0-9]{64}$/;
const off=Object.freeze({scope,confirmed:false,status:'disabled'});
export function createOfficialAuthority({currentUser,sha256,env,readVerifiedRelease,verifySignerCustody,ownerApprovalMode}={}){
 const sessions=new WeakMap();
 const bound=()=>typeof currentUser==='function'&&typeof sha256==='function'&&
   typeof env?.XILE_OWNER_UID==='string'&&env.XILE_OWNER_UID.trim()!==''&&
   ['XILE_DB','XILE_ELECTION_DB','XILE_WORLD_DB'].every(k=>typeof env[k]?.prepare==='function')&&
   typeof readVerifiedRelease==='function'&&typeof verifySignerCustody==='function';
 async function readReleaseState(id) {
   if(!bound()||typeof id!=='string'||!/^c38-ref-[A-Za-z0-9_-]{1,54}$/.test(id))return off;
   try{
     const seal=await readVerifiedRelease(id);
     if(seal?.scope!==scope||seal.status!=='enabled'||seal.confirmed!==true||seal.environment!=='production'||
       seal.id!==id||!hash.test(seal.releaseDigest)||!hash.test(seal.trustRoot)||seal.preview!==false||
       typeof seal.planDigest!=='string'||!hash.test(seal.planDigest)||typeof seal.npcAuthorityDigest!=='string'||!hash.test(seal.npcAuthorityDigest)||
       !Number.isSafeInteger(seal.expiresAtUtcMs)||Date.now()>=seal.expiresAtUtcMs)return off;
     const proof=await verifySignerCustody({id,releaseDigest:seal.releaseDigest,trustRoot:seal.trustRoot});
     if(proof?.verified!==true||proof.id!==id||proof.releaseDigest!==seal.releaseDigest||proof.trustRoot!==seal.trustRoot||
       proof.revoked!==false||
       !['single-owner-v1',undefined].includes(proof.approvalMode)||
       (ownerApprovalMode!==undefined&&proof.approvalMode!==ownerApprovalMode)||
       (proof.approvalMode==='single-owner-v1'?
        proof.ownerUid!==env.XILE_OWNER_UID||typeof proof.ownerPublicKeyDigest!=='string'||!hash.test(proof.ownerPublicKeyDigest)||
        !Array.isArray(proof.signerPublicKeyDigests)||proof.signerPublicKeyDigests.length!==3||
        !proof.signerPublicKeyDigests.every(k=>typeof k==='string'&&hash.test(k))||
        new Set([proof.ownerPublicKeyDigest,...proof.signerPublicKeyDigests]).size!==4:
        (verifySignerCustody?.mode==='single-owner-v1'||!hash.test(proof.auditorPublicKeyDigest)||
          !hash.test(proof.custodianPublicKeyDigest)||proof.auditorPublicKeyDigest===proof.custodianPublicKeyDigest))||
       !Number.isSafeInteger(proof.expiresAtUtcMs)||Date.now()>=Math.min(proof.expiresAtUtcMs,seal.expiresAtUtcMs))return off;
     return Object.freeze({scope,confirmed:true,status:'enabled',releaseDigest:seal.releaseDigest,id,planDigest:seal.planDigest,npcAuthorityDigest:seal.npcAuthorityDigest});
   }catch{return off;}
 }
 async function check(r,action){
   if(!['publish','revoke'].includes(action)||!bound()||r.method!=='POST'||r.headers.get('Origin')!==origin||r.body!==null)return null;
   const u=new URL(r.url),m=/^\/api\/admin\/governance\/referendums\/(c38-ref-[A-Za-z0-9_-]{1,54})\/(publish|revoke)$/.exec(u.pathname);
   if(!m||m[2]!==action||u.origin!==origin||u.search||u.hash||['cross-site','same-site'].includes(r.headers.get('Sec-Fetch-Site')))return null;
   const tag=r.headers.get('X-Xile-Civic-Session');
   if(!hash.test(tag??''))return null;
   const a=await currentUser(r,env);
   if(a?.error||a?.user?.id!==env.XILE_OWNER_UID||!hash.test(a?.tokenHash??''))return null;
   const want=await sha256(JSON.stringify(['civic-session-v1',a.user.id,a.tokenHash]));
   if(!hash.test(want??''))return null;
   let diff=0;for(let i=0;i<64;i++)diff|=tag.charCodeAt(i)^want.charCodeAt(i);
   if(diff!==0)return null;
   const release=await readReleaseState(m[1]);
   return release.confirmed?{request:r,id:m[1],action,releaseDigest:release.releaseDigest}:null;
 }
 async function authenticateOwner(request,action='publish'){
   try{
    const a=await check(request,action); if(!a)return null;
    const capability=Object.freeze({});sessions.set(capability,a);return capability;
   }catch{return null;}
 }
 // Use per-request, per-contest. authorizeFor must be bound to the same contest
 // supplied by the publisher to its administrative gate; recheck before commit.
 const authorizeFor=id=>async capability=>{
   try{
    const prev=sessions.get(capability);if(!prev||prev.id!==id||prev.action!=='publish')return null;
    const next=await check(prev.request,'publish');if(!next||next.id!==id||prev.releaseDigest!==next.releaseDigest)return null;
    return Object.freeze({verified:true,role:'superadmin',officialId:env.XILE_OWNER_UID,allowed:Object.freeze(['publish-referendum'])});
   }catch{return null;}
 };
 return Object.freeze({readReleaseState,authenticateOwner,authorizeFor});
}
