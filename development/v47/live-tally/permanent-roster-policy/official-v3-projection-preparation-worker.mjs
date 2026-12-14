import {createCurrentV3SourceStationReader} from './c38-v3-source-station-active-signer.mjs';
import {createPinnedV3SourceProjectionPolicy,createV3ProjectionSourceChoiceStore} from './c38-v3-source-station-projection-choice.mjs';

import {WorkerEntrypoint} from 'cloudflare:workers';
import catalog from './verified-c38-origin-catalog.mjs';
import {newC38EligibilityFreezeReader} from './c38-eligibility-freeze.mjs';
import {createPrimaryOwnerGrantReaderV2} from './official-owner-grant.mjs';
import {createOfficialOwnerCustodyV2,custodyOwnerPinsV2} from './official-custody-v2.mjs';
import {createV3C38ReleaseProvider,validateV3RoleScope} from './official-c38-release-source-v3.mjs';
import {createApprovedV3ProjectionPreparation} from './official-v3-projection-preparation.mjs';
import {createPrivateV3ProjectionStore} from './official-v3-projection-checkpoint-store.mjs';
import {createV3StationAuthority,readV3Phase,LIVE_ROLL_V3} from './official-national-station-authority-v3.mjs';
import {MAP_VERSION_V3} from './official-national-station-v3.mjs';
import {makeV3IndexFromProjection} from './official-v3-station-index-builder.mjs';
import {createV3StationEvidenceStore,createVerifiedStationV3IndexReader,stationV3IndexCandidate} from './official-station-evidence-store-v3.mjs';
import {createV3OnlineStationAttestationAuthority} from './v3-online-station-attestation.mjs';
import {createV3OnlineStationEvidenceWarehouse} from './v3-online-station-evidence-d1.mjs';
import {SCOPE_V3,ONLINE_V3,stationIdsV3} from './official-national-station-v3.mjs';
const unavailable=async()=>{throw Error('wrong phase for preopening projection');};
const denied=()=>new Response(null,{status:403,headers:{'cache-control':'no-store'}});
const need=(x,m)=>{if(!x)throw Error('v3-private-projection:'+m);};
const onlineKinds=['crosswalk','station-plan','partitions'];
const onlineContextKeys=['id','registry','commitment','planDigest','npcManifest','frozenWorldMs','snapshotRoot','authorityPin',
 'playerRollRoot','clockRevision','opensAtUtcMs','closesAtUtcMs','npcRegistered','playerRegistered','partCount','directoryRoot',
 'crosswalkRoot','publicationSealRoot','publishedAtUtcMs','onlineReleaseIssueDigest','processingExpiresAtUtcMs'];
