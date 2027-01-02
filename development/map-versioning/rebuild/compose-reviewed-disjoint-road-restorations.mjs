// Combine independently reviewed, disjoint native district restorations without
// overwriting a different agent's result. This is an unsigned source inventory,
// never a map, route/land approval, runtime, deployment, or formal data writer.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
const sha=b=>createHash('sha256').update(b).digest('hex');
const ck=(x,m)=>{if(!x)throw Error(m)};
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const parse=(b,h,label)=>{ck(hex(h)&&sha(b)===h,'wrong independently pinned '+label);return JSON.parse(b)};
const unsigned=(v,label)=>{ck(v?.sourceOnly===true&&v?.signedMap===false&&v?.mayActivate===false&&v?.formalWriteAuthorized!==true&&v?.authorizesWrite!==true,label+' is not unsigned source only');for(const [k,w] of Object.entries(v))if(k.startsWith('actual')&&(/Rights|Authority|Access|Capacity|Service|Traffic|Expansion|FormalMap|Approval|CompleteRouteReview/.test(k)))ck(w===null||w===false,label+' carries authority '+k);};
const index=(rows,label)=>{ck(Array.isArray(rows),label+' rows required');const m=new Map(rows.map(q=>[q.district,q]));ck(m.size===rows.length&&[...m.keys()].every(x=>typeof x==='string'&&/^YD-[A-Z0-9-]+$/.test(x)),label+' duplicate/invalid district');return m;};
const routes=v=>Object.fromEntries(['metro','footways','shopping','passages'].map(k=>[k,v[k]??null]));
const raw=(x,digest,label)=>{ck(hex(digest)&&sha(x)===digest,label+' raw mismatch');return x;};
const addUnique=(set,k,label)=>{ck(typeof k==='string'&&k.length>0&&!set.has(k),'duplicate '+label+' '+k);set.add(k);};
const invariantCounts=['districts','restoredOriginalHosts','restoredOriginalGates','railRetargetedOriginalBlocks'];
// A legacy base predating this composition guard can only be accepted through
// its independently reviewed exact inventory→proof mapping. Later outputs carry
// their complete ordered lineage, committed by their own inventory digest.
const legacyLineage=Object.freeze({'0e4af5300320514928a7f557008cf96559c7d5f226b275ad8ec43cb384a4a47a':Object.freeze(['fc7e106ec83d0ceb2da8caee854979a5d6df4cf03785f596031000da20951a9e'])});
const authorityKeys=new Set(['formalWriteAuthorized','authorizesWrite','mayActivate','signedMap','actualLandRights','actualRoadAuthority','actualRoadAccess','actualOperatingCapacity','actualOperatingTraffic','actualFormalMap','actualHospitalExpansion','actualMigrationApproval','actualStationOperatingService','actualCompleteRouteReview','actualNewAnnexSite','actualAnnexAuthority']);
function nestedNoAuthority(x,label){if(x&&typeof x==='object')for(const [k,v] of Object.entries(x)){if(authorityKeys.has(k))ck(v===false||v===null,label+' nested authority '+k);if(v&&typeof v==='object')nestedNoAuthority(v,label);}}
function lineageEntry(proof,proofSHA){return {proofSHA,inventoryParentSHA:proof.sourcePins?.overlay,districts:proof.rows.map(r=>({district:r.district,originalDigest:r.originalDigest,previousCandidateDigest:r.previousCandidateDigest,previousReviewDigest:r.previousReviewDigest,candidateDigest:r.candidateDigest,reviewDigest:r.reviewDigest})).sort((a,b)=>a.district<b.district?-1:a.district>b.district?1:0)};}
export function verifyRestorationLineage({baseInventoryBytes,expectedBaseInventorySHA,priorAcceptedProofs=[]}){
 const base=parse(baseInventoryBytes,expectedBaseInventorySHA,'lineage base');unsigned(base,'lineage base');nestedNoAuthority(base,'lineage base');
 const previousRoads=new Set(),previousBlocks=new Set(),previousFacilities=new Set(),lastByDistrict=new Map(),lineage=[];
 const declared=base.cumulativeRoadProofLineage,known=legacyLineage[expectedBaseInventorySHA];
 if(declared!==undefined)ck(Array.isArray(declared)&&declared.every(x=>hex(x.proofSHA)&&hex(x.inventoryParentSHA)&&Array.isArray(x.districts)),'invalid prior lineage ledger');
 const expectedProofs=known??(declared?.map(x=>x.proofSHA)??[]);
 ck(expectedProofs.length===priorAcceptedProofs.length&&new Set(expectedProofs).size===expectedProofs.length,'prior proofs missing or not exact current base lineage');
 for(let i=0;i<priorAcceptedProofs.length;i++){
   const v=priorAcceptedProofs[i];ck(v.expectedSHA===expectedProofs[i],'wrong exact prior proof at lineage position '+i);
   const p=parse(v.bytes,v.expectedSHA,'prior road restoration proof');unsigned(p,'prior');nestedNoAuthority(p,'prior');ck(same(p.parentPin,base.parentPin),'prior proof signed generation differs');
   const entry=lineageEntry(p,v.expectedSHA);ck(hex(entry.inventoryParentSHA)&&entry.districts.length>0,'prior lineage row missing');if(declared)ck(same(entry,declared[i]),'prior proof differs from base lineage ledger');
   const keys=new Set();for(const r of entry.districts){ck(!keys.has(r.district)&&[r.originalDigest,r.previousCandidateDigest,r.previousReviewDigest,r.candidateDigest,r.reviewDigest].every(hex),'prior district pins invalid');keys.add(r.district);const last=lastByDistrict.get(r.district);if(last)ck(last.originalDigest===r.originalDigest&&last.candidateDigest===r.previousCandidateDigest&&last.reviewDigest===r.previousReviewDigest,'prior sequential district link broken '+r.district);lastByDistrict.set(r.district,r);}
   for(const x of p.blocks){addUnique(previousBlocks,x.district+'\0'+x.blockKey,'prior block');addUnique(previousFacilities,x.removedInstitution,'prior facility');}for(const x of p.rows)for(const road of x.roads)addUnique(previousRoads,road.id,'prior road');lineage.push(entry);
 }
 const current=index(base.rows,'lineage base');for(const [id,r] of lastByDistrict){const now=current.get(id);ck(now?.originalDigest===r.originalDigest&&now.unsignedCandidateDigest===r.candidateDigest&&now.reviewDigest===r.reviewDigest,'prior proof latest district not bound to current base '+id);if(known)ck(now.priorRoadOverlayDigest===r.previousCandidateDigest&&now.priorRoadOverlayReviewDigest===r.previousReviewDigest,'legacy exact preceding candidate/review not bound '+id);}
 ck(previousRoads.size===(base.counts.restoredOriginalRoads??0)&&previousBlocks.size===(base.counts.restoredOriginalHospitalBlocks??0),'base cumulative restoration IDs lack exact prior proofs');
 return {previousRoads,previousBlocks,previousFacilities,lineage};
}
export function composeReviewedDisjointRoadRestorations({parentManifestBytes,baseInventoryBytes,expectedBaseInventorySHA,priorAcceptedProofs=[],overlays,readOriginal,readBaseCandidate,readCandidate,readNativeReview}){
 const base=parse(baseInventoryBytes,expectedBaseInventorySHA,'parent unsigned inventory');unsigned(base,'base');
 const original=parse(parentManifestBytes,base.parentPin?.manifestDigest,'signed original manifest');
 ck(original.revision===base.parentPin.revision&&original.districts.length===296,'wrong original scope');
 const baseRows=index(base.rows,'base');ck(baseRows.size===296&&base.counts.districts===296,'national inventory incomplete');
 ck(Array.isArray(overlays)&&overlays.length>0,'at least one independently reviewed overlay required');
 const {previousRoads,previousBlocks,previousFacilities,lineage}=verifyRestorationLineage({baseInventoryBytes,expectedBaseInventorySHA,priorAcceptedProofs});
 const changes=new Map(),roads=new Set(previousRoads),blocks=new Set(previousBlocks),facilities=new Set(previousFacilities),inputs=[];let newBlockCount=0,newRoadCount=0,newLots=0;
 for(const o of overlays){const child=parse(o.inventoryBytes,o.expectedInventorySHA,'child unsigned inventory'),proof=parse(o.proofBytes,o.expectedProofSHA,'child independent restoration proof');unsigned(child,'child inventory');unsigned(proof,'child proof');nestedNoAuthority(child,'child inventory');nestedNoAuthority(proof,'child proof');
   ck(same(child.parentPin,base.parentPin)&&same(proof.parentPin,base.parentPin)&&child.priorOverlaySHA===expectedBaseInventorySHA&&proof.sourcePins?.overlay===expectedBaseInventorySHA,'stale sibling or wrong parent; exact rebase required');
   const rows=index(child.rows,'child national'),delta=index(proof.rows,'child proof');ck(rows.size===296&&delta.size>0&&delta.size===proof.counts.districts&&proof.counts.otherNationalRows===296-delta.size,'wrong actual child scope');
   for(const k of invariantCounts)ck(child.counts[k]===base.counts[k],'protected national count changed: '+k);
   let branchBlocks=0,branchLots=0,branchRoads=0;const branchDistricts=new Set(delta.keys());
   for(const b of proof.blocks){ck(branchDistricts.has(b.district)&&Array.isArray(b.originalLotIDs)&&b.originalLotIDs.length>0&&b.unallocatedAnnexRequired===true&&b.actualNewAnnexSite===null&&b.actualAnnexAuthority===null,'unbound block or fabricated annex');unsigned(b,'block');addUnique(blocks,b.district+'\0'+b.blockKey,'restored block');addUnique(facilities,b.removedInstitution,'restored original institution');ck(new Set(b.originalLotIDs).size===b.originalLotIDs.length&&b.originalLotIDs.includes(b.removedInstitution),'original lot ledger mismatch');branchBlocks++;branchLots+=b.originalLotIDs.length;}
   for(const [id,current] of rows){const parent=baseRows.get(id),d=delta.get(id);ck(parent&&current.originalDigest===parent.originalDigest,'child changed original identity');if(!d){ck(same(parent,current),'unreviewed district mutation '+id);continue;}
     ck(!changes.has(id),'parallel district overlap requires exact native review/rebase: '+id);
     ck(d.originalDigest===parent.originalDigest&&d.previousCandidateDigest===parent.unsignedCandidateDigest&&d.previousReviewDigest===parent.reviewDigest,'stale district parent '+id);
     ck(d.candidateDigest===current.unsignedCandidateDigest&&d.reviewDigest===current.reviewDigest&&d.reviewRawDigest===current.reviewDigest,'candidate/review not bound to child inventory');
     ck(d.candidateDigest!==parent.unsignedCandidateDigest,'no actual district correction');
     for(const q of d.roads){ck(q.fullOriginalGeometry===true&&q.oldLaneCount===2&&q.oldSidewalkCount===2&&q.actualRoadAuthority===null&&Array.isArray(q.bidirectionalDriveM)&&q.bidirectionalDriveM.length===2&&q.bidirectionalDriveM.every(n=>Number.isFinite(n)&&n>0)&&Array.isArray(q.bothSidewalkDirectionsM)&&q.bothSidewalkDirectionsM.length===4&&q.bothSidewalkDirectionsM.every(n=>Number.isFinite(n)&&n>0)&&hex(q.nativeRouteSHA)&&hex(q.originalGeometryDigest),'no actual bidirectional native road proof');addUnique(roads,q.id,'original road');branchRoads++;}
     const cb=raw(readCandidate(o,id),d.candidateDigest,'candidate '+id),rb=raw(readNativeReview(o,id),d.reviewDigest,'native review '+id);ck(cb.length===d.candidateBytes&&rb.length===d.reviewRawBytes,'candidate/review bytes changed');
     const nr=JSON.parse(rb);nestedNoAuthority(nr,'native review');ck(nr.sourceOnly===true&&nr.mayActivate===false&&nr.authorizesWrite===false&&nr.district===id&&nr.previousDigest===parent.originalDigest&&nr.candidateDigest===d.candidateDigest,'native review binds wrong original/candidate');
     changes.set(id,{row:current,bytes:cb,receipt:o.expectedProofSHA});
   }
   ck(branchBlocks===proof.counts.restoredOriginalBlocks&&branchLots===proof.counts.restoredOriginalLots&&branchRoads===proof.counts.restoredOriginalRoads,'restoration totals not actual unique source');
   ck(proof.counts.originalStationHostsPreserved===base.counts.restoredOriginalHosts&&proof.counts.originalStationGatesPreserved===base.counts.restoredOriginalGates,'protected host proof changed');
   ck(child.counts.retainedPriorInstitutionExpansionReferences===base.counts.retainedPriorInstitutionExpansionReferences-branchBlocks&&proof.counts.remainingOriginalExpansionReferences===child.counts.retainedPriorInstitutionExpansionReferences,'expansion reference totals mismatch');
   ck(child.counts.restoredOriginalHospitalBlocks===(base.counts.restoredOriginalHospitalBlocks??0)+branchBlocks&&child.counts.restoredOriginalRoads===(base.counts.restoredOriginalRoads??0)+branchRoads,'cumulative child counts mismatch');
   newBlockCount+=branchBlocks;newRoadCount+=branchRoads;newLots+=branchLots;lineage.push(lineageEntry(proof,o.expectedProofSHA));inputs.push({inventorySHA:o.expectedInventorySHA,proofSHA:o.expectedProofSHA,districts:[...delta.keys()].sort()});
 }
 const priorModified=new Set(base.modifiedDistricts);ck(priorModified.size===base.counts.actualOverlayDistricts&&[...priorModified].every(id=>baseRows.has(id)),'base overlay district history mismatch');
 const out=[],modified=[];let originalBytes=0,priorBytes=0,finalBytes=0,exactOriginalUnchanged=0;
 for(const d of original.districts){const old=baseRows.get(d.id);ck(old?.originalDigest===d.digest,'signed district identity changed');const ob=raw(readOriginal(d.id),d.digest,'signed original '+d.id);ck(ob.length===d.bytes,'signed original size');const bb=old.unsignedCandidateDigest===d.digest?ob:raw(readBaseCandidate(d.id),old.unsignedCandidateDigest,'base candidate '+d.id);const delta=changes.get(d.id),now=delta?delta.bytes:bb;const row=delta?delta.row:old;ck(sha(now)===row.unsignedCandidateDigest,'final bytes mismatch');if(delta){const j=JSON.parse(now),p=JSON.parse(bb),o=JSON.parse(ob);ck(same(routes(j),routes(p))&&same(routes(j),routes(o))&&j.district===d.id&&same(j.format,o.format),'original route/format changed');modified.push(d.id);priorModified.add(d.id);}if(row.unsignedCandidateDigest===d.digest)exactOriginalUnchanged++;out.push(row);originalBytes+=ob.length;priorBytes+=bb.length;finalBytes+=now.length;}
 ck(out.length===296&&modified.length===changes.size,'unsigned final inventory incomplete');
 return {kind:'unsigned-reviewed-disjoint-road-overlay-not-map',parentPin:base.parentPin,priorOverlaySHA:expectedBaseInventorySHA,sourceInputs:inputs,cumulativeRoadProofLineage:lineage,counts:{...base.counts,districts:296,actualOverlayDistricts:priorModified.size,unchangedPriorRows:296-priorModified.size,exactOriginalUnchanged,retainedPriorInstitutionExpansionReferences:base.counts.retainedPriorInstitutionExpansionReferences-newBlockCount,restoredOriginalHospitalBlocks:blocks.size,restoredOriginalRoads:roads.size},currentBatch:{actualDistricts:modified.length,originalBlocks:newBlockCount,originalLots:newLots,originalRoads:newRoadCount},verifiedOriginalBytes:originalBytes,verifiedPriorBytes:priorBytes,verifiedCurrentBytes:finalBytes,modifiedDistricts:[...priorModified].sort(),currentModifiedDistricts:modified,rows:out,sourceOnly:true,signedMap:false,mayActivate:false,formalWriteAuthorized:false,authorizesWrite:false,actualLandRights:null,actualRoadAuthority:null,actualRoadAccess:null,actualOperatingCapacity:null,actualStationOperatingService:null,actualCompleteRouteReview:false,actualMigrationApproval:null,unresolved:['unallocated healthcare expansion plans and other unresolved original route concerns','actual private and public title/access/transport owner approval','formal signed map and official site acceptance']};
}
