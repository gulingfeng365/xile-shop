import assert from 'node:assert/strict';
import {MAP_VERSION_V3,PHYSICAL_V3,SCOPE_V3,ONLINE_V3,stationIdsV3,directoryRootV3} from '../official-national-station-v3.mjs';
import {crosswalkRootV3} from './official-r-launch-projection-v3.mjs';
import {STATION_INDEX_V3,LIVE_ROLL_V3,readV3Phase,createV3StationAuthority,stationV3AttestationBytes} from './official-national-station-authority-v3.mjs';
import {stationV3IndexCandidate,stationV3IndexApprovalBytes} from './official-station-evidence-store-v3.mjs';
import {createV3OnlineStationRoleSigner,createV3OnlineStationAttestationAuthority} from './v3-online-station-attestation.mjs';
import {createVerifiedV3OnlineStationEvidenceReader} from './v3-online-station-runtime-reader.mjs';
const H=c=>c.repeat(64),id='c38-ref-00000000-0000-4000-8000-000000000007',hex=x=>Buffer.from(x).toString('hex');
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
let raw={id,registry:H('a'),commitment:H('b'),npcManifest:H('c'),frozenWorldMs:1767225600000,snapshotRoot:H('d'),authorityPin:H('e'),playerRollRoot:H('f'),
 planDigest:H('0'),clockRevision:1,opensAtUtcMs:11000,closesAtUtcMs:14000,npcRegistered:2,playerRegistered:1,partCount:500,
 directoryRoot:await directoryRootV3(),sourceContestId:id,verified:true,confirmed:true,ownerGrantVerified:true,
 packageVerified:true,rollKind:LIVE_ROLL_V3,kind:'referendum',scope:SCOPE_V3,mappingVersion:MAP_VERSION_V3,environment:'production',preview:false,
 revoked:false,phase:'npc-background',processingOnly:true,published:true,publicationSealVerified:true,closureSealVerified:false,
 closedAtUtcMs:null,publishedAtUtcMs:10000,publicationSealRoot:H('1'),nowUtcMs:15000,activeKeyIds:['dir','roll'],
 onlineReleasePlanDigest:H('0'),onlineReleaseIssueDigest:H('2'),processingExpiresAtUtcMs:16000};
raw.crosswalkRoot=await crosswalkRootV3(raw);
const readNpcBackgroundRelease=async i=>{assert.equal(i,id);return {...raw};};
const readPrimaryPin=i=>readV3Phase(readNpcBackgroundRelease,i,'npc-background');
const readLegacyPin=async i=>{assert.equal(i,id);return {...raw,phase:'closed-sealed',closedAtUtcMs:15000,closureSealVerified:true,closureSealRoot:H('3')};};
const readPrecertificateRelease=async i=>{assert.equal(i,id);return {...raw,phase:'awaiting-wall-certificate'};};
const stationIds=[...stationIdsV3(),ONLINE_V3],index={...raw,format:STATION_INDEX_V3,
 stations:stationIds.map((x,i)=>({id:x,rollRoot:i===PHYSICAL_V3?raw.playerRollRoot:H('4'),registered:{player:i===PHYSICAL_V3?1:0,politicalNpc:i===0?2:0}}))};
const partitionDoc=JSON.stringify({...raw,format:'xile-frozen-c38-station-partitions/3'}),partitionRoot=await digest(partitionDoc);
const indexCandidate=await stationV3IndexCandidate(raw,index);
const ro=[];for(const [i,keyId] of raw.activeKeyIds.entries()){
 const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 ro.push({pair,role:{keyId,role:['directory','roll-witness'][i],custodianId:'c'+i,notBeforeUtcMs:9000,notAfterUtcMs:16050,revokedAtUtcMs:null,
  publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey))}});
}
const roleKeys=ro.map(x=>x.role),saved=new Map(),readRecord=async (i,k)=>i===id?saved.get(k):null;
const readCandidate=async (kind,i,pin)=>({verified:true,id:i,kind,release:pin,...(kind==='crosswalk'?{}:{planRoot:indexCandidate.planRoot}),
 ...(kind==='station-plan'?{payload:indexCandidate.payload}:kind==='partitions'?{partitionRoot}:{})});
