// Private preflight. Identifies the exact plan to put before the independent
// approval roles. It cannot publish an event, approve a law, or authorize itself.
import {nationalRulePins} from './official-r-launch-world.mjs';
import {newAdministrativePublicationGate} from './publication-gate.mjs';
import {newOfficialNationalRosterReader} from './official-identity-bind-national.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
const need=(x,m)=>{if(!x)throw Error('national-candidate:'+m)};
const h=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const F=Object.freeze;
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),b=>b.toString(16).padStart(2,'0')).join('');
export function createNationalApprovalCandidate({env,inputs,playerRollKey,readApprovedPreset,readSigningCustody,
 readPrivatePackage,readUniquenessCertificate,trustedUniquenessKey,authorize}={}){
 const db=env?.XILE_ELECTION_DB,ownerUid=env?.XILE_OWNER_UID;
 need(typeof db?.prepare==='function'&&[inputs?.readClock,inputs?.civic,readApprovedPreset,readSigningCustody,
  readPrivatePackage,readUniquenessCertificate,authorize].every(x=>typeof x==='function'),'private-dependencies');
 return async function candidate({id,npcManifest,session}){
  need(typeof id==='string'&&/^c38-ref-[A-Za-z0-9_-]{1,54}$/.test(id)&&h(npcManifest),'id');
  const actor=await authorize(session);
  need(actor?.verified===true&&actor.role==='superadmin'&&(ownerUid===undefined||actor.officialId===ownerUid)&&Array.isArray(actor.allowed)&&actor.allowed.includes('publish-referendum'),'permission');
  const [player,clock,text,pins]=await Promise.all([inputs.civic(id),inputs.readClock(),readPrivatePackage(npcManifest),nationalRulePins()]);
  need(typeof text==='string'&&text.length<=524288,'private-package');
  const r=JSON.parse(text),pkg=await encodeC38RollPackage(r),f=r.fence;
  need(pkg.text===text&&pkg.manifest===npcManifest&&r.id===id&&clock.revision===f.clockRevision&&
    f.cutoffWorldMs>=clock.anchorWorldMs&&f.cutoffWorldMs<=clock.worldMs&&f.districts.length===8&&f.districts.every((x,i)=>x===i),'snapshot');
  const a=await readApprovedPreset({id,registry:r.registry,worldMs:f.cutoffWorldMs,text:player.title});
  need(a?.verified===true&&a.id===id&&a.text===player.title&&a.registry===r.registry&&a.worldMs===f.cutoffWorldMs&&
   a.authorityPin===r.authorityPin&&a.snapshotRoot===r.snapshotRoot&&a.identityRoot===r.identityRoot&&
   a.sourceContext?.clockRevision===clock.revision&&a.population===f.population,'unapproved-proposal');
  const toWorld=t=>clock.anchorWorldMs+50*(Date.parse(t)-clock.anchorServerMs);
  const approvalPin=await hash(['xile-national-approval-evidence/1',id,pins.lawDigest,pins.mappingVersion,pins.directoryRoot,
    player.civicRevision,player.playerRollRoot,r.authorityPin,npcManifest]);
  // Only an independently reviewed NPC package bound to this frozen civic title
  // can be proposed. The roster reader verifies the two authorities and audit.
  const p=F({id,kind:'referendum',status:'approved',scopeId:pins.scope,preview:false,approvalPin,
    eligibilityDigest:f.basisDigest,lawDigest:pins.lawDigest,proposalText:player.title,playerRollRoot:player.playerRollRoot,
    civicRevision:player.civicRevision,playerRoll:player.playerRoll,npcManifest,registry:r.registry,commitment:r.commitment,
    clockRevision:clock.revision,clockAnchorWorldMs:clock.anchorWorldMs,clockAnchorServerMs:clock.anchorServerMs,
    frozenWorldMs:f.cutoffWorldMs,opensAt:toWorld(player.opensAt),closesAt:toWorld(player.closesAt)});
  const proposal=k=>k===id?p:null;
  const readVerifiedRosters=newOfficialNationalRosterReader({db,playerRollKey,readApprovedNationwidePlan:proposal,
    readApprovedPreset,readPrivatePackage,readUniquenessCertificate,trustedUniquenessKey});
  const gate=newAdministrativePublicationGate({authorize,ownerUid,readProposal:proposal,readClock:inputs.readClock,
   readLaw:async digest=>digest===pins.lawDigest?F({id:'xile-next-referendum-equal-v1',approved:true,official:true,
     playerWeight:1,politicalNpcWeight:1,validBallots:'yes+no',outcome:'strict-majority-of-combined-valid',
     tie:'not-passed',zeroValid:'no-result',digest}):null,
   readTerritory:()=>null,readVerifiedRosters,readSigningCustody});
  const ticket=await gate.check(id,session);
  if(!ticket.ready)return F({ready:false,codes:ticket.codes});
  const again=await gate.recheck(ticket,session);
  need(again.ready&&again.planDigest===ticket.planDigest,'approval-changed');
  return F({ready:true,scope:'unsigned-national-proposal-only',authorizedForPublication:false,
   planDigest:ticket.planDigest,id,approvalPin,lawDigest:pins.lawDigest,directoryRoot:pins.directoryRoot,mappingVersion:pins.mappingVersion,
   clockRevision:clock.revision,worldAtAnchor:clock.anchorWorldMs,utcAtAnchor:clock.anchorServerMs,
   opensAt:p.opensAt,closesAt:p.closesAt,registry:r.registry,commitment:r.commitment,playerRollRoot:p.playerRollRoot,
   npcManifest,playerRegistered:player.playerRoll,npcRegistered:pkg.registered,politicalPopulation:f.population,
   npcPlanJson:JSON.stringify(pkg.plan),npcAuthorityDigest:r.authorityPin});
 };
}
