import {v3RosterSource,bindVerifiedV3Roster} from './c38-v3-verified-roster-binding.mjs';
// V3 bridge to existing private C38 custody/draft/roll services. This adapter
// reads production-shaped records, but it has no writer and no public route.
import {MAP_VERSION_V3,SCOPE_V3,directoryRootV3} from './official-national-station-v3.mjs';
import {crosswalkRootV3} from './official-r-launch-projection-v3.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {npcV2AuthorityDigest} from './npc-v2-snapshot-authority.mjs';
import {LIVE_ROLL_V3} from './official-national-station-authority-v3.mjs';

const ID=/^c38-ref-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const H=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/,K=/^[A-Za-z0-9_-]{1,64}$/;
const roles=['directory','roll-witness'],MODE='xile-station-v3-owner-extension/1',CLOCK=50;
const MAX=253402271999999,enc=new TextEncoder(),F=Object.freeze;
const is=(s,r)=>typeof s==='string'&&r.test(s);
const n=(x,l,h)=>Number.isSafeInteger(x)&&l<=x&&x<=h;
const t=x=>n(x,0,MAX);
const need=(x,e)=>{if(!x)throw Error('c38-v3-release-source:'+e);};
const eq=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const hex=a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join('');
const bytes=x=>Uint8Array.from(x.match(/../g),s=>parseInt(s,16));
const digest=async x=>hex(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(x))));
const instant=s=>{
 const p=Date.parse(s);need(typeof s==='string'&&t(p)&&new Date(p).toISOString()===s,'official-wall-time');return p;
};
const valueFields=['id','registry','commitment','planDigest','npcManifest','authorityPin','snapshotRoot','playerRollRoot',
 'frozenWorldMs','clockRevision','opensAtUtcMs','closesAtUtcMs','npcRegistered','playerRegistered','partCount',
 'directoryRoot','crosswalkRoot'];
const pick=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x?.[k]]));
const publicKeyFields=['role','keyId','custodianId','publicKey','notBeforeUtcMs','notAfterUtcMs','revokedAtUtcMs'];

export async function validateV3RoleScope(existingStationPins,exactV3Roles){
 need(Array.isArray(existingStationPins)&&existingStationPins.length===2&&Array.isArray(exactV3Roles)&&exactV3Roles.length===2,
   'dedicated-v3-role-scopes-required');
 const pins=roles.map(role=>{
  const old=existingStationPins.find(k=>k?.role===role),p=exactV3Roles.find(k=>k?.role===role);
  need(old&&p&&Object.keys(p).length===publicKeyFields.length&&eq(old,p,['role','keyId','publicKey'])&&
   is(p.keyId,K)&&is(p.custodianId,K)&&is(p.publicKey,H)&&t(p.notBeforeUtcMs)&&n(p.notAfterUtcMs,p.notBeforeUtcMs+1,MAX)&&
   (p.revokedAtUtcMs===null||n(p.revokedAtUtcMs,p.notBeforeUtcMs,MAX)),'explicit-role-scope-pin');
  return F(pick(p,publicKeyFields));
 });
 for(const k of ['keyId','publicKey','custodianId'])need(pins[0][k]!==pins[1][k],'independent-v3-role-custody');
 const value=F(pins);
 return F({pins:value,roleScopeDigest:await digest([MODE,'custody-pins',MAP_VERSION_V3,SCOPE_V3,value])});
}

