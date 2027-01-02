// Apply preflight for only changed districts of exact new unsigned overlay.
// Reuse independently reviewed #2530 12,341 bindings; no unaffected re-scan.
// No signing, room/door assignment, official runtime or business permission.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {national,metre} from '../../../site/city2d-grid.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {fromFloor,toFloor} from '../../../site/city2d-rebuild-block.js';
import {readArtifact,hash} from './artifact.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ck=(a,m)=>{if(!a)throw Error(m)};
const lineage={
 baseLedgerSHA:'47939643414beca3e76fda43a7a2ca5c11167f4dbf8f5432f11808f8b266abd0',
 incrementLedgerSHA:'a083409a37454e8ca68bd115948d86e15243cf6f28ae67a7dfab9298cc1c58ad',
 baseDelta:{pr:2544,sourceMerge:'2bbe563eae9c4a9bfa055f80297dc11d26cf06a7',sha:'ce94c0ea2c6c715f47333d62fa1e4d1f9ceaa8c58f6b485c2c9570a685a083c2',lots:2448},
 incrementDelta:{pr:2551,sourceMerge:'8f66498ffe40df6681a8e1480a9b06e45addb0fc',sha:'9535ca553b6875d7cb54307771092beff0f7f4c5c663cc4ddbde82a765eeed8c',lots:9893},
 priorOverlay:{pr:2530,head:'751d692adf0cdf179639087a456e60217dc7cf81',sha:'1a7ec1562be6d7b275ecb7215ec27e4d95a5d401f656593ea65777c373a827d6'},
 changedOverlay:{pr:2547,head:'fdb0a353a8c37a84ccc50902ebbcbc08d4446162',inventoryRef:'1a5dbf94d2959f67378dd8789bc2cec412cb4d6e',inventoryPath:'development/map-versioning/rebuild/evidence/original-municipal-hospital-restoration-28-v1/national-overlay-inventory.json.gzip.b64',inventoryGzipSHA:'f533f57c3c16d1815b494cd12cbbf8017443731bf8ee060332bcbeceebc93b94',sourceMerge:'289bb21eeeb8cd874b401aff770599f58875bb00',sha:'94fe40a91ad693e5f3e2c3f1eb464f0468817021b0d811097e7b25b7ad6542d4',changedDistricts:28}
};
const pins={
 'site/city2d-grid.js':'0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb',
 'site/city2d-rebuild-district.js':'006267b3f879071579fecc55171f2b9b16a64b5b0a07ef5149b7cc95f4c8a942',
 'site/city2d-rebuild-block.js':'8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98',
 'development/map-versioning/rebuild/artifact.mjs':'0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf'
};
function raw(bytes,h,m){ck(sha(bytes)===h,'wrong exact bytes '+m);return JSON.parse(bytes);}
function frame(lot,p,group){
 const s=p.originalSpec,rect=lot.rect,threshold=fromFloor(lot,[s.frontage/2,s.depth]),outside=fromFloor(lot,[s.frontage/2,s.depth+metre]),size=['N','S'].includes(lot.facing)?[s.frontage,s.depth]:[s.depth,s.frontage];
 ck(eq(threshold,lot.threshold)&&eq(outside,lot.point)&&eq(toFloor(lot,threshold),[s.frontage/2,s.depth])&&eq(rect.slice(2),size),'wrong native child frame');
 const polygon=r=>{const [x,y,w,h]=r.rect;return [r.key,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(q=>fromFloor(lot,q)),fromFloor(lot,r.door),fromFloor(lot,r.point),null];};
 const context={rect:lot.rect,parcel:lot.parcel,point:lot.point,threshold:lot.threshold,facing:lot.facing,sidewalk:lot.sidewalk,corner:lot.corner,approach:lot.approach,bays:lot.bays};
 const shared={contextSHA:hash(context),parkingSHA:hash(lot.bays)};
 if(group==='base'){
  return {...shared,projectionSHA:hash(p.oldRoomLocalDoors.map(([id,door,point])=>[id,fromFloor(lot,door),fromFloor(lot,point)])),worldEntry:fromFloor(lot,p.entry),unassigned:p.newRoomLocalProposalKeys.map(polygon)};
 }
 const projections=p.changedFloors.map(f=>({level:f.level,entry:fromFloor(lot,f.entry),core:f.core?fromFloor(lot,f.core):null,oldRooms:f.oldRooms.map(([id,door,point])=>[id,fromFloor(lot,door),fromFloor(lot,point)]),unassigned:f.unassignedRooms.map(polygon)}));
 return {...shared,projectionSHA:hash(projections),unassigned:projections.flatMap(f=>f.unassigned.map(r=>[f.level,...r]))};
}
function baseRow(r,p){return {group:'base',id:r.id,place:r.place,rawBlock:r.rawBlock,profile:p,facing:r.originalFacing,rect:r.originalRect,door:r.originalDoor,threshold:r.originalThreshold,contextSHA:r.originalContextSHA,parkingSHA:r.originalParkingSHA,projectionSHA:r.existingWorldRoomDoorPointSHA,worldEntry:r.originalWorldEntry,unassigned:r.candidateWorldRoomProposals};}
function extraRow(r,p){const [id,place,rawBlock,index,facing,rect,door,threshold,contextSHA,parkingSHA,projectionSHA,unassigned]=r;return {group:'increment',id,place,rawBlock,profile:p,facing,rect,door,threshold,contextSHA,parkingSHA,projectionSHA,unassigned};}
function reviewRaw(r,digest,d,pin){
 const v=r.review??r;
 ck(r.district===d&&v.district===d&&v.candidateDigest===digest&&eq(v.parentPin,pin)&&v.sourceOnly===true&&v.authorizesWrite===false&&v.mayActivate===false,'wrong changed child review '+d);
 if(r.unsignedCandidateDigest!=null)ck(r.unsignedCandidateDigest===digest,'wrong wrapped child digest');
}
export function preflightChangedIndoorOwnerDrafts({parentRoot,baseLedgerBytes,incrementLedgerBytes,baseDeltaBytes,incrementDeltaBytes,priorInventoryBytes,currentInventoryBytes,resolveChangedRaw}){
 ck(national&&metre===24&&typeof resolveChangedRaw==='function','national static source required');
 for(const [path,h]of Object.entries(pins))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong native spine '+path);
 ck(typeof lineage.incrementDelta.sourceMerge==='string'&&lineage.incrementDelta.sourceMerge.length===40&&typeof lineage.changedOverlay.sourceMerge==='string'&&lineage.changedOverlay.sourceMerge.length===40,'independent source review pending');
 const a=raw(baseLedgerBytes,lineage.baseLedgerSHA,'base ledger'),b=raw(incrementLedgerBytes,lineage.incrementLedgerSHA,'increment ledger'),d0=raw(baseDeltaBytes,lineage.baseDelta.sha,'base exact previous delta'),d1=raw(incrementDeltaBytes,lineage.incrementDelta.sha,'increment previous delta'),old=raw(priorInventoryBytes,lineage.priorOverlay.sha,'prior overlay'),current=raw(currentInventoryBytes,lineage.changedOverlay.sha,'new overlay'),p=readArtifact(parentRoot);
 ck(p.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&[a.originalPin,b.originalPin,d0.originalPin,d1.originalPin,old.parentPin,current.parentPin].every(x=>eq(x,p.pin))&&a.originalLotCount===2448&&b.additionalLots===9893&&d0.counts.exactOriginalFrameAndContext===2448&&d1.counts.exactOriginalFrameAndContext===9893&&d0.mayActivate===false&&d1.mayActivate===false&&current.priorOverlaySHA===lineage.priorOverlay.sha&&current.currentBatch?.actualDistricts===lineage.changedOverlay.changedDistricts&&current.sourceOnly===true&&current.signedMap===false&&current.mayActivate===false&&current.formalWriteAuthorized===false,'wrong prior proof/new source authority');
 const map=x=>new Map(x.map(d=>[d.district,d])),A=map(a.districts),B=map(b.districts),D0=map(d0.districts),D1=map(d1.districts),O=map(old.rows),N=map(current.rows);
 ck([A,B,D0,D1,O,N].every(x=>x.size===296),'duplicate/missing district binding');
 const types=new Set([...a.profiles.map(x=>x.sourceType),...b.profiles.map(x=>x.type)]),changed=[],unchanged=[],issues=[],extra=[];
 const counts={exact:0,contextChanged:0,reprojectionRequired:0,profileChanged:0,missing:0,invalidFrame:0};
 let checkedLots=0,unchangedLots=0,rawChildren=0,rawReviews=0;const seen=new Set();
 for(const d of p.manifest.districts){
  const oldRow=O.get(d.id),newRow=N.get(d.id),a0=A.get(d.id),b0=B.get(d.id),prior0=D0.get(d.id),prior1=D1.get(d.id);
  ck([oldRow.originalDigest,newRow.originalDigest,a0.sourceDigest,b0.sourceDigest,prior0.oldSourceDigest,prior1.oldSourceDigest].every(v=>v===d.digest)&&[prior0.childDigest,prior1.childDigest].every(v=>v===oldRow.unsignedCandidateDigest)&&[prior0.reviewDigest,prior1.reviewDigest].every(v=>v===oldRow.reviewDigest),'old exact district review link changed');
  const rowCount=a0.rows.length+b0.rows.length;
  if(oldRow.unsignedCandidateDigest===newRow.unsignedCandidateDigest&&oldRow.reviewDigest===newRow.reviewDigest){unchangedLots+=rowCount;unchanged.push({district:d.id,oldLots:rowCount,childDigest:oldRow.unsignedCandidateDigest,reviewDigest:oldRow.reviewDigest,reused:true});continue;}
  ck(newRow.priorMunicipalBlockOverlayDigest===oldRow.unsignedCandidateDigest&&newRow.priorMunicipalBlockOverlayReviewDigest===oldRow.reviewDigest,'wrong direct new municipal overlay linkage');
  const review=raw(resolveChangedRaw(newRow.reviewDigest,'review'),newRow.reviewDigest,'changed review '+d.id);rawReviews++;reviewRaw(review,newRow.unsignedCandidateDigest,d.id,p.pin);
  const x=raw(resolveChangedRaw(newRow.unsignedCandidateDigest,'child'),newRow.unsignedCandidateDigest,'changed child '+d.id);rawChildren++;
  ck(x.district===d.id&&x.state===d.state&&x.city===d.city&&eq(x.format,{world:p.pin.world,major:p.pin.major,minor:p.pin.minor,frame:p.pin.frame,unitsPerMetre:p.pin.unitsPerMetre}),'wrong actual changed child');
  const rows=[...a0.rows.map(r=>baseRow(r,a.profiles[r.profileIndex])),...b0.rows.map(r=>extraRow(r,b.profiles[r[3]]))],expected=new Set(rows.map(r=>r.id));ck(expected.size===rowCount,'duplicate affected original lot');
  const native=new Map(),view=rowCount?openDistrict(x,{cacheLimit:256}):null,states={};
  for(const place of x.places)for(const block of place.blocks){
   if(![...block[5],...block[6]].some(v=>types.has(x.specs[v<0?x.legacy[-v-1]?.[1]:v]?.type)))continue;
   for(const lot of readBlock(x,place,block).lots)if(types.has(lot.spec.type)){
    ck(!native.has(lot.id),'duplicate eligible child lot');native.set(lot.id,{place:place.id,rawBlock:block.slice(0,5)});
    if(!expected.has(lot.id))extra.push({district:d.id,id:lot.id,type:lot.spec.type,actualEligibility:null});
   }
  }
  for(const r of rows){checkedLots++;const id=d.id+'/'+r.id;ck(!seen.has(id),'duplicate affected lot');seen.add(id);
   const lot=view.locate(r.id),prof=r.profile;let status,detail={};
   if(!lot)status='missing';
   else if(hash(lot.spec)!==prof.profileSHA||!eq(lot.spec,prof.originalSpec)){status='profileChanged';detail={childProfileSHA:hash(lot.spec),childType:lot.spec.type};}
   else{
    let f;try{f=frame(lot,prof,r.group);}catch(e){status='invalidFrame';detail={reason:String(e.message)};}
    if(f){const n=native.get(lot.id),anchor=!!n&&n.place===r.place&&lot.settlementId===r.place&&lot.district===d.id&&eq(n.rawBlock,r.rawBlock),sameFrame=eq(lot.rect,r.rect)&&lot.facing===r.facing&&eq(lot.point,r.door)&&eq(lot.threshold,r.threshold),sameProjection=f.projectionSHA===r.projectionSHA&&eq(f.unassigned,r.unassigned)&&(r.group!=='base'||eq(f.worldEntry,r.worldEntry));
     if(anchor&&sameFrame&&sameProjection&&f.contextSHA===r.contextSHA&&f.parkingSHA===r.parkingSHA)status='exact';
     else if(sameFrame&&sameProjection)status='contextChanged';
     else status='reprojectionRequired';
     if(status!=='exact')detail={childNativeAnchor:n??null,childRect:lot.rect,childFacing:lot.facing,childDoor:lot.point,childThreshold:lot.threshold,childFrameSame:sameFrame,projectionSame:sameProjection,anchorSame:anchor,parkingSame:f.parkingSHA===r.parkingSHA,childContextSHA:f.contextSHA,childParkingSHA:f.parkingSHA,childProjectionSHA:f.projectionSHA,childUnassignedWorld:f.unassigned};
    }
   }
   ck(Object.hasOwn(counts,status),'unknown apply preflight state');counts[status]++;states[status]=(states[status]??0)+1;
   if(status!=='exact')issues.push({district:d.id,id:r.id,group:r.group,profileSHA:prof.profileSHA,status,original:{place:r.place,rawBlock:r.rawBlock,facing:r.facing,rect:r.rect,door:r.door,threshold:r.threshold,contextSHA:r.contextSHA,parkingSHA:r.parkingSHA,projectionSHA:r.projectionSHA},child:detail,formalMigrationApproval:null});
  }
  changed.push({district:d.id,priorChildDigest:oldRow.unsignedCandidateDigest,newChildDigest:newRow.unsignedCandidateDigest,newReviewDigest:newRow.reviewDigest,oldIndoorLots:rowCount,childEligibleLots:native.size,states});
 }
 ck(changed.length===lineage.changedOverlay.changedDistricts&&unchanged.length===296-changed.length&&rawChildren===changed.length&&rawReviews===changed.length&&checkedLots+unchangedLots===12341,'incomplete affected scope');
 return {scope:'native-indoor-draft-actual-affected-municipal28-child-preflight-only',lineage,sourcePins:pins,originalPin:p.pin,sourceOnly:true,mayActivate:false,signedMapChanged:false,formalWriteAuthorized:false,actualRuntimeBinding:null,actualNewRoomDoorAssignment:null,actualMigrationApproval:null,finalChildInventory:false,changedDistricts:changed.length,unchangedDistricts:unchanged.length,changedChildBytesVerified:rawChildren,changedReviewBytesVerified:rawReviews,affectedOriginalLotsChecked:checkedLots,priorExactLotsReused:unchangedLots,affectedCounts:counts,issues,extra,changed,unchanged};
}
