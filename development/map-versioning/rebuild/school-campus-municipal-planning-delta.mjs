// Municipal/justice compact annex proposals are private static planning
// reservations only. Exact source owner, original door/parcel and parking
// remain; new legal rights, placement, access or capacity are never issued.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {streetRect} from '../../../site/city2d-rebuild-block.js';
import {expectedSchoolSourcePin} from './school-campus-site-review.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url)),base='development/map-versioning/rebuild/review/evidence/civic-compact-annex-site-94-v1/';
const check=(ok,msg)=>{if(!ok)throw Error(msg);},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sha=b=>createHash('sha256').update(b).digest('hex');
const pin=p=>Object.entries(expectedSchoolSourcePin).every(([k,v])=>p?.[k]===v);
export const municipalProofDigests=Object.freeze({pilot:'7b13b629742b742a5b0fafbd430eaff829ebf0b97b467cf235e63152e371771f',remaining:'3974df38a59903dd66cf63a826a136c8696da8aa5161e5a0d0d48d4c4dbace66',protection:'80e52b73d75ce74816d0c015ecf813b5f788f006f1ebcec51a05d19ef50b69a4',replacement:'184e62fdf387e11fdc273fbff80daddac1512086b0fc4b331d0547606aae58df'});
const noRights=o=>o?.mayActivate===false&&o?.authorizesWrite===false&&['actualLegalLandRights','actualPublicRoadConnection','actualNewDoorID','actualPlacement','actualRoomIdentityMapping','actualOperatingCapacity','actualAuthority'].every(k=>o[k]===null);
export function loadMunicipalPlanningReservations(ctx,{pilotFile=join(root,base,'pilot.json.gzip.b64'),pilotRaw,remainingFile=join(root,base,'remaining.json.gzip.b64'),remainingRaw,protectionFile=join(root,base,'protection-index.json.gzip.b64'),protectionRaw,replacementFile,replacementRaw,verifyOwnerDistricts=null}={}){
 const exact=(raw,file,key)=>{const encoded=raw??readFileSync(file,'utf8'),decoded=gunzipSync(Buffer.from(encoded.trim(),'base64'),{maxOutputLength:16*1024*1024});check(sha(decoded)===municipalProofDigests[key],'wrong exact municipal planning proof '+key);return JSON.parse(decoded);};
 const pilot=exact(pilotRaw,pilotFile,'pilot'),remaining=exact(remainingRaw,remainingFile,'remaining'),protection=exact(protectionRaw,protectionFile,'protection');
 for(const p of [pilot,remaining])check(p.scope==='original-civic-compact-annex-site-static-proposals-v1'&&pin(p.pin)&&p.sourceOnly===true&&p.existingOriginalSitesAndRoadsUnchanged===true&&noRights(p)&&p.rows.length===p.targets&&p.rows.filter(r=>r.proposal!==null).length===p.proposed,'invalid original civic proposal receipt');
 check(pilot.targets===4&&pilot.proposed===4&&remaining.targets===122&&remaining.proposed===90&&remaining.pending===32&&remaining.previousIndependentCivicSourceProofSHA===municipalProofDigests.pilot&&remaining.previousIndependentCivicProtectedQ===4,'municipal prior/current source boundaries differ');
 check(protection.sourceOnly===true&&protection.mayActivate===false&&protection.authorizesWrite===false&&protection.actualLandRights===null&&protection.rows.length===13237,'invalid original civic protection index');
 const manifest=new Map(ctx.artifact.manifest.districts.map(r=>[r.id,r])),seen=new Set(),rows=[],previousProposals=new Map(),all=[...pilot.rows.map(r=>[r,'pilot']),...remaining.rows.map(r=>[r,'remaining'])],ownerChecks=[],movedPending=[];
 check(all.filter(([r])=>r.type==='municipal-service').length===63&&all.filter(([r])=>r.type==='judicial-public-service').length===63,'municipal/judicial original owner coverage differs');
 const districts=new Set(all.map(([r])=>r.district));check(districts.size===63,'original civic district coverage differs');
 if(verifyOwnerDistricts!==null)check(Array.isArray(verifyOwnerDistricts)&&verifyOwnerDistricts.every(id=>manifest.has(id)),'invalid current civic owner validation scope');
 const actual=verifyOwnerDistricts===null?districts:new Set(verifyOwnerDistricts);
 for(const [r,k] of all){
  const id=r.district+':'+r.originalCivicId,ref=manifest.get(r.district);
  check(ref&&r.sourceDigest===ref.digest&&!seen.has(id)&&noRights(r),'municipal original identity/source/authority differs');seen.add(id);
  const moved= !r.proposal&&r.reason==='current unsigned candidate moved original fixed civic site; preserve original owner before annex selection';
  if(moved)movedPending.push(id);
  if(actual.has(r.district)&&!moved){
   const d=ctx.districtFor(r.district),old=d.view.locate(r.originalCivicId);
   const checks={present:!!old,admin:d.adminDigest===ref.adminDigest,type:old?.spec?.type===r.type,settlement:old?.settlementId===r.sourceSettlement,door:same(old?.point,r.originalDoor),threshold:same(old?.threshold,r.originalThreshold),footprint:same(old?.rect,r.originalFootprint),parcel:same(old?.parcel,r.originalParcel),parking:same(old?.bays,r.originalParking)};check(Object.values(checks).every(Boolean),'municipal original site/door/parking does not match current signed source '+id+' '+JSON.stringify(checks)+' selected='+!!r.proposal);
   ownerChecks.push(id);
  }
  if(!r.proposal)continue;
  const p=r.proposal;
  check(p.q.length===4&&p.q.every(Number.isSafeInteger)&&p.q[2]===1&&p.q[3]===1&&same(p.worldEnvelope,streetRect(...p.q))&&p.originalSiteUnchanged===true&&p.sourceGeometryOnly===true&&noRights(p),'municipal prospective parcel/authority differs');
  previousProposals.set(id,r);rows.push({id:'municipal-provisional:'+id,district:r.district,q:p.q,rect:p.worldEnvelope,protectWhole:true,sourceDigest:ref.digest,adminDigest:ref.adminDigest,originalOwnerId:r.originalCivicId,originalType:r.type,oldDoor:r.originalDoor,oldFootprint:r.originalFootprint,oldParking:r.originalParking,proofSha256:municipalProofDigests[k],geometryOnly:true,actualLandRights:null,mayActivate:false});
 }
 check(rows.length===94&&new Set(rows.map(r=>r.q.join(','))).size===94&&movedPending.length===28,'municipal selected source union differs');
 const retired=[],replacements=[];
 if(replacementRaw!==undefined||replacementFile!==undefined){
  const overlay=exact(replacementRaw,replacementFile,'replacement');
  check(overlay.scope==='six-existing-civic-annex-school-path-protection-replacements-v1'&&pin(overlay.pin)&&overlay.sourceOnly===true&&overlay.existingOriginalSitesAndRoadsUnchanged===true&&noRights(overlay)&&overlay.targets===6&&overlay.proposed===6&&overlay.pending===0&&overlay.rows.length===6&&overlay.previousCivicPilotProofSHA===municipalProofDigests.pilot&&overlay.previousCivicRemainingProofSHA===municipalProofDigests.remaining&&overlay.schoolPathProofSHA==='2fa49f602bf74f4225c1b48ed9e47f9a53fdef289e0aa765586d75366f57988a'&&overlay.schoolCurrentSummaryGitBlob==='b6e237810a2c1df2c9183c5374a85d86298392d3'&&overlay.oldCivicCandidateQProtected===94&&overlay.allOtherCivicRowsRetained===120&&overlay.schoolCurrentQProtected===1532,'wrong exact six-candidate civic replacement receipt');
  const previousByOwner=new Map(rows.map(r=>[r.district+':'+r.originalOwnerId,r])),seenReplacement=new Set();
  for(const r of overlay.rows){
   const id=r.district+':'+r.originalCivicId,previous=previousByOwner.get(id),original=previousProposals.get(id),p=r.proposal;
   check(previous&&original&&!seenReplacement.has(id)&&r.sourceDigest===previous.sourceDigest&&r.type===original.type&&same(r.originalDoor,original.originalDoor)&&same(r.originalThreshold,original.originalThreshold)&&same(r.originalFootprint,original.originalFootprint)&&same(r.originalParcel,original.originalParcel)&&same(r.originalParking,original.originalParking)&&same(r.previousCivicCandidate,original.proposal)&&noRights(r)&&p&&noRights(p)&&p.originalSiteUnchanged===true&&p.sourceGeometryOnly===true&&p.q.length===4&&p.q.every(Number.isSafeInteger)&&p.q[2]===1&&p.q[3]===1&&same(p.worldEnvelope,streetRect(...p.q))&&!same(p.q,previous.q)&&typeof r.protectedSchoolSourceId==='string'&&['wing','gym','field','court'].includes(r.protectedSchoolKind),'civic replacement does not preserve original exact source and previous selected receipt');
   seenReplacement.add(id);
   // Old unsigned proposals retain exclusive candidate land locks. They
   // never built a wall: the exact superseding proposal changes only the
   // prospective obstacle projection, not the original signed street.
   previous.pathProtection=false;previous.supersededUnsignedCandidate=true;retired.push(previous);
   const next={...previous,id:'municipal-provisional:'+id+':replacement',q:p.q,rect:p.worldEnvelope,pathProtection:true,supersededUnsignedCandidate:false,oldCandidateQ:previous.q,proofSha256:municipalProofDigests.replacement,protectedSchoolSourceId:r.protectedSchoolSourceId,protectedSchoolKind:r.protectedSchoolKind,actualLandRights:null,mayActivate:false};
   rows.push(next);replacements.push(next);
  }
  check(retired.length===6&&replacements.length===6&&rows.length===100&&new Set(rows.map(r=>r.q.join(','))).size===100,'civic conservative100 q union differs');
 }
 const {replacement,...originalDigests}=municipalProofDigests;
 return {rows,retired,replacements,currentProspectiveCount:rows.length-retired.length,digests:replacementRaw!==undefined||replacementFile!==undefined?municipalProofDigests:originalDigests,actualOriginalOwnerChecks:ownerChecks,movedOriginalPendingNoNewQ:movedPending,sourceOnly:true,actualLandRights:null,mayActivate:false,formalWriteAuthorized:false};
}