const lens=createV3OnlineStationAttestationAuthority({readPrimaryPin,readCandidate,readRecord,roleKeys,
 writeRecord:async ({kind},v)=>saved.set(kind,v)});
const signers=ro.map(({pair,role})=>createV3OnlineStationRoleSigner({role:role.role,keyId:role.keyId,roleKeys,enabled:true,readPrimaryPin,
 readIndependentCandidate:readCandidate,signBytes:async b=>hex(await crypto.subtle.sign('Ed25519',pair.privateKey,b))}));
let damage=false;
const reader=createVerifiedV3OnlineStationEvidenceReader({readNpcBackgroundRelease,readRecord,roleKeys,
 readArtifact:async(i,root)=>i===id&&root===partitionRoot?partitionDoc+(damage?'\n':''):null});
let legacyCalls=0;
const makeAuthority=(hasOnlineMarker,readVerifiedOnlineProof)=>createV3StationAuthority({roleKeys,readBoundRelease:readLegacyPin,
 readNpcBackgroundRelease,readPrecertificateRelease,hasOnlineMarker,readVerifiedOnlineProof,
 readAttestation:async()=>{legacyCalls++;return null;},readVerifiedV3StationPlan:reader.readStationPlan,verifyPartitionCandidate:async()=>null});
const authority=makeAuthority(async()=>true,reader.readProof);
await assert.rejects(authority.readNpcBackgroundPin(id),/native-derived evidence pending/);
assert.equal(legacyCalls,0);
for(const kind of ['crosswalk','station-plan','partitions'])await lens.register(kind,id,await Promise.all(signers.map(f=>f(kind,id))));
assert.equal((await authority.readNpcBackgroundPin(id)).partitionRoot,partitionRoot);
const wall=await authority.readPublicationPinForWallSeal(id);
assert.equal(wall.publicationSealRoot,raw.publicationSealRoot);
assert.equal(wall.processingExpiresAtUtcMs,raw.processingExpiresAtUtcMs);
assert.equal(wall.onlineReleaseIssueDigest,raw.onlineReleaseIssueDigest);
assert.equal((await authority.readClosedPartitions({id,registry:raw.registry,commitment:raw.commitment,closedAtUtcMs:15000,planRoot:indexCandidate.planRoot})).plan.stations.length,2081);
assert.equal(legacyCalls,0);
const legacy=makeAuthority(async()=>false,reader.readProof);
await assert.rejects(legacy.readPublicationPinForWallSeal(id),/missing-independent-attestations/);
assert.equal(legacyCalls,1);
assert.throws(()=>stationV3IndexApprovalBytes({pin:raw,planRoot:indexCandidate.planRoot,role:'directory',keyId:'dir',signedAtUtcMs:raw.nowUtcMs}),/index-signature-context/);
const wrong={...saved.get('partitions'),proofs:saved.get('crosswalk').proofs};
saved.set('partitions',wrong);
await assert.rejects(authority.readNpcBackgroundPin(id),/independent-online-proof-invalid/);
assert.equal(legacyCalls,1);
await assert.rejects(authority.readPublicationPinForWallSeal(id),/independent-online-proof-invalid/);
saved.delete('partitions');
await lens.register('partitions',id,await Promise.all(signers.map(f=>f('partitions',id))));
damage=true;
await assert.rejects(authority.readNpcBackgroundPin(id),/immutable partition receipt/);
damage=false;
raw={...raw,nowUtcMs:16000};
await assert.rejects(authority.readPublicationPinForWallSeal(id),/exact-npc-background-marker/);
console.log('runtime integration: exact marker-selected Ed25519 station proofs for NPC turnout and wall close; no legacy fallback; partition malformation and expiry reject');
