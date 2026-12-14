// Private application composition. Source is emitted OFFLINE from the signed C38
// catalog. No request can provide an environment, a roster, a key or an approval.
import {newCanonicalPublicationClock,newAdministrativePublicationGate} from './publication-gate.mjs';
import {newC38EligibilityFreezeReader} from './c38-eligibility-freeze.mjs';
import {freezePlayerCivicBasis} from './player-proof.mjs';
import {newOfficialNationalRosterReader} from './official-identity-bind-national.mjs';
import {createNpcV2PresetAuthority} from './npc-v2-snapshot-authority.mjs';
import {createReferendumPublicationRepository} from './referendum-publication-repository.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {createOfficialNationalService} from './official-national-service.mjs';
import {newOfficialReferendumProgress} from './referendum-live-progress.mjs';
import {createOfficialOwnerCustodyV2} from './official-custody-v2.mjs';
import {createPrimaryOwnerGrantReaderV2} from './official-owner-grant.mjs';
import {MAP_VERSION,ONLINE,approvedSubdivisionDirectory} from './official-national-station-v2.mjs';

const F=Object.freeze;
const scope='nationwide-referendum-only',districts=F([0,1,2,3,4,5,6,7]);
const validId=id=>typeof id==='string'&&/^c38-ref-[A-Za-z0-9_-]{1,54}$/.test(id);
const h=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const need=(x,m)=>{if(!x)throw Error('national-world:'+m)};
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),b=>b.toString(16).padStart(2,'0')).join('');
const nat=x=>Number.isSafeInteger(x)&&x>=0&&x<=253402271999999;
const rule=F({id:'xile-next-referendum-equal-v1',playerWeight:1,politicalNpcWeight:1,
 validBallots:'yes+no',outcome:'strict-majority-of-combined-valid',tie:'not-passed',zeroValid:'no-result'});
// This digest identifies the owner's previously selected rule, NOT any poll.
export async function nationalRulePins(){
 const ids=approvedSubdivisionDirectory(scope,MAP_VERSION).filter(x=>x.id!==ONLINE).map(x=>x.id);
 need(ids.length===1024&&new Set(ids).size===1024,'station-policy');
 return F({scope,mappingVersion:MAP_VERSION,onlineStationId:ONLINE,lawDigest:await hash(['xile-national-law/1',scope,rule]),
  directoryRoot:await hash([MAP_VERSION,scope,ONLINE,ids])});
}
const civicSQL=`SELECT e.title, e.opens_at,e.closes_at,
 (SELECT count(*) FROM civic_options WHERE election_id=e.id) AS n,
 (SELECT label FROM civic_options WHERE election_id=e.id AND id='yes') AS y,
 (SELECT label FROM civic_options WHERE election_id=e.id AND id='no') AS z
 FROM civic_elections e JOIN civic_publications p ON p.election_id=e.id
 WHERE e.id=? AND e.kind='referendum'`;
function checkClock(c){
 need(c?.source==='xile_world_now'&&c.rate===50&&Number.isSafeInteger(c.revision)&&c.revision>0&&
  [c.serverMs,c.worldMs,c.anchorWorldMs,c.anchorServerMs].every(nat)&&c.serverMs>=c.anchorServerMs&&
  c.worldMs===c.anchorWorldMs+50*(c.serverMs-c.anchorServerMs),'clock');
 return c;
}
function windowPins(c,player){
 const convert=iso=>c.anchorWorldMs+(Date.parse(iso)-c.anchorServerMs)*50;
 const opensAt=convert(player.opensAt),closesAt=convert(player.closesAt);
 need(nat(opensAt)&&nat(closesAt)&&opensAt>c.worldMs&&closesAt>opensAt,'future-civic-window');
 return F({clockRevision:c.revision,clockAnchorWorldMs:c.anchorWorldMs,clockAnchorServerMs:c.anchorServerMs,opensAt,closesAt});
}
export function createNationalWorldInputs({env,source,playerRollKey}={}){
 const db=env?.XILE_ELECTION_DB,world=env?.XILE_WORLD_DB;
 need(db&&world&&db!==world&&db!==env.XILE_DB&&world!==env.XILE_DB&&typeof db.prepare==='function'&&
  typeof world.prepare==='function'&&playerRollKey?.type==='secret'&&playerRollKey.extractable===false,'private-stores');
 const authoritative=newCanonicalPublicationClock(world);
 const readClock=async()=>F(checkClock(await authoritative()));
 const eligibility=newC38EligibilityFreezeReader({db:world,source,readClock});
 async function civic(id){
  need(validId(id),'namespace');
  const [v,player]=await Promise.all([primary(db).prepare(civicSQL).bind(id).first(),
    freezePlayerCivicBasis({db,playerRollKey},id)]);
  need(v&&v.n===2&&v.y==='赞成'&&v.z==='反对'&&typeof v.title==='string'&&v.title.trim()&&
    v.opens_at===player.opensAt&&v.closes_at===player.closesAt&&player.kind==='referendum','civic-configuration');
  return F({title:v.title,...player});
 }
 // Privileged preparation only. Capturing a prospective fence is not approving it.
 async function prepare(id){
  const player=await civic(id);
  const [fence,pins]=await Promise.all([eligibility.freeze({contestId:id,districts}),nationalRulePins()]);
  const c=await readClock();
  need(fence.clockRevision===c.revision&&fence.cutoffWorldMs<=c.worldMs&&fence.cutoffWorldMs>=c.anchorWorldMs,'clock-changed');
  return F({id,kind:'referendum',status:'unsigned',...pins,...windowPins(c,player),fence,player});
 }
 return F({readClock,eligibility,prepare,civic});
}
const sql=`SELECT a.*, w.manifest_digest,w.manifest_json FROM xile_ref_publication_approval a
 JOIN xile_ref_npc_v2_authority w ON w.contest_id=a.election_id
 WHERE a.election_id=? AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=a.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=a.election_id)`;
