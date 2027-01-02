// Exact source-only planning ledger; no placement, rights, capacity, or runtime.
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {isDeepStrictEqual as same} from 'node:util';
export const pins=Object.freeze({
  "pilot": {
    "ref": "cf21ba33f0a1dd4972aa2ec4c27fb2f3f0afdc7a",
    "path": "development/map-versioning/rebuild/review/evidence/civic-compact-annex-site-94-v1/pilot.json.gzip.b64",
    "rawSHA": "7b13b629742b742a5b0fafbd430eaff829ebf0b97b467cf235e63152e371771f",
    "gitBlob": "9d1bbd962170bc56d79be5596a6276174422b253"
  },
  "remaining": {
    "ref": "cf21ba33f0a1dd4972aa2ec4c27fb2f3f0afdc7a",
    "path": "development/map-versioning/rebuild/review/evidence/civic-compact-annex-site-94-v1/remaining.json.gzip.b64",
    "rawSHA": "3974df38a59903dd66cf63a826a136c8696da8aa5161e5a0d0d48d4c4dbace66",
    "gitBlob": "f092009aff35f8c65000d0b4359ee9b4254d0a31"
  },
  "repair": {
    "ref": "2cd38bd197db11695559804865eb8dc97416b61b",
    "path": "development/map-versioning/rebuild/review/evidence/civic-six-school-path-repair-v1/six-replacement-proposals.json.gzip.b64",
    "rawSHA": "184e62fdf387e11fdc273fbff80daddac1512086b0fc4b331d0547606aae58df",
    "gitBlob": "e04feebd55f296ff16aad18c168b4599377422a4"
  },
  "restored": {
    "ref": "255bc5886362d91fbfad5f73f442b2747c79a8fd",
    "path": "development/map-versioning/rebuild/review/evidence/restored-municipal-annex-sites-28-v1/restored-municipal-28-site-proposals.json.gzip.b64",
    "rawSHA": "89b0c3abbaaef378c030043d82f52b21e8e7ea8d37f533ebf439a812a626906e",
    "gitBlob": "65aa5db93e073d0795f5e75bd3f2af46e6cc8da7"
  },
  "residual": {
    "ref": "cb5279d1ca2fe0988fce58c34c2fa5b6011af0ac",
    "path": "development/map-versioning/rebuild/review/evidence/four-residual-civic-annex-v1/four-residual-native-negative-proof.json.gzip.b64",
    "rawSHA": "6223e2d9773b0af459718cdab7f965c31eb028d8306452b76b3b57519b84adc0",
    "gitBlob": "dde8e24784bce06228b84f975eeca2e967b64156"
  },
  "restoredRepair": {
    "ref": "f5e7985cfa5418942a163aef84a76a65371c6e48",
    "path": "development/map-versioning/rebuild/review/evidence/restored-municipal-four-school-path-repair-v1/four-restored-municipal-replacements.json.gzip.b64",
    "rawSHA": "29ccc89c35a24184fba13cb1fbe5a416c4ddf9794060ecbd52e4c2cbfb099359",
    "gitBlob": "59c834b7644dfab94d992240cf796598bfcf7c59"
  }
});
const sha=x=>createHash('sha256').update(x).digest('hex'),check=(x,m)=>{if(!x)throw Error(m)};
const key=r=>r.district+'|'+r.originalCivicId;
const fields=['district','originalCivicId','type','sourceDigest','originalDoor','originalThreshold','originalFootprint','originalParcel','originalParking'];
const fieldsOf=r=>Object.fromEntries(fields.map(k=>[k,r[k]])),sameOwner=(a,b)=>same(fieldsOf(a),fieldsOf(b));
const safe={actualLandRights:null,actualBuildingRegistration:null,actualBusinessOperation:null,actualAuthority:null,actualWorksiteMigration:null,actualAccess:null,actualOperatingCapacity:null,authorizesWrite:false,mayActivate:false,sourceOnly:true};
function exact(name,data){const pin=pins[name],base64=String(data).trim();check(createHash('sha1').update('blob '+(Buffer.byteLength(base64)+1)+'\0').update(base64+'\n').digest('hex')===pin.gitBlob,'wrong exact original Git proof '+name);const bytes=gunzipSync(Buffer.from(base64,'base64'));check(sha(bytes)===pin.rawSHA,'wrong exact decoded source proof '+name);const x=JSON.parse(bytes);check(x.sourceOnly===true&&x.mayActivate===false&&x.authorizesWrite===false,'proof not source-only '+name);return x;}
function proposalShape(p){check(p&&p.mayActivate===false&&p.authorizesWrite===false&&p.actualLegalLandRights===null&&p.actualPlacement===null&&p.originalSiteUnchanged===true&&Array.isArray(p.q)&&p.q.length===4&&p.q.every(Number.isSafeInteger)&&p.q[2]===1&&p.q[3]===1&&p.maximumSourcePathPlusConnectorM<=800&&p.maximumSourcePathPlusConnectorM>0,'non-provisional or invalid geometry');const f=p.prospectiveFootprint;check(f.length===4&&f.every(Number.isFinite)&&f[2]>0&&f[3]>0,'candidate footprint');return {q:p.q,prospectiveFootprint:f,prospectiveGrossM2:f[2]*f[3]/576,prospectiveDoorPoint:p.prospectiveDoorPoint,prospectiveThreshold:p.prospectiveThreshold,prospectiveParkingRects:p.prospectiveUnassignedParkingRects,maximumSourcePathPlusConnectorM:p.maximumSourcePathPlusConnectorM,actualUnsignedRestoredCandidateDigest:p.actualUnsignedRestoredCandidateDigest??null,...safe};}
export function assembleCivicPlanningLedger(exactInputs){const sd=Buffer.from(exactInputs.schoolSixDelta);check(createHash('sha1').update('blob '+sd.length+'\0').update(sd).digest('hex')==='defe892e6852308538acbda03ac0f0effa0140a6','exact independent six school path review');const sc=JSON.parse(sd);check(sc.sourceOnly===true&&sc.mayActivate===false&&sc.replacementRawSHA===pins.repair.rawSHA&&sc.directOverlaps.length===0&&sc.actualRouteAudit.reverified===28&&sc.actualRouteAudit.unverifiable.length===0&&sc.actualRouteAudit.conflicts.length===0,'six replacement school source path review not clear');const sd28=Buffer.from(exactInputs.school28Delta);check(createHash('sha1').update('blob '+sd28.length+'\0').update(sd28).digest('hex')==='a43825db1835552dd1bf219d2fa55266feb57ffa','exact independent restored28 school path review');const sc28=JSON.parse(sd28);check(sc28.sourceOnly===true&&sc28.mayActivate===false&&sc28.sourceRefs.new28.rawSHA===pins.restored.rawSHA&&sc28.globalDirectOverlaps.length===0&&sc28.actualRouteReverified===59&&sc28.unverifiable.length===0&&sc28.conflicts.length===5,'restored28 path scope differs');const affectedRestored=new Set(sc28.conflicts.flatMap(x=>x.conflicts.map(y=>y.owner.replace('municipal-restored-provisional:','').replace(':','|'))));check(affectedRestored.size===4,'four exact affected restored owners');const B=exact('pilot',exactInputs.pilot),R=exact('remaining',exactInputs.remaining),F=exact('repair',exactInputs.repair),M=exact('restored',exactInputs.restored),N=exact('residual',exactInputs.residual),F2=exact('restoredRepair',exactInputs.restoredRepair);
 check(B.targets===4&&B.proposed===4&&R.targets===122&&R.proposed===90&&F.targets===6&&F.proposed===6&&M.targets===28&&M.proposed===28&&N.targets===4&&N.proposed===0&&N.searchCapped===1&&F2.targets===4&&F2.proposed===4&&F2.previousRestoredAnnexRawSHA===pins.restored.rawSHA,'source scopes differ');
 check([R,F,M,N,F2].every(x=>same(x.pin,B.pin)),'signed source revision differs');
 const base=[...B.rows.map(r=>({r,kind:'pilot'})),...R.rows.map(r=>({r,kind:'remaining'}))],baseMap=new Map(base.map(x=>[key(x.r),x])),repairs=new Map(F.rows.map(r=>[key(r),r])),recovered=new Map(M.rows.map(r=>[key(r),r])),negatives=new Map(N.rows.map(r=>[key(r),r])),restoredRepairs=new Map(F2.rows.map(r=>[key(r),r]));
 check(base.length===126&&baseMap.size===126&&repairs.size===6&&recovered.size===28&&negatives.size===4&&restoredRepairs.size===4&&[...restoredRepairs.keys()].every(k=>affectedRestored.has(k)&&recovered.has(k)),'original site identities differ');
 const soft=[],cur=[],rows=[],reserve=(r,p,lineage,current)=>{const o=proposalShape(p);soft.push({district:r.district,originalCivicId:r.originalCivicId,type:r.type,q:o.q,sourceProof:lineage,currentProspective:current,...safe});if(current)cur.push({district:r.district,originalCivicId:r.originalCivicId,type:r.type,...o,sourceProof:lineage});return o};
 for(const {r,kind}of base){const k=key(r),a=repairs.get(k),m=recovered.get(k),n=negatives.get(k),f2=restoredRepairs.get(k);check(Number(!!a)+Number(!!m)+Number(!!n)<=1,'overlapping civic evidence owner');
  let state,proposal=null,history=null,source=kind,reason=null;
  if(a){check(r.proposal&&sameOwner(r,a)&&same(r.proposal,a.previousCivicCandidate)&&a.proposal,'exact six original candidate references differ');history=reserve(r,r.proposal,kind,false);proposal=reserve(a,a.proposal,'repair',true);state='six_replacement_current_geometry_school_source_crosschecked';source='repair';}
  else if(m){check(!r.proposal&&r.reason.includes('current unsigned candidate moved original fixed civic site')&&sameOwner(r,m)&&m.proposal&&m.proposal.actualUnsignedRestoredCandidateDigest&&m.proposal.actualUnsignedRestoredCandidateForward&&m.proposal.actualUnsignedRestoredCandidateReverse,'exact 28 original worksite restore owner differs');if(f2){check(sameOwner(m,f2)&&same(m.proposal,f2.previousRestoredMunicipalCandidate)&&f2.proposal,'four exact old restored geometry owners differ');history=reserve(m,m.proposal,'restored',false);proposal=reserve(f2,f2.proposal,'restoredRepair',true);state='restored_original_worksite_replacement_geometry_pending_new_school_path_crosscheck';source='restoredRepair';}else{check(!affectedRestored.has(k),'unresolved affected restored site');proposal=reserve(m,m.proposal,'restored',true);state='restored_original_worksite_current_geometry_school_source_crosschecked';source='restored';}}
  else if(n){check(!r.proposal&&sameOwner(r,n)&&same(r,n.previousActualNegativeProof)&&!n.proposal,'four exact residual proof differs');state=n.actualNativeRouteSearchCapped?'bounded_native_search_incomplete':'distinct_two_cell_geometry_not_found';source='residual';reason=n.reason;}
  else {check(r.proposal,'unclassified base source owner');proposal=reserve(r,r.proposal,kind,true);state='original_current_geometry_source_reviewed';}
  rows.push({...fieldsOf(r),currentProspectiveGeometry:proposal,retiredGeometry:history,candidateState:state,sourceProof:source,reason,...safe});
 }
 check(rows.length===126&&cur.length===122&&soft.length===132&&new Set(soft.map(x=>x.q.join(','))).size===132,'civic planning current or soft grid duplicate');
 const byType=Object.fromEntries(['municipal-service','judicial-public-service'].map(type=>{const x=cur.filter(r=>r.type===type);return [type,{originalTargets:rows.filter(r=>r.type===type).length,prospectiveSites:x.length,prospectiveGrossM2:x.reduce((n,r)=>n+r.prospectiveGrossM2,0)}]}));
 check(byType['municipal-service'].originalTargets===63&&byType['judicial-public-service'].originalTargets===63&&byType['municipal-service'].prospectiveSites===60&&byType['judicial-public-service'].prospectiveSites===62,'civic type totals differ');
 return {scope:'exact-original-civic-annex-provisional-ledger-v2',sourcePin:B.pin,pins,schoolSixDeltaProof:{ref:'b7be513b7850d6a1cfec607bddd52b7bf35c84de',path:'development/map-versioning/rebuild/evidence/school-multiparcel-v75-civic-six-replacement-path-delta-proof.json',gitBlob:'defe892e6852308538acbda03ac0f0effa0140a6'},schoolRestored28DeltaProof:{ref:'59c7089980b9f2d3b24a4106069c8f2d3ba06236',path:'development/map-versioning/rebuild/evidence/school-multiparcel-v76-restored-municipal28-path-delta-proof.json',gitBlob:'a43825db1835552dd1bf219d2fa55266feb57ffa'},counts:{originalTargets:126,prospectiveSites:122,softProtectedGridReservations:132,retiredHistoricalGeometry:10,unresolvedOriginalSites:4,boundedSearchPending:1,schoolPathCrosscheckPendingRestoredGeometry:4},byType,rows,currentProspectiveReservations:cur,softProtectedReservations:soft,...safe};
}
