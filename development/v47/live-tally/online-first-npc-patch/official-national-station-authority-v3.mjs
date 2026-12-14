import {v3RosterSource} from './c38-v3-verified-roster-binding.mjs';
// V3 control plane. No fetch route. All readers below are privileged, and
// historical reference-audit results are intentionally not an accepted source.
import {MAP_VERSION_V3,SCOPE_V3,ONLINE_V3,PHYSICAL_V3,directoryRootV3,stationIdsV3} from './official-national-station-v3.mjs';
import {crosswalkRootV3} from './official-r-launch-projection-v3.mjs';
export const ATTEST_FORMAT_V3='xile-official-national-station-attestation/3';
export const LIVE_ROLL_V3='new-contest-signed-roll-v1';
export const STATION_INDEX_V3='xile-official-station-index/3';
const HEX=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/,K=/^[A-Za-z0-9_-]{1,64}$/,
 ID=/^c38-ref-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const roles=Object.freeze(['directory','roll-witness']),keys=['id','registry','commitment','npcManifest','frozenWorldMs','snapshotRoot','authorityPin',
 'playerRollRoot','planDigest','clockRevision','opensAtUtcMs','closesAtUtcMs','npcRegistered','playerRegistered','partCount',
 'directoryRoot','crosswalkRoot'];
const hashKeys=['registry','commitment','npcManifest','snapshotRoot','authorityPin','playerRollRoot','planDigest','directoryRoot','crosswalkRoot'];
const selected=(x,fields)=>Object.fromEntries(fields.map(k=>[k,x?.[k]]));
const matches=(a,b,fields)=>fields.every(k=>a?.[k]===b?.[k]);
const is=(x,re)=>typeof x==='string'&&re.test(x);
const n=(v,lo,hi)=>Number.isSafeInteger(v)&&lo<=v&&v<=hi;
const time=x=>n(x,0,253402271999999);
const need=(x,m)=>{if(!x)throw Error('v3-station-authority:'+m);};
const enc=new TextEncoder(),F=Object.freeze;
const bytes=x=>Uint8Array.from(x.match(/../g),n=>parseInt(n,16));
const stationIds=stationIdsV3();

function pinShape(a){
 need(is(a?.id,ID)&&hashKeys.every(k=>is(a[k],HEX))&&time(a.frozenWorldMs)&&
   n(a.clockRevision,1,2147483647)&&time(a.opensAtUtcMs)&&n(a.closesAtUtcMs,a.opensAtUtcMs+1,253402271999999)&&
   n(a.playerRegistered,0,1000)&&n(a.npcRegistered,0,100000000)&&n(a.partCount,500,2000),'release-pin');
 return selected(a,keys);
}
async function roots(pin){
 need(await directoryRootV3()===pin.directoryRoot&&await crosswalkRootV3(pin)===pin.crosswalkRoot,'directory-or-crosswalk-root');
}
function signedBody(kind,pin,extra={}){
 need(kind==='crosswalk'||kind==='partitions','wrong-signing-lane');
 let more={};
 if(kind==='partitions'){
  need(is(extra.planRoot,HEX)&&is(extra.partitionRoot,HEX),'missing-station-plan');
  more=selected(extra,['planRoot','partitionRoot']);
 }else need(extra.planRoot===undefined&&extra.partitionRoot===undefined,'crosswalk-signature-is-not-a-partitions-signature');
 return F({format:ATTEST_FORMAT_V3,kind,rollKind:LIVE_ROLL_V3,scope:SCOPE_V3,mappingVersion:MAP_VERSION_V3,onlineStationId:ONLINE_V3,
   ...pinShape(pin),...more});
}
export async function stationV3AttestationBytes({kind,approval,role,keyId,signedAtUtcMs}={}){
 need(roles.includes(role)&&is(keyId,K)&&time(signedAtUtcMs),'signer-context');
 const a=signedBody(kind,approval,approval);await roots(a);
 need(signedAtUtcMs<a.opensAtUtcMs,'not-a-preopening-attestation');
 return enc.encode(JSON.stringify([ATTEST_FORMAT_V3,kind,role,keyId,signedAtUtcMs,a]));
}