const matches=(a,b,fields)=>fields.every(k=>a?.[k]===b?.[k]);
const onlineOption=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===1&&o.online===true;
const known=/^c38-ref-[0-9a-f-]{36}$/;
async function runtime(env){
 need(env.ENVIRONMENT==='production'&&env.XILE_C38_V3_STATION_CONTROL==='verified-owner-v3-live-release-only/1'&&!env.C38_CROSSWALK_PRIVATE_KEY,'private staging only');
 const caps=JSON.parse(env.XILE_C38_CUSTODY_PINS),scope=await validateV3RoleScope(JSON.parse(env.XILE_C38_STATION_PINS),JSON.parse(env.XILE_C38_V3_STATION_ROLE_SCOPE));
 const ownerPin=(await custodyOwnerPinsV2(caps,env.XILE_OWNER_UID)).owner;
 const owner=await createOfficialOwnerCustodyV2({env,publicPins:caps,buildDigest:env.XILE_C38_BUILD_DIGEST,readCurrentGrant:createPrimaryOwnerGrantReaderV2(env)});
 const db=env.XILE_ELECTION_DB,evidence=createV3StationEvidenceStore(db);
 const release=createV3C38ReleaseProvider({db,draftService:env.XILE_OWNER_DRAFT_READ,rollEvidence:env.XILE_C38_ROLL_EVIDENCE,
  readPermanentSource:(id,m)=>env.XILE_V3_PERMANENT_SOURCE_READ?.readVerified?.(id,m),
  readVerifiedC38OwnerRelease:id=>owner.readVerifiedRelease(id),readOwnerV3Extension:id=>env.XILE_C38_V3_OWNER_EXTENSION_READ.readOwnerV3Extension(id),
  readVerifiedWallClosure:unavailable,readPrivateIssuePolicy:(id,pin)=>env.XILE_C38_V3_ISSUE_POLICY_READ.readPrivateIssuePolicy(id,pin),ownerPin,roleScope:scope});
 const readBoundRelease=release.readBoundRelease;
 const readLegacyStationPlan=createVerifiedStationV3IndexReader({readBoundRelease,readIndex:evidence.readIndex,roleKeys:scope.pins});
 const readVerifiedV3StationPlan=(id,o)=>o?.phase==='npc-background'?readOnlineStationPlan(id,o.planRoot):readLegacyStationPlan(id,o);
 const onlineStore=createV3OnlineStationEvidenceWarehouse(db);
 const online=env.XILE_C38_V3_ONLINE_STATION_SIGNING==='1';
 const readOnlinePin=id=>{
  need(online&&known.test(id),'private online station authority disabled');
  return readV3Phase(release.readNpcBackgroundRelease,id,'npc-background');
 };
 const onlineAttestation=createV3OnlineStationAttestationAuthority({readPrimaryPin:readOnlinePin,readCandidate:readOnlineCandidate,
  ...onlineStore,roleKeys:scope.pins});
 let projection;
 const authority=createV3StationAuthority({readBoundRelease,readAttestation:evidence.readAttestation,readVerifiedV3StationPlan,
  verifyPartitionCandidate:async(pin,plan)=>{
   const result=await projection.readCandidateRoot({...pin,planRoot:plan.planRoot});
   return {...result,verified:true,playerRollRoot:pin.playerRollRoot,directoryRoot:pin.directoryRoot,partCount:pin.partCount};
  },storeAttestation:evidence.storeAttestation,roleKeys:scope.pins});
 const eligibility=newC38EligibilityFreezeReader({db:env.XILE_WORLD_DB,source:catalog,readClock:unavailable});
 let reusableSourceFor;
 if(env.XILE_C38_V3_SOURCE_REUSE==='current-scoped-source-station-reader/2'){
  const roles=env.XILE_C38_V3_SOURCE_ROLE_READ,roll=env.XILE_C38_ROLL_EVIDENCE;
  need(typeof roles?.readCurrentStationSigner==='function'&&typeof roll?.readUniquenessCertificate==='function'&&
   /^[a-f0-9]{64}$/.test(env.XILE_C38_UNIQUENESS_PUB??''),'source epoch reader bindings');
  const reader=createCurrentV3SourceStationReader({db,readCurrentStationSigner:()=>roles.readCurrentStationSigner(),
   readPrivatePackage:m=>roll.readPrivatePackage(m),readUniquenessCertificate:(id,m)=>roll.readUniquenessCertificate(id,m),
   sourceAuditPublicKey:env.XILE_C38_UNIQUENESS_PUB,
   readPermanentArchive:async manifest=>{
    if(!env.XILE_V3_PERMANENT_SOURCE_READ?.readVerified)return null;
    const source=await db.prepare('SELECT election_id FROM xile_ref_national_packages WHERE manifest=?').bind(manifest).first();
    if(!source)return null;
    return env.XILE_V3_PERMANENT_SOURCE_READ.readVerified(source.election_id,manifest);
   }});
  reusableSourceFor=createPinnedV3SourceProjectionPolicy({reader,choices:createV3ProjectionSourceChoiceStore(db)});
 }
 projection=createApprovedV3ProjectionPreparation({readBoundRelease,authority,readPrivatePackage:r=>env.XILE_C38_ROLL_EVIDENCE.readPrivatePackage(r),
  eligibility,store:createPrivateV3ProjectionStore({db,artifactStore:evidence}),readVerifiedV3StationPlan,reusableSourceFor,
  readNpcBackgroundRelease:release.readNpcBackgroundRelease,readApprovedOnlineCrosswalk});
 async function prepareIndex(id,options){
  const seed=await projection.readIndexSeed(id,options),{pin}=seed;
  const plan=await makeV3IndexFromProjection({...seed,readArtifact:evidence.readArtifact});
  const canonical=await stationV3IndexCandidate(pin,plan);
  const fields=['id','registry','commitment','npcManifest','frozenWorldMs','snapshotRoot','authorityPin','playerRollRoot','planDigest',
    'clockRevision','opensAtUtcMs','closesAtUtcMs','npcRegistered','playerRegistered','partCount','directoryRoot','crosswalkRoot'];
  const binding={...Object.fromEntries(fields.map(k=>[k,pin[k]])),mappingVersion:MAP_VERSION_V3,rollKind:LIVE_ROLL_V3};
  return {...canonical,pin,binding};
 }
 async function readApprovedOnlineCrosswalk(context){
  const verified=await onlineAttestation.read('crosswalk',context?.id),pin=await readOnlinePin(context.id);
  need(verified.verified===true&&matches(verified.binding.release,pin,onlineContextKeys)&&matches(context,pin,
   ['id','registry','commitment','npcManifest','frozenWorldMs','snapshotRoot','authorityPin']),'same native crosswalk context required');
  return {...pin,scope:SCOPE_V3,mappingVersion:MAP_VERSION_V3,onlineStationId:ONLINE_V3,stationIds:stationIdsV3()};
 }
 async function readOnlineStationPlan(id,planRoot){
  const r=await onlineAttestation.read('station-plan',id);
  need(r.verified===true&&(!planRoot||r.planRoot===planRoot),'exact approved native station plan');
  return {...JSON.parse(r.payload),verified:true,phase:'npc-background',planRoot:r.planRoot};
 }
 async function readOnlineCandidate(kind,id,expected){
  need(onlineKinds.includes(kind)&&known.test(id),'exact native station signing purpose');
  const pin=await readOnlinePin(id);
  need(!expected||matches(expected,pin,onlineContextKeys),'native primary pin migrated during computation');
  let z={verified:true,id,kind,release:pin};
  if(kind==='station-plan'){
   const candidate=await prepareIndex(id,{online:true});
   need(matches(candidate.pin,pin,onlineContextKeys),'exact native index candidate');
   z={...z,planRoot:candidate.planRoot,payload:candidate.payload};
  }else if(kind==='partitions'){
   const prior=await onlineStore.readRecord(id,'station-plan');
   need(/^[a-f0-9]{64}$/.test(prior?.binding?.planRoot??''),'signed native station plan missing');
   // readCandidateRoot re-verifies both the station-index certificate and the
   // immutable projection rows before returning the partition root.
   const candidate=await projection.readCandidateRoot({...pin,planRoot:prior.binding.planRoot},{online:true});
   z={...z,planRoot:candidate.planRoot,partitionRoot:candidate.partitionRoot};
  }
  need(matches(pin,await readOnlinePin(id),onlineContextKeys),'native primary pin changed while building certificate');
  return z;
 }
 async function registerIndex(id,proofs){
  const exact=await prepareIndex(id);
  const staging=createVerifiedStationV3IndexReader({readBoundRelease,roleKeys:scope.pins,
    readIndex:async i=>i===id?{binding:exact.binding,data:{planRoot:exact.planRoot,payload:exact.payload,proofs}}:null});
  await staging(id,{phase:'prepare',planRoot:exact.planRoot});
  if(!await evidence.readIndex(id))await evidence.storeIndex(exact.pin,{planRoot:exact.planRoot,payload:exact.payload,proofs});
  const result=await readVerifiedV3StationPlan(id,{phase:'prepare',planRoot:exact.planRoot});
  return {id,verified:result.verified===true,planRoot:result.planRoot};
 }
 async function sealNative(id,expected){
  need(expected?.id===id&&expected?.status==='independently-certified-station-plan'&&/^[a-f0-9]{64}$/.test(expected.planRoot??'')&&
    /^[a-f0-9]{64}$/.test(expected.partitionRoot??''),'exact signed station certification required');
  const q=(s,...v)=>(typeof db.withSession==='function'?db.withSession('first-primary'):db).prepare(s).bind(...v);
  const lookup=()=>q(`SELECT s.plan_digest,s.published_at_game_ms, n.start_ms,n.end_ms,e.opens_at,e.closes_at,
    i.request_digest,json_array_length(a.npc_plan_json) AS totalParts
    FROM xile_ref_publication_seal s JOIN xile_new_referendum n ON n.id=s.election_id
    JOIN civic_elections e ON e.id=n.id JOIN xile_c38_v3_owner_form_intent i ON i.election_id=n.id
    JOIN xile_ref_publication_approval a ON a.election_id=n.id
    WHERE n.id=? AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=n.id)`,id).first();
  const r=await lookup();if(r){need(r.request_digest===expected.requestDigest,'native publication replay has different request');return {id,verified:true,replayed:true,...r};}
  const [plan,pin,k]=await Promise.all([authority.readPreparedPartitions(id),readBoundRelease(id),q(`SELECT i.request_digest,a.plan_digest,a.clock_revision,
   a.world_at_anchor,a.utc_at_anchor,a.opens_at_game_ms,CAST(unixepoch('subsec')*1000 AS INTEGER) AS now_ms
   FROM xile_c38_v3_owner_form_intent i JOIN xile_ref_publication_approval a ON a.election_id=i.election_id WHERE i.election_id=?`,id).first()]);
  need(pin.phase==='prepared-unopened'&&k?.plan_digest===pin.planDigest&&k.request_digest===expected.requestDigest&&String(pin.clockRevision)===k.clock_revision&&
    plan.planRoot===expected.planRoot&&plan.partitionRoot===expected.partitionRoot,'native V3 publication evidence changed');
  const now=k.world_at_anchor+(k.now_ms-k.utc_at_anchor)*50;
  need(Number.isSafeInteger(now)&&now>=k.world_at_anchor&&now<k.opens_at_game_ms,'official opening time has elapsed before certification');
  const out=await q('INSERT INTO xile_ref_publication_seal VALUES(?,?,?,?)',id,pin.planDigest,k.clock_revision,now).run();
  const receipt=await lookup();need(out.success&&receipt?.plan_digest===pin.planDigest&&receipt.request_digest===expected.requestDigest,'publication seal not committed');
  return {id,verified:true,replayed:false,...receipt};
 }
 return {...projection,authority,prepareIndex,registerIndex,evidence,sealNative,readOnlinePin,readOnlineCandidate,
   registerOnline:onlineAttestation.register};
}
export class C38V3ProjectionPreparation extends WorkerEntrypoint{
 async fetch(){return denied();}
 async missingParts(id,options){need(arguments.length===2&&known.test(id),'exact private contest');return (await runtime(this.env)).missingParts(id,options);}
 async projectPart(id,part,options){need((arguments.length===2||(arguments.length===3&&onlineOption(options)))&&known.test(id)&&Number.isInteger(part),'exact contest and part');return (await runtime(this.env)).projectPart(id,part,options);}
 async assemble(id,options){need((arguments.length===1||(arguments.length===2&&onlineOption(options)))&&known.test(id),'one private contest');return (await runtime(this.env)).assemble(id,options);}
 async readCandidateRoot(binding){need(arguments.length===1&&known.test(binding?.id??''),'exact candidate binding');return (await runtime(this.env)).readCandidateRoot(binding);}
}
export class C38V3CrosswalkAuthority extends WorkerEntrypoint{
 async fetch(){return denied();}
 async readOnlinePin(id){need(arguments.length===1&&known.test(id),'exact private native contest');return (await runtime(this.env)).readOnlinePin(id);}
 async prepareCrosswalk(id){
  need(arguments.length===1&&known.test(id),'one verified V3 draft ID');
  return (await runtime(this.env)).authority.prepare('crosswalk',id);
 }
 async registerCrosswalk(id,proofs){
  need(arguments.length===2&&known.test(id)&&Array.isArray(proofs)&&proofs.length===2,'two independent attestations for exact V3 draft');
  const {authority}=await runtime(this.env);
  const pin=await authority.prepare('crosswalk',id);
  try{const old=await authority.readApprovedFutureCrosswalk(pin);if(old?.verified===true)return {id,kind:'crosswalk',verified:true,replayed:true};}catch{}
  return authority.register('crosswalk',id,proofs);
 }
}
export class C38V3StationIndexAuthority extends WorkerEntrypoint{
 async fetch(){return denied();}
 async readOnlineCandidate(kind,id){
  need(arguments.length===2&&onlineKinds.includes(kind)&&known.test(id),'exact private purpose and contest');
  return (await runtime(this.env)).readOnlineCandidate(kind,id);
 }
 async registerOnline(kind,id,proofs){
  need(arguments.length===3&&onlineKinds.includes(kind)&&known.test(id)&&Array.isArray(proofs)&&proofs.length===2,'exact private purpose and independent proofs');
  const r=await (await runtime(this.env)).registerOnline(kind,id,proofs);
  return {verified:r.verified,id:r.id,kind:r.kind,planRoot:r.planRoot,partitionRoot:r.partitionRoot};
 }
 async prepareIndex(id){
  need(arguments.length===1&&known.test(id),'one exact V3 station-index draft');
  const x=await (await runtime(this.env)).prepareIndex(id);
  return {id,planRoot:x.planRoot,binding:x.binding};
 }
 async registerIndex(id,proofs){
  need(arguments.length===2&&known.test(id)&&Array.isArray(proofs)&&proofs.length===2,'two independent station-index attestations');
  return (await runtime(this.env)).registerIndex(id,proofs);
 }
 async preparePartition(id){
  need(arguments.length===1&&known.test(id),'one exact V3 partition draft');
  return (await runtime(this.env)).authority.prepare('partitions',id);
 }
 async registerPartition(id,proofs){
  need(arguments.length===2&&known.test(id)&&Array.isArray(proofs)&&proofs.length===2,'two independent partition attestations');
  const x=await runtime(this.env);
  if(await x.evidence.readAttestation(id,'partitions')){
   const verified=await x.authority.readPreparedPartitions(id);
   return {id,kind:'partitions',verified:true,planRoot:verified.planRoot,partitionRoot:verified.partitionRoot,replayed:true};
  }
  return x.authority.register('partitions',id,proofs);
 }
}
export class C38V3NativePublicationSeal extends WorkerEntrypoint{
 async fetch(){return denied();}
 async readOnlineRelease(id,requestDigest){
  need(arguments.length===2&&known.test(id)&&/^[a-f0-9]{64}$/.test(requestDigest),'one exact authorization receipt');
  const d=this.env.XILE_ELECTION_DB,db=typeof d.withSession==='function'?d.withSession('first-primary'):d;
  const r=await db.prepare(`SELECT e.opens_at,e.closes_at,i.request_digest,o.plan_digest,o.issue_digest,
    v.expires_at_utc_ms, json_array_length(a.npc_plan_json) AS totalParts
    FROM xile_ref_station_v3_online_release o
    JOIN civic_elections e ON e.id=o.election_id
    JOIN xile_c38_v3_owner_form_intent i ON i.election_id=e.id
    JOIN xile_new_referendum n ON n.id=e.id
    JOIN xile_ref_publication_seal s ON s.election_id=e.id AND s.plan_digest=o.plan_digest
    JOIN xile_ref_publication_approval a ON a.election_id=e.id AND a.plan_digest=s.plan_digest AND a.clock_revision=s.clock_revision
    JOIN xile_ref_station_v3_owner_extension v ON v.election_id=e.id AND v.plan_digest=s.plan_digest AND v.issue_policy_digest=o.issue_digest
    JOIN xile_ref_owner_custody g ON g.election_id=e.id AND g.npc_authority_digest=i.authority_pin
    WHERE e.id=?
    AND v.expires_at_utc_ms>CAST(unixepoch('subsec')*1000 AS INTEGER)
    AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked q WHERE q.election_id IN(e.id,i.roster_id))
    AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked q WHERE q.contest_id IN(e.id,i.roster_id))
    AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired q WHERE (q.target='trust-root' AND q.digest=g.trust_root) OR (q.target='approval-epoch' AND q.digest=g.approval_epoch))
  `).bind(id).first();
  if(!r)return null;
  need(r.request_digest===requestDigest&&Number.isSafeInteger(r.totalParts)&&r.totalParts>=500&&r.totalParts<=2000,'online release receipt drift');
  return {id,verified:true,onlineFirst:true,opens_at:r.opens_at,closes_at:r.closes_at,expiresAtUtcMs:r.expires_at_utc_ms,totalParts:r.totalParts};
 }
 async seal(id,certification){
  need(arguments.length===2&&known.test(id),'exact authentic V3 native release');
  return (await runtime(this.env)).sealNative(id,certification);
 }
}
export default {fetch:denied};

