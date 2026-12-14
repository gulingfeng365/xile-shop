/** Select only the currently authorized independent source-station signer.
 * Do not use the latest row, a revoked key ID, or the historical v1 cache. */
import {createReusableV3SourceStationReader,sourceStationSignerScope,sameSourceStationSignerScope} from './c38-v3-source-station-seal.mjs';
import {createSourceStationSealStore} from './c38-v3-source-station-seal-store.mjs';
export const SOURCE_STATION_SIGNER_ROLE='source-station-seal';
const H=/^[a-f0-9]{64}$/,MAX=253402271999999;
const E=(x,a,b)=>Number.isSafeInteger(x)&&a<=x&&x<=b;
const need=(x,c)=>{if(!x)throw Error('active-source-station:'+c);};
const F=Object.freeze;
export function createActiveSourceStationSignerPolicy({readCurrentStationSigner,now=Date.now}={}){
 need([readCurrentStationSigner,now].every(x=>typeof x==='function'),'current-role-binding');
 async function current(){
  const at=now(),r=await readCurrentStationSigner();
  if(r===undefined||r===null)return null;
  if(r.verified!==true||r.role!==SOURCE_STATION_SIGNER_ROLE||typeof r.publicKey!=='string'||!H.test(r.publicKey)||
   !E(at,1,MAX)||!E(r.notBeforeUtcMs,1,at)||!E(r.notAfterUtcMs,at+1,MAX)||
   !(r.revokedAtUtcMs===null||E(r.revokedAtUtcMs,at+1,MAX)))return null;
  const signerScope=sourceStationSignerScope({keyId:r.keyId,evidenceVersion:r.evidenceVersion});
  return F({signerScope,publicKey:r.publicKey,notBeforeUtcMs:r.notBeforeUtcMs,notAfterUtcMs:Math.min(r.notAfterUtcMs,r.revokedAtUtcMs??MAX)});
 }
 async function isStationSealKeyActive({publicKey,signerScope,issuedAtUtcMs,expiresAtUtcMs}={}){
  const r=await current(),at=now();
  return r!==null&&r.publicKey===publicKey&&sameSourceStationSignerScope(r.signerScope,signerScope)&&
   E(issuedAtUtcMs,r.notBeforeUtcMs,at)&&E(expiresAtUtcMs,at+1,r.notAfterUtcMs);
 }
 return F({current,isStationSealKeyActive});
}

export function createCurrentV3SourceStationReader({db,readCurrentStationSigner,readPrivatePackage,readUniquenessCertificate,
 sourceAuditPublicKey,readPermanentArchive,now=Date.now}={}){
 const policy=createActiveSourceStationSignerPolicy({readCurrentStationSigner,now}),handles=new WeakMap();
 async function readSeal(sourceManifest){
  const saved=typeof readPermanentArchive==='function'?await readPermanentArchive(sourceManifest):null;
  const archived=saved?.verified===true&&saved.validUntilUtcMs===null&&saved.manifest===sourceManifest&&
   typeof saved.stationPublicKey==='string'&&H.test(saved.stationPublicKey)&&H.test(saved.stationSealRoot);
  const current=archived?{signerScope:sourceStationSignerScope({keyId:saved.sourceSignerKeyId,evidenceVersion:saved.sourceEvidenceVersion}),publicKey:saved.stationPublicKey}:await policy.current();
  if(!current)return null;
  const {signerScope,publicKey}=current;
  // Each reader seals its own in-memory handles to the scope at issuance.
  // readPart/verifySeal reconsult the current independent role, not the D1 row.
  const store=createSourceStationSealStore({db,signerScope});
  const read=createReusableV3SourceStationReader({readPrivatePackage,readUniquenessCertificate,readSourceStatus:store.readSourceStatus,
   readSealRecord:store.readSealRecord,readPartRecord:store.readPartRecord,sourceAuditPublicKey,stationSealPublicKey:publicKey,
   signerScope,isStationSealKeyActive:policy.isStationSealKeyActive,
   readPermanentSeal:archived?async h=>{
    const fresh=await readPermanentArchive(sourceManifest);
    return fresh?.verified===true&&fresh.validUntilUtcMs===null&&fresh.manifest===h.sourceManifest&&
     fresh.sourceId===h.sourceId&&fresh.stationSealRoot===h.sealRoot&&fresh.stationPublicKey===publicKey&&
     fresh.sourceSignerKeyId===signerScope.keyId&&fresh.sourceEvidenceVersion===signerScope.evidenceVersion;
   }:undefined,now});
  const result=await read.readSeal(sourceManifest);
  if(result)handles.set(result,read);
  return result;
 }
 function trusted(seal){const read=handles.get(seal);need(read,'unknown-handle');return read;}
 return F({readSeal,readPart:(seal,part)=>trusted(seal).readPart(seal,part),
  verifySeal:(seal)=>trusted(seal).verifySeal(seal),verifyPacked:(seal,part,packed)=>trusted(seal).verifyPacked(seal,part,packed)});
}