// Reconstruct the approved input from immutable private evidence. Never substitute
// a new freeze for what the independent audit actually signed.
export function bindNationalEvidence({env,inputs,playerRollKey,readVerifiedRelease,readPrivatePackage,readApprovedPreset,
 readUniquenessCertificate,trustedUniquenessKey,readSigningCustody,readApprovedCrosswalk,verifyReleaseLifecycle}={}){
 const db=env.XILE_ELECTION_DB, {readClock,civic}=inputs;
 need([readVerifiedRelease,readPrivatePackage,readApprovedPreset,readSigningCustody,readApprovedCrosswalk,verifyReleaseLifecycle].every(f=>typeof f==='function'),'approval-bindings');
 async function proposal(id){
  need(validId(id),'namespace');
  const [r,s,player,c,pins]=await Promise.all([primary(db).prepare(sql).bind(id).first(),readVerifiedRelease(id),civic(id),readClock(),nationalRulePins()]);
  need(r&&r.election_id===id&&s?.id===id&&s.scope==='official-c38-joint-release'&&s.environment==='production'&&s.preview===false&&
   s.confirmed===true&&s.status==='enabled'&&s.planDigest===r.plan_digest&&s.npcAuthorityDigest===r.manifest_digest&&
   nat(s.expiresAtUtcMs)&&s.expiresAtUtcMs>Math.max(Date.now(),c.serverMs)&&[s.planDigest,s.npcAuthorityDigest,r.npc_manifest].every(h),'approval');
  const w=windowPins(c,player);
  need(r.clock_revision===String(w.clockRevision)&&w.clockAnchorWorldMs===r.world_at_anchor&&w.clockAnchorServerMs===r.utc_at_anchor&&
   w.opensAt===r.opens_at_game_ms&&w.closesAt===r.closes_at_game_ms&&player.playerRollRoot===r.player_roll_root&&
   player.playerRoll===r.player_registered,'civic-anchor');
  const text=await readPrivatePackage(r.npc_manifest);
  need(typeof text==='string'&&text.length<=524288,'private-package');
  const roll=JSON.parse(text),pkg=await encodeC38RollPackage(roll),f=roll.fence;
  need(pkg.text===text&&pkg.manifest===r.npc_manifest&&roll.id===id&&roll.registry===r.registry&&roll.commitment===r.commitment&&
   roll.authorityPin===s.npcAuthorityDigest&&f.population===r.political_population&&pkg.registered===r.npc_registered&&
   JSON.stringify(pkg.plan)===r.npc_plan_json&&f.clockRevision===c.revision&&f.cutoffWorldMs>=c.anchorWorldMs&&f.cutoffWorldMs<=c.worldMs&&
   f.districts.length===8&&districts.every((d,i)=>d===f.districts[i]),'frozen-context');
  const ctx=F({id,registry:r.registry,commitment:r.commitment,npcManifest:pkg.manifest,frozenWorldMs:f.cutoffWorldMs,
   snapshotRoot:roll.snapshotRoot,authorityPin:roll.authorityPin});
  const [x,authority]=await Promise.all([readApprovedCrosswalk(ctx),
   readApprovedPreset({id,text:player.title,worldMs:f.cutoffWorldMs,registry:r.registry})]);
  need(authority?.verified===true&&authority.authorityPin===roll.authorityPin&&
   authority.identityRoot===roll.identityRoot&&authority.snapshotRoot===roll.snapshotRoot,'unbound-lifecycle-authority');
  need(h(await verifyReleaseLifecycle(f,authority)),'unverified-release-lifecycle');
  need(x?.verified===true&&x.scope===scope&&x.mappingVersion===MAP_VERSION&&x.directoryRoot===pins.directoryRoot&&
   Object.keys(ctx).every(k=>ctx[k]===x[k]),'wrong-crosswalk');
  // Bind the immutable, already independently signed NPC approval and the
  // HMAC-bound civic revision. No circular dependency on planDigest.
  const approvalPin=await hash(['xile-national-approval-evidence/1',id,pins.lawDigest,pins.mappingVersion,pins.directoryRoot,
    player.civicRevision,player.playerRollRoot,roll.authorityPin,pkg.manifest]);
  return F({...ctx,...w,kind:'referendum',status:'approved',scopeId:scope,preview:false,approvalPin,
   eligibilityDigest:f.basisDigest,lawDigest:pins.lawDigest,proposalText:player.title,playerRollRoot:player.playerRollRoot,
   civicRevision:player.civicRevision,playerRoll:player.playerRoll,planDigest:r.plan_digest});
 }
 const readVerifiedRosters=newOfficialNationalRosterReader({db,playerRollKey,readApprovedNationwidePlan:proposal,readApprovedPreset,
  readPrivatePackage,readUniquenessCertificate,trustedUniquenessKey});
 async function publisherForContest({id,authorize,ownerUid}){
  need(validId(id)&&typeof authorize==='function','publisher');
  const pins=await nationalRulePins();
  const gate=newAdministrativePublicationGate({authorize,ownerUid,readProposal:proposal,readClock,
   readLaw:async digest=>digest===pins.lawDigest?F({...rule,digest,official:true,approved:true}):null,
   readTerritory:async()=>null,readVerifiedRosters,readSigningCustody});
  const publisher=createReferendumPublicationRepository({db,gate,readClock});
  // The service invokes (id,capability); the writer expects (session,id).
  return F({publish:async(target,session)=>{
   if(target!==id||!await authorize(session))return {published:false,blockers:['owner-release-not-authorized']};
   const station=env.XILE_C38_CROSSWALK_REGISTRAR;
   need(typeof station?.attest==='function','missing-station-authority');
   const proof=await station.attest(id);
   need(proof?.verified===true&&proof.id===id&&proof.stations===1024&&proof.directoryRoot===pins.directoryRoot,'unverified-station-crosswalk');
   return publisher.publish(session,id);
  }});
 }
 return F({readProposal:proposal,readVerifiedRosters,publisherForContest});
}
// Construct only from private server modules, and only AFTER provisioning.
// No authority, synthetic fallback, generic signer, or request-derived options.
export async function createNationalWorkerRoute(config){
 const {env,source,playerRollKey,publicPins,buildDigest,approvers,stationPins,certificateReader,
  verifyPublishedTitle,readAdvertisedContestIds,currentUser,sha256,legacyEndpoint}=config;
 need(typeof certificateReader?.read==='function'&&[verifyPublishedTitle,readAdvertisedContestIds,currentUser,sha256,legacyEndpoint].every(x=>typeof x==='function'),'unconfigured-worker');
 const db=env.XILE_ELECTION_DB,inputs=createNationalWorldInputs({env,source,playerRollKey}),{readClock}=inputs;
 const custody=await createOfficialOwnerCustodyV2({env,publicPins,buildDigest,readCurrentGrant:createPrimaryOwnerGrantReaderV2(env)});
 const readApprovedPreset=createNpcV2PresetAuthority({db,approvers,readClock,readUtcNow:()=>Date.now()});
 const {publisherForContest}=bindNationalEvidence({...config,inputs,readApprovedPreset,...custody});
 const receiptKeys=publicPins.signers.filter(k=>k.scope!=='certifier').map(({scope:source,keyId,publicKey})=>({source,keyId,publicKey}));
 const progress=newOfficialReferendumProgress({electionDb:db,readClock,receiptKeys,certificateReader});
 return createOfficialNationalService({env,currentUser,sha256,legacyEndpoint,readClock,progress,publisherForContest,
  readAdvertisedContestIds,verifyPublishedTitle,...custody,stationStore:env.XILE_C38_STATION_TALLY==='enabled'?{db,pins:stationPins}:undefined});
}
