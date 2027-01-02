// B0 public-only offline-signer packet. No signer, challenge issuer, session,
// provider, SQL, authority or route. Original #2918 is the only message encoder
// and proof verifier; all results explicitly nonauthorizing.
import {previewNonAuthorizingRootEnrollmentScope,previewNonAuthorizingRootEnrollmentMessage,reviewNonAuthorizingRootEnrollmentProof} from './world63-original-station-root-enrollment-prerequisite.mjs';
const PACKET='original-station-root-genesis-public-packet-v1',PROOF='original-station-root-genesis-public-proof-v1',DOMAIN='formal-official-map-root-genesis-proof-v1',ENCODING='canonical-json-utf8-hex',ALGORITHM='Ed25519';
const PK=Object.freeze(['source','algorithm','signingDomain','encoding','rootKeyId','publicKeyHex','publicKeySha256','descriptor','descriptorSha256','signingMessageHex','signingMessageSha256','transcriptSha256','previewOnly','authorizes','actualIndependentApprovalVerified','installs']);
const RK=Object.freeze(['source','rootKeyId','publicKeySha256','signingMessageSha256','packetTranscriptSha256','signatureHex','previewOnly','authorizes','actualIndependentApprovalVerified','installs']);
const H=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const S=v=>typeof v==='string'&&/^[a-f0-9]{128}$/.test(v);
const raw=v=>Uint8Array.from(v.match(/../g),x=>parseInt(x,16));
const hex=v=>Array.from(new Uint8Array(v),x=>x.toString(16).padStart(2,'0')).join('');
const sha=async v=>hex(await crypto.subtle.digest('SHA-256',v));
const enc=v=>new TextEncoder().encode(v);
const exact=(v,keys)=>{
 if(!v||Object.getPrototypeOf(v)!==Object.prototype)return null;
 const ks=Reflect.ownKeys(v);if(ks.length!==keys.length||ks.some(k=>typeof k!=='string'||!keys.includes(k)))return null;
 const ds=Object.getOwnPropertyDescriptors(v);
 if(keys.some(k=>!Object.hasOwn(ds,k)||!Object.hasOwn(ds[k],'value')||!ds[k].enumerable))return null;
 return Object.freeze(Object.fromEntries(keys.map(k=>[k,ds[k].value])));
};
const flags=Object.freeze({previewOnly:true,authorizes:false,actualIndependentApprovalVerified:false,installs:false});
const flagOK=x=>x.previewOnly===true&&x.authorizes===false&&x.actualIndependentApprovalVerified===false&&x.installs===false;
// Fixed transcript bytes bind every packet field other than descriptor contents
// (bound by descriptorSha256 and the original signed message) and the transcript
// digest itself. No raw session, authorization token or private material.
const transcriptBytes=p=>enc(JSON.stringify([p.source,p.algorithm,p.signingDomain,p.encoding,p.rootKeyId,p.publicKeyHex,p.publicKeySha256,p.descriptorSha256,p.signingMessageHex,p.signingMessageSha256,p.previewOnly,p.authorizes,p.actualIndependentApprovalVerified,p.installs]));
export async function packagePublicRootGenesisPreview(input,realMs,worldMs){
 try{
  const q=exact(input,['descriptor','independentScopeReview','publicKeyHex']);if(!q||!H(q.publicKeyHex))return null;
  // Freeze both native review shapes before any await. This proves shape only.
  const scope=previewNonAuthorizingRootEnrollmentScope(q.descriptor,q.independentScopeReview,realMs,worldMs);
  if(!scope)return null;const d=scope.descriptor,publicKeyHex=q.publicKeyHex;
  const message=await previewNonAuthorizingRootEnrollmentMessage(d,d,realMs,worldMs);
  if(!message||message.authorizes!==false||message.actualIndependentApprovalVerified!==false||message.previewOnly!==true||message.installs!==false)return null;
  const fingerprint=await sha(raw(publicKeyHex));if(fingerprint!==d.rootKeyHash)return null;
  const body=Object.freeze({source:PACKET,algorithm:ALGORITHM,signingDomain:DOMAIN,encoding:ENCODING,rootKeyId:d.rootKeyId,publicKeyHex,publicKeySha256:fingerprint,descriptor:d,descriptorSha256:message.descriptorSha256,signingMessageHex:message.signingMessageHex,signingMessageSha256:message.signingMessageSha256,...flags});
  return Object.freeze({...body,transcriptSha256:await sha(transcriptBytes(body))});
 }catch{return null}
}
// Strict self-contained packet verification plus fresh matching review scope.
// Reconstruct exact original bytes rather than trusting a packet hash by itself.
export async function inspectPublicRootGenesisPreview(packet,independentScopeReview,realMs,worldMs){
 try{
  const p=exact(packet,PK);if(!p||!flagOK(p)||p.source!==PACKET||p.algorithm!==ALGORITHM||p.signingDomain!==DOMAIN||p.encoding!==ENCODING||!H(p.transcriptSha256)||!H(p.publicKeyHex))return null;
  const rebuilt=await packagePublicRootGenesisPreview({descriptor:p.descriptor,independentScopeReview,publicKeyHex:p.publicKeyHex},realMs,worldMs);
  if(!rebuilt||PK.some(k=>k!=='descriptor'&&p[k]!==rebuilt[k]))return null;
  return rebuilt;
 }catch{return null}
}
// The external device returns only this strict public proof envelope; this
// function performs no signing and never accepts arbitrary message bytes.
// expectedPacketTranscriptSha256 is the original preview's pinned digest,
// not a claim of actual authorization. A new/rehashed packet cannot replace it.
export async function importPublicRootGenesisPreviewProof(input,realMs,worldMs){
 try{
  const q=exact(input,['packet','proof','independentScopeReview','expectedPacketTranscriptSha256']);if(!q||!H(q.expectedPacketTranscriptSha256))return null;
  const p=exact(q.packet,PK),r=exact(q.proof,RK);if(!p||!r||!flagOK(r)||r.source!==PROOF||!S(r.signatureHex)||r.packetTranscriptSha256!==q.expectedPacketTranscriptSha256||p.transcriptSha256!==q.expectedPacketTranscriptSha256)return null;
  const scope=previewNonAuthorizingRootEnrollmentScope(p.descriptor,q.independentScopeReview,realMs,worldMs);if(!scope)return null;
  const packet=await inspectPublicRootGenesisPreview(p,scope.descriptor,realMs,worldMs);
  if(!packet||packet.transcriptSha256!==q.expectedPacketTranscriptSha256||r.rootKeyId!==packet.rootKeyId||r.publicKeySha256!==packet.publicKeySha256||r.signingMessageSha256!==packet.signingMessageSha256)return null;
  const review=await reviewNonAuthorizingRootEnrollmentProof({descriptor:packet.descriptor,independentScopeReview:scope.descriptor,publicKeyHex:packet.publicKeyHex,proofHex:r.signatureHex},realMs,worldMs);
  if(!review||review.proofOfPossessionValid!==true||review.authorizes!==false||review.actualIndependentApprovalVerified!==false||review.installs!==false||review.descriptorHash!==packet.descriptorSha256||review.publicKeyHash!==packet.publicKeySha256||!H(review.proofHash)||review.reviewOnlyAtRealMs!==realMs||review.reviewOnlyAtWorldMs!==worldMs||review.mustRecheckAtNativeCommit!==true)return null;
  return Object.freeze({source:PROOF,packetTranscriptSha256:packet.transcriptSha256,publicKeySha256:packet.publicKeySha256,descriptorSha256:packet.descriptorSha256,signingMessageSha256:packet.signingMessageSha256,proofHash:review.proofHash,proofOfPossessionValid:true,reviewOnlyAtRealMs:realMs,reviewOnlyAtWorldMs:worldMs,mustRecheckAtNativeCommit:true,...flags});
 }catch{return null}
}
// Public, non-authorizing envelope template. Signature is intentionally absent;
// an external device must actually produce it for the exact message.
export async function previewPublicRootGenesisProofEnvelope(packet,independentScopeReview,realMs,worldMs){
 const p=await inspectPublicRootGenesisPreview(packet,independentScopeReview,realMs,worldMs);
 return p?Object.freeze({source:PROOF,rootKeyId:p.rootKeyId,publicKeySha256:p.publicKeySha256,signingMessageSha256:p.signingMessageSha256,packetTranscriptSha256:p.transcriptSha256,...flags}):null;
}