// readBoundRelease must cryptographically confirm the actual owner grant and
// live package for THIS contest, use authoritative wall UTC for its window,
// and read current revocation, publication and ballot closure on primary.
export async function readV3Phase(readBoundRelease,id,phase){
 need(typeof readBoundRelease==='function'&&is(id,ID)&&['prepare','published','closed','closure-source','npc-background'].includes(phase),'phase-input');
 const a=await readBoundRelease(id),pin=pinShape(a);await roots(pin);
 need(pin.id===id&&a.verified===true&&a.confirmed===true&&a.ownerGrantVerified===true&&
  a.packageVerified===true&&a.rollKind===LIVE_ROLL_V3&&
  (a.rosterBinding?v3RosterSource(a).id===a.sourceContestId:a.sourceContestId===id)&&
  a.kind==='referendum'&&a.scope===SCOPE_V3&&a.mappingVersion===MAP_VERSION_V3&&a.environment==='production'&&
  a.preview===false&&a.revoked===false&&time(a.nowUtcMs)&&Array.isArray(a.activeKeyIds)&&a.activeKeyIds.length<=32&&
  new Set(a.activeKeyIds).size===a.activeKeyIds.length&&a.activeKeyIds.every(x=>is(x,K)),'not-a-verified-new-v3-release');
 if(phase==='prepare') need(a.phase==='prepared-unopened'&&a.published===false&&a.publicationSealVerified===false&&
   a.closedAtUtcMs===null&&a.nowUtcMs<pin.opensAtUtcMs,'preopening-phase-only');
 else if(phase==='published') need(['published-unopened','voting'].includes(a.phase)&&a.published===true&&
   a.publicationSealVerified===true&&a.closedAtUtcMs===null&&a.nowUtcMs<pin.closesAtUtcMs&&n(a.publishedAtUtcMs,0,Math.min(pin.opensAtUtcMs,a.nowUtcMs))&&
   (a.phase==='published-unopened'?a.nowUtcMs<pin.opensAtUtcMs:a.nowUtcMs>=pin.opensAtUtcMs),'verified-published-open-window-required');
 else if(phase==='npc-background') need(a.phase==='npc-background'&&a.processingOnly===true&&
   a.published===true&&a.publicationSealVerified===true&&a.closureSealVerified===false&&a.closedAtUtcMs===null&&
   is(a.publicationSealRoot,HEX)&&a.onlineReleasePlanDigest===pin.planDigest&&is(a.onlineReleaseIssueDigest,HEX)&&n(a.processingExpiresAtUtcMs,a.nowUtcMs+1,253402271999999)&&
   n(a.publishedAtUtcMs,0,Math.min(pin.opensAtUtcMs,a.nowUtcMs)),'exact-npc-background-marker-required');
 else if(phase==='closure-source') need(a.phase==='awaiting-wall-certificate'&&a.published===true&&
   a.publicationSealVerified===true&&a.closureSealVerified===false&&a.nowUtcMs>=pin.closesAtUtcMs&&
   n(a.publishedAtUtcMs,0,pin.opensAtUtcMs)&&a.closedAtUtcMs===null&&is(a.publicationSealRoot,HEX),'independent-formal-publication-required-at-cutoff');
 else need(a.phase==='closed-sealed'&&a.published===true&&a.publicationSealVerified===true&&a.closureSealVerified===true&&
   n(a.closedAtUtcMs,pin.closesAtUtcMs,a.nowUtcMs)&&n(a.publishedAtUtcMs,0,pin.opensAtUtcMs)&&is(a.closureSealRoot,HEX),'verified-closed-phase-required');
 return F({...pin,...(a.rosterBinding?{rosterBinding:a.rosterBinding,sourceClockRevision:a.sourceClockRevision}:{}),nowUtcMs:a.nowUtcMs,activeKeyIds:F([...a.activeKeyIds]),closedAtUtcMs:a.closedAtUtcMs,
   publishedAtUtcMs:phase==='prepare'?null:a.publishedAtUtcMs,publicationSealRoot:a.publicationSealRoot??null,
   closureSealRoot:phase==='closed'?a.closureSealRoot:null,phase,
   ...(phase==='npc-background'?{onlineReleasePlanDigest:a.onlineReleasePlanDigest,
    onlineReleaseIssueDigest:a.onlineReleaseIssueDigest,processingOnly:true,processingExpiresAtUtcMs:a.processingExpiresAtUtcMs,
    verified:true,published:true,publicationSealVerified:true,revoked:false}:{})});
}
function exactRecord(kind,approval,pin){
 const e=signedBody(kind,pin,approval);
 need(JSON.stringify(e)===JSON.stringify(approval),'noncanonical-or-wrong-release-attestation');return e;
}
function makeKeyring(config){
 need(Array.isArray(config)&&config.length>=2&&config.length<=32,'independent-trust-roles-required');
 const map=new Map(),material=new Set(),roleSet=new Set();
 for(const s of config){
  need(s&&is(s.keyId,K)&&is(s.publicKey,HEX)&&is(s.custodianId,K)&&roles.includes(s.role)&&time(s.notBeforeUtcMs)&&
   n(s.notAfterUtcMs,s.notBeforeUtcMs+1,253402271999999)&&(s.revokedAtUtcMs===null||n(s.revokedAtUtcMs,s.notBeforeUtcMs,253402271999999))&&
   !map.has(s.keyId)&&!material.has(s.publicKey),'trust-role-pin');
  const key=crypto.subtle.importKey('raw',bytes(s.publicKey),'Ed25519',false,['verify']);key.catch(()=>{});
  map.set(s.keyId,F({...s,key}));material.add(s.publicKey);roleSet.add(s.role);
 }
 need(roleSet.size===2,'independent-trust-roles-required');return map;
}

