// Source-only review prerequisite for original formal-map root genesis.
// Reuses raw lower-case Ed25519 public-key/signature representation and canonical
// signed JSON conventions of #2442. No key generation, signing, DB, route or provider.
export const originalStationRootEnrollmentProviderReady=()=>false;
export const createOriginalStationRootEnrollmentOwner=()=>null;
export const originalRootEnrollmentNativePrerequisite=Object.freeze({
 source:'original-station-root-enrollment-native-required-v1',
 originalDomain:'formal-official-signed-map',
 oneOperation:'enroll-root-genesis',
 actualIndependentStationApprovalRequired:true,
 actualOriginalHighestStationA2SessionRequired:true,
 actualExternalRootProviderRequired:true,
 originalSameFormalDatabaseAtomicWriteRequired:true,
 actualCurrentEpochWorldHeadAndDeploymentFenceRequired:true,
 absenceOfAnyPriorRootAcrossOriginalStationDatabaseEpochsRequired:true,
 sameRequestOneUseApprovalAndChallengeRequired:true,
 previousGeneration:0,newGeneration:1,previousEventHash:null,
 operationIsNotGrantOrMapRelease:true,approvalProviderReady:false,
 retainsHistoricalRootsAndRevocations:true,installsAuthority:false
});
// Compatibility with accepted #2795 Stage A event schema; no executable SQL.
// A real owner must derive these fields from its independent durable approval
// and currently authenticated native request. The table stores hashes only;
// the original approved public key and signed proof must remain retrievable
// from the independently trusted external provider, never from a caller.
export const originalRootEnrollmentLedgerShapeContract=Object.freeze({
 table:'world63_original_station_map_grant_events_v1',
 streamKind:'root',streamId:'root',generation:1,previousEventHash:null,
 rootGeneration:1,rootEventHashEqualsEventHash:true,revoked:0,
 nullFields:Object.freeze(['grant_hash','scope_hash','expires_real_ms','expires_world_ms']),
 eventHashBinds:Object.freeze(['canonical reviewed descriptor','public key fingerprint','proof-of-possession signature hash','independent approval identity and hash']),
 beforeAtomicWrite:Object.freeze(['current original highest-station A2 same-request session fence','trusted independent original approval and one-use challenge, exact current real/world expiry','current original DB identity, epoch, world version/body hash and deployment','no previous root in any epoch for original station and formal DB, no duplicate event or independent request/approval replay']),
 afterAtomicWrite:Object.freeze(['exactly one append-only genesis event or abort','original prior history remains immutable','independent approval/challenge consumed under same original transaction authority','final exact persisted root generation, event hash and currently authenticated owner scope']),
 rotationOrRevocationRequiresDistinctOriginalApproval:true,
 sourceOnly:true,authorizesWrite:false
});
const F=Object.freeze(['source','authorityDomain','operation','stationUid','formalDatabaseHash','epochId','epochAt','worldVersion','worldBodyHash','worldMs','deploymentId','entryModuleHash','runtimeModuleHash','workerModuleHash','requestId','rootKeyId','rootKeyHash','expectedRootGeneration','expectedRootEventHash','rootGeneration','challengeId','challengeHash','originalStationRootEnrollmentApprovalId','originalStationRootEnrollmentApprovalHash','issuedRealMs','expiresRealMs','expiresWorldMs']);
const K=v=>typeof v==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(v);
const H=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const N=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const exactData=(v,keys)=>{
 if(!v||Object.getPrototypeOf(v)!==Object.prototype)return null;
 const actual=Reflect.ownKeys(v);if(actual.length!==keys.length||actual.some(k=>typeof k!=='string'||!keys.includes(k)))return null;
 const d=Object.getOwnPropertyDescriptors(v);
 if(keys.some(k=>!Object.hasOwn(d,k)||!Object.hasOwn(d[k],'value')||!d[k].enumerable))return null;
 return Object.freeze(Object.fromEntries(keys.map(k=>[k,d[k].value])));
};
const primitive=v=>v===null||['string','number','boolean'].includes(typeof v);
const canonical=v=>JSON.stringify(Array.isArray(v)?v.map(x=>x&&typeof x==='object'?JSON.parse(canonical(x)):x):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const unhex=v=>typeof v==='string'&&/^(?:[a-f0-9]{2})+$/.test(v)?Uint8Array.from(v.match(/../g),b=>parseInt(b,16)):null;
const hex=v=>Array.from(new Uint8Array(v),x=>x.toString(16).padStart(2,'0')).join('');
const enc=v=>new TextEncoder().encode(v);
const rootGenesisMessageBytes=d=>enc(canonical(['formal-official-map-root-genesis-proof-v1',d.rootKeyId,d]));
const sha=async v=>hex(await crypto.subtle.digest('SHA-256',v));
const valid=(d,realMs,worldMs)=>{
 if(!d||F.some(k=>!primitive(d[k]))||!N(realMs)||!N(worldMs))return false;
 if(d.source!=='original-station-root-genesis-enrollment-v1'||d.authorityDomain!=='formal-official-signed-map'||d.operation!=='enroll-root-genesis'||d.expectedRootGeneration!==0||d.expectedRootEventHash!==null||d.rootGeneration!==1)return false;
 if(!['stationUid','deploymentId','requestId','rootKeyId','challengeId','originalStationRootEnrollmentApprovalId'].every(k=>K(d[k]))||typeof d.epochId!=='string'||!/^national-initial-world\.formal\.v[12]$/.test(d.epochId))return false;
 if(!['formalDatabaseHash','worldBodyHash','entryModuleHash','runtimeModuleHash','workerModuleHash','rootKeyHash','challengeHash','originalStationRootEnrollmentApprovalHash'].every(k=>H(d[k])))return false;
 if(!N(d.epochAt,1)||!N(d.worldVersion,1)||!N(d.worldMs,d.epochAt)||worldMs!==d.worldMs||!N(d.issuedRealMs)||d.issuedRealMs>realMs||!N(d.expiresRealMs,realMs+1)||d.expiresRealMs-d.issuedRealMs>600000||!N(d.expiresWorldMs,worldMs+1))return false;
 return true;
};
// Shape comparison is NOT proof of approval. The actual independent station
// authority and private same-request A2 fence must be supplied by the original
// native owner; no caller object, callback or possession proof can mint it.
export function previewNonAuthorizingRootEnrollmentScope(descriptor,independentScopeReview,realMs,worldMs){
 try{const a=exactData(descriptor,F),b=exactData(independentScopeReview,F);
 if(!valid(a,realMs,worldMs)||!valid(b,realMs,worldMs)||canonical(a)!==canonical(b))return null;
 return Object.freeze({descriptor:a,scopeReviewMatched:true,actualIndependentApprovalVerified:false,authorizes:false,installs:false});
 }catch{return null}
}
async function verifyPublicProof(publicKeyBytes,signatureBytes,message){
 if(!(publicKeyBytes instanceof Uint8Array)||publicKeyBytes.length!==32||!(signatureBytes instanceof Uint8Array)||signatureBytes.length!==64||!(message instanceof Uint8Array))return false;
 try{const key=await crypto.subtle.importKey('raw',publicKeyBytes,'Ed25519',false,['verify']);return await crypto.subtle.verify('Ed25519',key,signatureBytes,message)}catch{return false}
}
// Public-only preview for the exact B1 domain/message shared by the verifier.
// A caller cannot ask for arbitrary messages. This is not an approval, proof,
// signing capability, actual provider, native challenge or enrollment.
export async function previewNonAuthorizingRootEnrollmentMessage(descriptor,independentScopeReview,realMs,worldMs){
 try{
  const p=previewNonAuthorizingRootEnrollmentScope(descriptor,independentScopeReview,realMs,worldMs);
  if(!p)return null;
  const d=p.descriptor,message=rootGenesisMessageBytes(d);
  return Object.freeze({descriptor:d,descriptorSha256:await sha(enc(canonical(d))),signingMessageHex:hex(message),signingMessageSha256:await sha(message),previewOnly:true,authorizes:false,actualIndependentApprovalVerified:false,installs:false});
 }catch{return null}
}
// Public proof-of-possession over exact reviewed descriptor. No private key,
// no signature generation, no root row write. Even a valid proof is never
// the independent trusted original station authorization of that root.
export async function reviewNonAuthorizingRootEnrollmentProof(input,realMs,worldMs){
 try{
  const q=exactData(input,['descriptor','independentScopeReview','publicKeyHex','proofHex']);
  if(!q||!H(q.publicKeyHex)||typeof q.proofHex!=='string'||!/^[a-f0-9]{128}$/.test(q.proofHex))return null;
  const p=previewNonAuthorizingRootEnrollmentScope(q.descriptor,q.independentScopeReview,realMs,worldMs);
  if(!p)return null;const d=p.descriptor,pk=unhex(q.publicKeyHex),sig=unhex(q.proofHex);
  const fingerprint=await sha(pk);if(fingerprint!==d.rootKeyHash)return null;
  const message=rootGenesisMessageBytes(d);
  if(!await verifyPublicProof(pk,sig,message))return null;
  return Object.freeze({descriptorHash:await sha(enc(canonical(d))),publicKeyHash:fingerprint,proofHash:await sha(sig),proofOfPossessionValid:true,reviewOnlyAtRealMs:realMs,reviewOnlyAtWorldMs:worldMs,mustRecheckAtNativeCommit:true,actualIndependentApprovalVerified:false,authorizes:false,installs:false});
 }catch{return null}
}
// No SQL, no statement, no writer. The later real lifecycle must atomically
// prove no previous root anywhere in the original station+DB history (including
// prior epochs), exact current native session/world/deployment, non-replayed
// approval+challenge and unique request, then insert one immutable genesis event
// and re-read exact committed head. Any conflict/revocation/expiry rolls back.
// Rotation/revoke has a distinct separately authorized workflow; this genesis
// review cannot reactivate a revoked root or authorize a new epoch automatically.