export function v3OwnerExtensionBytes({ownerPin,release,ownerReleaseDigest,roleScopeDigest,issuePolicyDigest,approvedAtUtcMs,expiresAtUtcMs}={}){
 need(ownerPin?.role==='referendum-owner'&&is(ownerPin.keyId,K)&&is(ownerPin.officialId,K)&&is(ownerPin.publicKey,H)&&
  is(release?.id,ID)&&[ownerReleaseDigest,roleScopeDigest,issuePolicyDigest,
   ...valueFields.filter(k=>!['id','frozenWorldMs','clockRevision','opensAtUtcMs','closesAtUtcMs','npcRegistered','playerRegistered','partCount'].includes(k)).map(k=>release[k])].every(x=>is(x,H))&&
  t(release.frozenWorldMs)&&n(release.clockRevision,1,2147483647)&&t(release.opensAtUtcMs)&&n(release.closesAtUtcMs,release.opensAtUtcMs+1,MAX)&&
  n(release.playerRegistered,0,1000)&&n(release.npcRegistered,0,100000000)&&n(release.partCount,500,2000)&&
  n(approvedAtUtcMs,0,release.opensAtUtcMs-1)&&n(expiresAtUtcMs,release.closesAtUtcMs+1,MAX),'owner-extension-scope');
 return enc.encode(JSON.stringify([MODE,'confirm-v3','production',SCOPE_V3,MAP_VERSION_V3,'wall',ownerPin.officialId,ownerPin.keyId,
  pick(release,valueFields),ownerReleaseDigest,roleScopeDigest,issuePolicyDigest,approvedAtUtcMs,expiresAtUtcMs]));
}
export async function v3PrivateIssuePolicyDigest({id,planDigest,npcManifest,authorityPin,optionIds,privateSeed,policyJson}={}){
 need(is(id,ID)&&[planDigest,npcManifest,authorityPin,privateSeed].every(x=>is(x,H))&&Array.isArray(optionIds)&&
  n(optionIds.length,2,20)&&new Set(optionIds).size===optionIds.length&&optionIds.every(x=>is(x,K))&&
  typeof policyJson==='string'&&enc.encode(policyJson).length<=64000&&JSON.parse(policyJson).options===optionIds.length,
  'private-issue-policy-shape');
 return digest([MODE,'private-issue-policy',id,planDigest,npcManifest,authorityPin,optionIds,privateSeed,policyJson]);
}

const sql=`SELECT e.id,e.kind,e.opens_at,e.closes_at,CAST(unixepoch('subsec')*1000 AS INTEGER) AS now_utc_ms,
 p.registry,p.commitment,p.clock_revision,p.utc_at_anchor,p.world_at_anchor,p.opens_at_game_ms,p.closes_at_game_ms,
 p.plan_digest,p.npc_manifest,p.player_roll_root,p.player_registered,p.npc_registered,p.npc_plan_json,p.vault_ref,
 a.manifest_digest AS authority_pin,a.manifest_json AS authority_json,f.basis_digest,f.fence_json,
 n.election_id AS source_id,n.expires_utc_ms AS package_expires_utc,n.vault_ref AS package_vault_ref,
 s.election_id AS sealed_id,s.plan_digest AS sealed_plan,s.clock_revision AS sealed_clock,s.published_at_game_ms AS sealed_game_ms,
 q.id AS private_published_id,q.registry AS private_registry,q.commitment AS private_commitment,q.player_roll AS private_players,
 q.npc_roll AS private_npcs,q.start_ms AS private_opens_game_ms,q.end_ms AS private_closes_game_ms,q.closed_by_ms AS closed_game_ms
 FROM civic_elections e
 JOIN civic_publications quarantine ON quarantine.election_id=e.id
 JOIN xile_ref_national_drafts d ON d.election_id=e.id
 JOIN xile_ref_publication_approval p ON p.election_id=e.id
 JOIN xile_ref_owner_plan o ON o.election_id=e.id AND o.plan_digest=p.plan_digest
 JOIN xile_ref_national_packages n ON n.manifest=p.npc_manifest
 JOIN xile_ref_national_fences f ON f.election_id=n.election_id
 JOIN xile_ref_npc_v2_authority a ON a.contest_id=n.election_id
 LEFT JOIN xile_ref_publication_seal s ON s.election_id=e.id
 LEFT JOIN xile_new_referendum q ON q.id=e.id
 WHERE e.id=? AND e.kind='referendum'
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id IN (e.id,n.election_id))`;
const stationKeysSql=`SELECT key_id FROM xile_ref_crosswalk_v2_revoked_keys WHERE key_id IN (?,?)
 UNION SELECT key_id FROM xile_ref_signer_revocation WHERE key_id IN (?,?)`;