export function createV3StationAuthority({readBoundRelease,readAttestation,storeAttestation,roleKeys,
 readVerifiedV3StationPlan,verifyPartitionCandidate,readPrecertificateRelease,readNpcBackgroundRelease,hasOnlineMarker,readVerifiedOnlineProof}={}){
 need([readBoundRelease,readAttestation,readVerifiedV3StationPlan,verifyPartitionCandidate].every(x=>typeof x==='function'),'authority-bindings');
 const ring=makeKeyring(roleKeys);
 async function verify(kind,record,pin){
  need(record&&Array.isArray(record.proofs)&&record.proofs.length===2,'missing-independent-attestations');
  const approval=exactRecord(kind,record.approval,pin),seen=new Set(),custody=new Set();
  for(const p of record.proofs){
   const k=ring.get(p?.keyId),t=p?.signedAtUtcMs;
   need(p&&Object.keys(p).length===4&&k&&k.role===p.role&&!seen.has(k.role)&&!custody.has(k.custodianId)&&
    pin.activeKeyIds.includes(k.keyId)&&n(t,k.notBeforeUtcMs,pin.nowUtcMs)&&t<k.notAfterUtcMs&&
    (k.revokedAtUtcMs===null||t<k.revokedAtUtcMs)&&is(p.signature,SIG),'role-proof-context');
   const wire=await stationV3AttestationBytes({kind,approval,role:k.role,keyId:k.keyId,signedAtUtcMs:t});
   need(await crypto.subtle.verify('Ed25519',await k.key,bytes(p.signature),wire),'role-signature');
   seen.add(k.role);custody.add(k.custodianId);
  }
  return approval;
 }
 async function sameCurrent(pin,source=readBoundRelease){
  const now=await readV3Phase(source,pin.id,pin.phase);
  need(matches(now,pin,[...keys,'closedAtUtcMs','publishedAtUtcMs','publicationSealRoot','closureSealRoot','phase'])&&
   (pin.phase!=='npc-background'||matches(now,pin,['onlineReleasePlanDigest','onlineReleaseIssueDigest','processingOnly','processingExpiresAtUtcMs']))&&
    now.activeKeyIds.length===pin.activeKeyIds.length&&now.activeKeyIds.every(k=>pin.activeKeyIds.includes(k)),'release-changed-or-revoked');
 }
 async function load(kind,pin){
  // A marker intentionally prevents fallback to legacy pre-opening signatures
  // in all runtime phases; no change to old contest signing or publication.
  const online=pin.phase==='npc-background'||(pin.phase!=='prepare'&&typeof hasOnlineMarker==='function'&&await hasOnlineMarker(pin.id));
  if(!online)return verify(kind,await readAttestation(pin.id,kind),pin);
  need(typeof readVerifiedOnlineProof==='function','verified-native-station-evidence-unavailable');
  const q=await readVerifiedOnlineProof(kind,pin.id),source=q?.release;
  need(q?.verified===true&&q.kind===kind&&q.id===pin.id&&source?.phase==='npc-background'&&source.processingOnly===true&&
   matches(source,pin,[...keys,'publicationSealRoot','publishedAtUtcMs'])&&
   (pin.phase!=='npc-background'||matches(source,pin,['onlineReleasePlanDigest','onlineReleaseIssueDigest','processingExpiresAtUtcMs'])),
   'exact-native-station-proof-required');
  need(kind!=='partitions'||(is(q.planRoot,HEX)&&is(q.partitionRoot,HEX)),'native-partition-roots-required');
  // Normalize evidence for existing private consumers. This is NOT a legacy
  // signed packet; online evidence was independently checked above.
  return F({...selected(source,keys),kind,rollKind:LIVE_ROLL_V3,scope:SCOPE_V3,mappingVersion:MAP_VERSION_V3,
   onlineStationId:ONLINE_V3,...(kind==='partitions'?selected(q,['planRoot','partitionRoot']):{}),evidenceDomain:'native-derived-v3',onlineReleaseIssueDigest:source.onlineReleaseIssueDigest,
   processingExpiresAtUtcMs:source.processingExpiresAtUtcMs});
 }
 async function confirmedPlan(pin,approval){
  const p=await readVerifiedV3StationPlan(pin.id,{phase:pin.phase,planRoot:approval?.planRoot});
  need(p?.verified===true&&p.format===STATION_INDEX_V3&&p.mappingVersion===MAP_VERSION_V3&&p.id===pin.id&&
   matches(p,pin,['registry','commitment','npcManifest','playerRollRoot','directoryRoot','crosswalkRoot','closesAtUtcMs'])&&
   is(p.planRoot,HEX)&&(!approval||p.planRoot===approval.planRoot)&&Array.isArray(p.stations)&&p.stations.length===PHYSICAL_V3+1&&
   p.stations.every((r,i)=>r.id===(i===PHYSICAL_V3?ONLINE_V3:stationIds[i])&&is(r.rollRoot,HEX)&&
     n(r.registered?.politicalNpc,0,pin.npcRegistered)&&n(r.registered?.player,0,pin.playerRegistered)&&
     (i===PHYSICAL_V3?r.registered.politicalNpc===0&&r.registered.player===pin.playerRegistered:r.registered.player===0))&&
   p.stations.reduce((a,r)=>a+r.registered.politicalNpc,0)===pin.npcRegistered,'verified-exact-v3-station-plan-required');
  return p;
 }
 async function prepare(kind,id){
  need(kind==='crosswalk'||kind==='partitions','kind');
  const pin=await readV3Phase(readBoundRelease,id,'prepare');
  // Verify the crosswalk for this exact release before reviewing its matrix.
  let extra={};
  if(kind==='partitions'){
   await load('crosswalk',pin);
   const p=await confirmedPlan(pin);
   const candidate=await verifyPartitionCandidate(pin,p);
   need(candidate?.verified===true&&candidate.rollKind===LIVE_ROLL_V3&&matches(candidate,pin,
    ['id','npcManifest','playerRollRoot','crosswalkRoot','directoryRoot','partCount'])&&
    candidate.planRoot===p.planRoot&&is(candidate.partitionRoot,HEX),'verified-live-partition-candidate-required');
   extra={planRoot:p.planRoot,partitionRoot:candidate.partitionRoot};
  }
  await sameCurrent(pin);return signedBody(kind,pin,extra);
 }
 async function register(kind,id,proofs){
  need(typeof storeAttestation==='function','read-only-authority');
  const approval=await prepare(kind,id);
  const pin=await readV3Phase(readBoundRelease,id,'prepare');
  await verify(kind,{approval,proofs},pin);await sameCurrent(pin);
  const ordered=proofs.map(p=>selected(p,['role','keyId','signedAtUtcMs','signature'])).sort((a,b)=>roles.indexOf(a.role)-roles.indexOf(b.role));
  await storeAttestation({id,kind,approval,proofs:ordered});
  const saved=await load(kind,pin);await sameCurrent(pin);
  need(JSON.stringify(saved)===JSON.stringify(approval),'attestation-store-drift');
  return F({id,kind,verified:true,planRoot:saved.planRoot??null,partitionRoot:saved.partitionRoot??null});
 }
 async function readApprovedFutureCrosswalk(context){
  const pin=await readV3Phase(readBoundRelease,context?.id,'prepare');
  need(matches(context,pin,['id','registry','commitment','npcManifest','frozenWorldMs','snapshotRoot','authorityPin']),'wrong-crosswalk-contest');
  await load('crosswalk',pin);await sameCurrent(pin);
  return F({...pin,verified:true,revoked:false,published:false,phase:'prepared-unopened',scope:SCOPE_V3,mappingVersion:MAP_VERSION_V3,
   onlineStationId:ONLINE_V3,stationIds});
 }
 async function closedAttestation(input){
  const pin=await readV3Phase(readBoundRelease,input?.id,'closed');
  need(matches(input,pin,['id','registry','commitment','closedAtUtcMs'])&&is(input.planRoot,HEX),'wrong-closed-contest');
  const approval=await load('partitions',pin);
  need(approval.planRoot===input.planRoot,'wrong-closed-plan');
  return {pin,approval};
 }
 async function readClosedPhasePin(input){
  const {pin,approval}=await closedAttestation(input);
  await sameCurrent(pin);
  return F({verified:true,...selected(pin,['id','registry','commitment','closedAtUtcMs','closureSealRoot']),planRoot:approval.planRoot,
    partitionRoot:approval.partitionRoot,mappingVersion:MAP_VERSION_V3,clock:'wall-utc'});
 }
 async function readClosedPartitions(input){
  const {pin,approval}=await closedAttestation(input);
  await load('crosswalk',pin);
  const plan=await confirmedPlan(pin,approval);await sameCurrent(pin);
  return F({approval,plan,pin,verified:true});
 }
 async function readPublishedPhasePin(id){
  const pin=await readV3Phase(readBoundRelease,id,'published');
  const approval=await load('partitions',pin);await sameCurrent(pin);
  return F({...pin,planRoot:approval.planRoot,partitionRoot:approval.partitionRoot,verified:true,phase:'published'});
 }
 async function readNpcBackgroundPin(id){
  need(typeof readNpcBackgroundRelease==='function','npc-background-source-required');
  const pin=await readV3Phase(readNpcBackgroundRelease,id,'npc-background');
  const approval=await load('partitions',pin);
  await sameCurrent(pin,readNpcBackgroundRelease);
  return F({...pin,planRoot:approval.planRoot,partitionRoot:approval.partitionRoot,verified:true});
 }
 async function readCountPhasePin(id,observedAt){
  need(is(id,ID)&&time(observedAt),'wall-observation');
  const d=await readBoundRelease(id);
  const pin=await readV3Phase(readBoundRelease,id,d?.phase==='closed-sealed'?'closed':'published');
  need(observedAt<=pin.nowUtcMs&&(pin.phase==='closed'||observedAt<pin.closesAtUtcMs),'wall-observation-ahead-of-authority');
  const approval=await load('partitions',pin);await sameCurrent(pin);
  return F({...pin,planRoot:approval.planRoot,partitionRoot:approval.partitionRoot,verified:true});
 }
 async function readPublishedPartitions(id){
  const pin=await readV3Phase(readBoundRelease,id,'published');
  await load('crosswalk',pin);
  const approval=await load('partitions',pin),plan=await confirmedPlan(pin,approval);await sameCurrent(pin);
  return F({approval,plan,pin,verified:true});
 }
 // This is a narrowly scoped input to the independent wall certifier,
 // not a count reader, publication action, or output of that certificate.
 async function readPublicationPinForWallSeal(id){
  need(typeof readPrecertificateRelease==='function','independent-precertificate-source-required');
  const pin=await readV3Phase(readPrecertificateRelease,id,'closure-source');
  await load('crosswalk',pin);
  const approval=await load('partitions',pin);await sameCurrent(pin,readPrecertificateRelease);
  return F({verified:true,revoked:false,published:true,clock:'wall-utc',mappingVersion:MAP_VERSION_V3,
   ...selected(pin,['id','registry','commitment','planDigest','npcManifest','directoryRoot','crosswalkRoot','publicationSealRoot',
    'publishedAtUtcMs','opensAtUtcMs','closesAtUtcMs']),planRoot:approval.planRoot,partitionRoot:approval.partitionRoot,
   ...(approval.evidenceDomain==='native-derived-v3'?{evidenceDomain:approval.evidenceDomain,
    onlineReleaseIssueDigest:approval.onlineReleaseIssueDigest,processingExpiresAtUtcMs:approval.processingExpiresAtUtcMs}:{})});
 }
 async function readPreparedPartitions(id){
  const pin=await readV3Phase(readBoundRelease,id,'prepare');const x=await load('partitions',pin);
  const expected=await prepare('partitions',id);need(JSON.stringify(x)===JSON.stringify(expected),'prepared-partition-drift');return x;
 }
 return F({readPreparedPartitions,prepare,register,readApprovedFutureCrosswalk,readClosedPartitions,readClosedPhasePin,readPublishedPartitions,
   readPublishedPhasePin,readNpcBackgroundPin,readCountPhasePin,readPublicationPinForWallSeal});
}