export function createV3C38ReleaseProvider({db,draftService,rollEvidence,readVerifiedC38OwnerRelease,readOwnerV3Extension,
 readVerifiedWallClosure,readPrivateIssuePolicy,readPermanentSource,ownerPin,roleScope}={}){
 need(typeof db?.prepare==='function'&&[draftService?.readBoundDraft,rollEvidence?.readPendingPackage,rollEvidence?.readPrivatePackage,
  rollEvidence?.readUniquenessCertificate,readVerifiedC38OwnerRelease,readOwnerV3Extension,readVerifiedWallClosure,
  readPrivateIssuePolicy].every(x=>typeof x==='function')&&ownerPin?.role==='referendum-owner'&&is(ownerPin.publicKey,H)&&
  Array.isArray(roleScope?.pins)&&roleScope.pins.length===2&&is(roleScope.roleScopeDigest,H),'trusted-private-bindings');
 const primary=()=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
 const lookup=id=>primary().prepare(sql).bind(id).first();
 const backgroundMarker=id=>primary().prepare(`SELECT election_id,plan_digest,issue_digest
 FROM xile_ref_station_v3_online_release WHERE election_id=?`).bind(id).first();
 const pub=crypto.subtle.importKey('raw',bytes(ownerPin.publicKey),'Ed25519',false,['verify']);pub.catch(()=>{});
 const roleIds=roleScope.pins.map(p=>p.keyId);
 async function active(now,expires){
  const r=await primary().prepare(stationKeysSql).bind(...roleIds,...roleIds).all();
  need(r?.success===true&&Array.isArray(r.results),'live-role-revocations');
  const blocked=new Set(r.results.map(r=>r.key_id));
  const ids=roleScope.pins.filter(p=>!blocked.has(p.keyId)&&now>=p.notBeforeUtcMs&&expires<=p.notAfterUtcMs&&
   (p.revokedAtUtcMs===null||now<p.revokedAtUtcMs)).map(p=>p.keyId);
  need(ids.length===2,'inactive-v3-role');return F(ids);
 }
 async function check(id,{precertificate=false,npcBackground=false}={}){
  need(!npcBackground||!precertificate,'independent-runtime-lanes');
  need(is(id,ID),'exact-new-c38-contest');
  const r=await lookup(id);
  need(r?.id===id&&r.kind==='referendum'&&t(r.now_utc_ms)&&[r.registry,r.commitment,r.plan_digest,r.npc_manifest,r.authority_pin,
   r.player_roll_root,r.basis_digest].every(x=>is(x,H)),'no-live-bound-c38-release');
  const opensAtUtcMs=instant(r.opens_at),closesAtUtcMs=instant(r.closes_at),clockRevision=Number(r.clock_revision);
  const wallToGame=v=>r.world_at_anchor+CLOCK*(v-r.utc_at_anchor);
  need(t(r.utc_at_anchor)&&t(r.world_at_anchor)&&n(clockRevision,1,2147483647)&&opensAtUtcMs<closesAtUtcMs&&
   wallToGame(opensAtUtcMs)===r.opens_at_game_ms&&wallToGame(closesAtUtcMs)===r.closes_at_game_ms,'frozen-wall-schedule');
  const sourceId=r.source_id;
  need(is(sourceId,ID),'verified uploaded roster source ID required');
  const [original,ext,text,proof]=await Promise.all([readVerifiedC38OwnerRelease(id),readOwnerV3Extension(id),
    rollEvidence.readPrivatePackage(r.npc_manifest),rollEvidence.readUniquenessCertificate(sourceId,r.npc_manifest)]);
  need(original?.confirmed===true&&original.status==='enabled'&&original.approvalMode==='single-owner-v1'&&
    original.environment==='production'&&original.preview===false&&original.id===id&&original.ownerUid===ownerPin.officialId&&
    original.planDigest===r.plan_digest&&original.npcAuthorityDigest===r.authority_pin&&is(original.releaseDigest,H)&&
    n(original.expiresAtUtcMs,closesAtUtcMs+1,MAX)&&original.expiresAtUtcMs>r.now_utc_ms&&
    typeof text==='string'&&enc.encode(text).length<=524288&&proof?.id===sourceId&&is(proof.signature,SIG),'owner-or-unique-roll-proof');
  const raw=JSON.parse(text),packageEvidence=await encodeC38RollPackage(raw),mf=JSON.parse(r.authority_json),f=JSON.parse(r.fence_json);
  const extended=sourceId!==id&&r.package_expires_utc<original.expiresAtUtcMs&&typeof readPermanentSource==='function'
   ?await readPermanentSource(sourceId,r.npc_manifest):null;
  const permanent=extended?.verified===true&&extended.validUntilUtcMs===null&&extended.sourceId===sourceId&&
    extended.manifest===r.npc_manifest&&extended.authorityPin===r.authority_pin;
  need(packageEvidence.text===text&&packageEvidence.manifest===r.npc_manifest&&eq(raw,{id:sourceId,registry:r.registry,
    commitment:proof.commitment,authorityPin:r.authority_pin,snapshotRoot:mf.snapshotRoot},['id','registry','commitment','authorityPin','snapshotRoot'])&&
    await npcV2AuthorityDigest(mf)===r.authority_pin&&mf.id===sourceId&&mf.registry===r.registry&&mf.worldMs===f.cutoffWorldMs&&
    mf.identityRoot===raw.identityRoot&&mf.clockRevision===f.clockRevision&&mf.population===f.population&&f.contestId===sourceId&&
    (sourceId!==id||f.clockRevision===clockRevision&&raw.commitment===r.commitment)&&f.basisDigest===r.basis_digest&&await c38EligibilityBasisDigest(f)===r.basis_digest&&
    JSON.stringify(raw.fence)===r.fence_json&&JSON.stringify(packageEvidence.plan)===r.npc_plan_json&&
    r.vault_ref===r.package_vault_ref&&(r.package_expires_utc>=original.expiresAtUtcMs||permanent)&&
    packageEvidence.registered===r.npc_registered&&n(r.player_registered,0,1000)&&
    eq(proof,{id:sourceId,registry:r.registry,commitment:raw.commitment,manifest:r.npc_manifest,basisDigest:r.basis_digest,
      identityRoot:raw.identityRoot,parts:raw.parts.length,distinctRegistered:packageEvidence.registered,scanned:f.population},
     ['id','registry','commitment','manifest','basisDigest','identityRoot','parts','distinctRegistered','scanned']),'immutable-production-roll-context');
  const release={id,registry:r.registry,commitment:r.commitment,planDigest:r.plan_digest,npcManifest:r.npc_manifest,authorityPin:r.authority_pin,
   snapshotRoot:raw.snapshotRoot,playerRollRoot:r.player_roll_root,frozenWorldMs:f.cutoffWorldMs,clockRevision,opensAtUtcMs,closesAtUtcMs,
   npcRegistered:r.npc_registered,playerRegistered:r.player_registered,partCount:raw.parts.length,directoryRoot:await directoryRootV3()};
  release.crosswalkRoot=await crosswalkRootV3(release);
  need(ext?.id===id&&ext.format===MODE&&ext.ownerKeyId===ownerPin.keyId&&ext.ownerReleaseDigest===original.releaseDigest&&
    ext.roleScopeDigest===roleScope.roleScopeDigest&&is(ext.issuePolicyDigest,H)&&is(ext.signature,SIG)&&
    n(ext.approvedAtUtcMs,0,r.now_utc_ms)&&n(ext.expiresAtUtcMs,Math.max(closesAtUtcMs+1,r.now_utc_ms+1),original.expiresAtUtcMs),
    'missing-per-contest-v3-authorization');
  const message=v3OwnerExtensionBytes({ownerPin,release,...pick(ext,['ownerReleaseDigest','roleScopeDigest','issuePolicyDigest','approvedAtUtcMs','expiresAtUtcMs'])});
  need(await crypto.subtle.verify('Ed25519',await pub,bytes(ext.signature),message),'invalid-v3-owner-mode-proof');
  const rosterBinding=await bindVerifiedV3Roster({target:release,source:{id:sourceId,registry:raw.registry,commitment:raw.commitment,manifest:r.npc_manifest},ownerReleaseDigest:original.releaseDigest,extensionSignature:ext.signature,sourceAuditSignature:proof.signature});
  const activeKeyIds=await active(r.now_utc_ms,ext.expiresAtUtcMs);
  let marker=null;
  if(npcBackground){
   marker=await backgroundMarker(id);
   need(r.sealed_id===id&&marker?.election_id===id&&marker.plan_digest===r.plan_digest&&
    marker.issue_digest===ext.issuePolicyDigest,'exact-online-release-marker-required');
  }
  let phase,publishedAtUtcMs=null,publicationSealRoot=null,closedAtUtcMs=null,closureSealRoot=null,onlineSealRoot=null,attendanceRoot=null;
  if(r.sealed_id===null){
   need(!precertificate&&r.now_utc_ms<opensAtUtcMs,'unsealed-or-late-draft');
   const [d,pending]=await Promise.all([draftService.readBoundDraft(id),sourceId===id?rollEvidence.readPendingPackage(id):null]);
   need(d?.id===id&&d.kind==='referendum'&&d.opensAt===r.opens_at&&d.closesAt===r.closes_at&&d.playerRollRoot===r.player_roll_root&&
     d.playerRoll===r.player_registered&&d.clockRevision===clockRevision&&d.opensAtGameMs===r.opens_at_game_ms&&d.closesAtGameMs===r.closes_at_game_ms&&
     (sourceId!==id||pending?.id===id&&pending.manifest===r.npc_manifest&&pending.vaultRef===r.vault_ref&&
     pending.expiresAtUtcMs===r.package_expires_utc),'unverified-c38-draft');
   phase='prepared-unopened';
  }else{
   need(r.sealed_id===id&&r.sealed_plan===r.plan_digest&&Number(r.sealed_clock)===clockRevision&&
     n(r.sealed_game_ms,r.world_at_anchor,r.opens_at_game_ms)&&r.private_published_id===id&&
     r.private_registry===r.registry&&r.private_commitment===r.commitment&&r.private_players===r.player_registered&&r.private_npcs===r.npc_registered&&
     r.private_opens_game_ms===r.opens_at_game_ms&&r.private_closes_game_ms===r.closes_at_game_ms,'c38-publication-seal-drift');
   publishedAtUtcMs=r.utc_at_anchor+(r.sealed_game_ms-r.world_at_anchor)/CLOCK;
   need(n(publishedAtUtcMs,r.utc_at_anchor,Math.min(opensAtUtcMs,r.now_utc_ms))&&wallToGame(publishedAtUtcMs)===r.sealed_game_ms,
    'publication-wall-time-not-provable');
   // Deterministic content commitment of the immutable production seal.
   // This is not a second signature and contains no voter or ballot data.
   publicationSealRoot=await digest(['xile-c38-v3-primary-publication-seal/1',id,release.registry,release.commitment,
    release.planDigest,release.npcManifest,release.directoryRoot,release.crosswalkRoot,original.releaseDigest,
    r.sealed_game_ms,clockRevision,publishedAtUtcMs,opensAtUtcMs,closesAtUtcMs]);
   if(npcBackground){
    // Native seal authorizes only private deterministic computation of the
    // already fixed window. No dependence on the final attendance seal.
    need(r.closed_game_ms===null||n(r.closed_game_ms,r.closes_at_game_ms,MAX),'invalid-native-close');
    phase='npc-background';
   }else if(r.now_utc_ms<closesAtUtcMs){
    need(!precertificate&&r.closed_game_ms===null,'not-at-verified-wall-cutoff');
    phase=r.now_utc_ms<opensAtUtcMs?'published-unopened':'voting';
   }else{
    need(n(r.closed_game_ms,r.closes_at_game_ms,MAX),'no-c38-closure');
    if(precertificate)phase='awaiting-wall-certificate';
    else{
     const c=await readVerifiedWallClosure(id);
     // The legacy primary row proves actual closure on its own game clock.
     // It must never be reinterpreted as the wall UTC receipt.
     need(c?.verified===true&&c.clock==='wall-utc'&&eq(c,release,['id','registry','commitment','planDigest','opensAtUtcMs','closesAtUtcMs'])&&
      n(c.closedAtUtcMs,closesAtUtcMs,r.now_utc_ms)&&[c.closureSealRoot,c.onlineSealRoot,c.attendanceRoot].every(x=>is(x,H)),
       'no-independent-wall-closure');
     closedAtUtcMs=c.closedAtUtcMs;closureSealRoot=c.closureSealRoot;onlineSealRoot=c.onlineSealRoot;attendanceRoot=c.attendanceRoot;phase='closed-sealed';
    }
   }
  }
  const again=await lookup(id);
  const fixed=Object.keys(r).filter(k=>k!=='now_utc_ms'&&(!npcBackground||k!=='closed_game_ms'));
  if(marker)need(eq(marker,await backgroundMarker(id),['election_id','plan_digest','issue_digest']),'online-release-marker-changed');
  need(again&&eq(again,r,fixed)&&again.now_utc_ms>=r.now_utc_ms&&again.now_utc_ms<ext.expiresAtUtcMs&&
    ((phase==='npc-background'&&(again.closed_game_ms===r.closed_game_ms||
      r.closed_game_ms===null&&n(again.closed_game_ms,r.closes_at_game_ms,MAX)))||
     ((phase==='prepared-unopened'||phase==='published-unopened')&&again.now_utc_ms<opensAtUtcMs)||
     (phase==='voting'&&again.now_utc_ms<closesAtUtcMs)||
     ((phase==='closed-sealed'||phase==='awaiting-wall-certificate')&&again.now_utc_ms>=closesAtUtcMs)),'release-event-raced-or-expired');
  return {pin:F({...release,verified:true,confirmed:true,ownerGrantVerified:true,packageVerified:true,rollKind:LIVE_ROLL_V3,sourceContestId:sourceId,rosterBinding,sourceClockRevision:f.clockRevision,
   kind:'referendum',scope:SCOPE_V3,mappingVersion:MAP_VERSION_V3,environment:'production',preview:false,revoked:false,
   phase,published:phase!=='prepared-unopened',publicationSealVerified:phase!=='prepared-unopened',closureSealVerified:phase==='closed-sealed',
   nowUtcMs:again.now_utc_ms,closedAtUtcMs,publishedAtUtcMs,publicationSealRoot,closureSealRoot,onlineSealRoot,attendanceRoot,activeKeyIds,
   ...(marker?{onlineReleaseIssueDigest:marker.issue_digest,onlineReleasePlanDigest:marker.plan_digest,processingOnly:true,processingExpiresAtUtcMs:ext.expiresAtUtcMs}:{})}),issuePolicyDigest:ext.issuePolicyDigest,profileManifest:mf};
 }
 return F({async readBoundRelease(id){return (await check(id)).pin;},
  async hasOnlineMarker(id){need(is(id,ID),'exact-new-c38-contest');return !!await backgroundMarker(id);},
  async readNpcBackgroundRelease(id){return (await check(id,{npcBackground:true})).pin;},
  async readPrecertificateRelease(id){return (await check(id,{precertificate:true})).pin;},
  async readVerifiedPrivateIssuePolicy(id,input){
   const {pin,issuePolicyDigest,profileManifest}=await check(id,{npcBackground:input?.phase==='npc-background'});
   need(eq(pin,input,['planDigest','npcManifest','authorityPin']),'wrong-issue-request');
   const p=await readPrivateIssuePolicy(id,pick(pin,['planDigest','npcManifest','authorityPin']));
   need(p&&eq(p,pin,['id','planDigest','npcManifest','authorityPin'])&&await v3PrivateIssuePolicyDigest(p)===issuePolicyDigest,
    'not-owner-pinned-private-policy');
   return F({...pick(p,['id','planDigest','npcManifest','authorityPin','optionIds','privateSeed','policyJson']),
    rollKind:LIVE_ROLL_V3,verified:true,profileManifest:F(profileManifest)});
  },
 });
}
