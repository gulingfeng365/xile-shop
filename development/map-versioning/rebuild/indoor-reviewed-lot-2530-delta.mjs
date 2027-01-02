// Static original-lot ledger comparison against exact #2530 unsigned child
// inventory. No final map, no automatic store/room binding or formal writes.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {national,metre} from '../../../site/city2d-grid.js';
import {readBlock,openDistrict} from '../../../site/city2d-rebuild-district.js';
import {fromFloor,toFloor} from '../../../site/city2d-rebuild-block.js';
import {readArtifact,hash} from './artifact.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ck=(a,m)=>{if(!a)throw Error(m)};
const pinned={
 originalLedgerSHA:'47939643414beca3e76fda43a7a2ca5c11167f4dbf8f5432f11808f8b266abd0',
 originalLedgerRef:'5ff8bcf8353ced5cebd1a260d4e6ad08288d0b2b',
 childInventorySHA:'1a7ec1562be6d7b275ecb7215ec27e4d95a5d401f656593ea65777c373a827d6',
 childPR:2530,childRef:'751d692adf0cdf179639087a456e60217dc7cf81',childMerge:'72f465da16e0133ad01b4a8d9768455f5fd00890',
 inventoryPath:'development/map-versioning/rebuild/evidence/original-ql-home-access-restoration-v1/national-overlay-inventory.json'
};
const sources={
 'site/city2d-grid.js':'0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb',
 'site/city2d-rebuild-district.js':'006267b3f879071579fecc55171f2b9b16a64b5b0a07ef5149b7cc95f4c8a942',
 'site/city2d-rebuild-block.js':'8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98',
 'development/map-versioning/rebuild/artifact.mjs':'0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf'
};
function exactBytes(raw,digest,name){
 ck((Buffer.isBuffer(raw)||typeof raw==='string')&&sha(raw)===digest,'wrong exact bytes '+name);
 return JSON.parse(raw);
}
function childFrame(lot,p){
 const s=p.originalSpec,rect=lot.rect,threshold=fromFloor(lot,[s.frontage/2,s.depth]),outside=fromFloor(lot,[s.frontage/2,s.depth+metre]),size=['N','S'].includes(lot.facing)?[s.frontage,s.depth]:[s.depth,s.frontage];
 ck(eq(threshold,lot.threshold)&&eq(outside,lot.point)&&eq(toFloor(lot,threshold),[s.frontage/2,s.depth])&&eq(rect.slice(2),size),'wrong child native local frame '+lot.id);
 const worldDoors=p.oldRoomLocalDoors.map(([id,door,point])=>[id,fromFloor(lot,door),fromFloor(lot,point)]);
 const proposal=p.newRoomLocalProposalKeys.map(r=>{let [x,y,w,h]=r.rect;return [r.key,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(q=>fromFloor(lot,q)),fromFloor(lot,r.door),fromFloor(lot,r.point),null];});
 const context={rect:lot.rect,parcel:lot.parcel,point:lot.point,threshold:lot.threshold,facing:lot.facing,sidewalk:lot.sidewalk,corner:lot.corner,approach:lot.approach,bays:lot.bays};
 return {contextSHA:hash(context),roomWorldSHA:hash(worldDoors),candidateWorldRoomProposals:proposal,worldEntry:fromFloor(lot,p.entry),parkingSHA:hash(lot.bays)};
}
export function compareReviewedIndoorLedgerAgainst2530({parentRoot,ledgerBytes,inventoryBytes,resolveRaw}){
 ck(national&&metre===24&&typeof resolveRaw==='function','national static source and actual digest resolver required');
 for(const [path,h]of Object.entries(sources))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong native source '+path);
 const led=exactBytes(ledgerBytes,pinned.originalLedgerSHA,'original ledger'),inv=exactBytes(inventoryBytes,pinned.childInventorySHA,'#2530 child inventory'),parent=readArtifact(parentRoot);
 ck(parent.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&eq(led.originalPin,parent.pin)&&eq(inv.parentPin,parent.pin)&&led.sourceOnly===true&&led.mayActivate===false&&led.signedMapChanged===false&&inv.sourceOnly===true&&inv.signedMap===false&&inv.mayActivate===false&&inv.formalWriteAuthorized===false,'wrong parent or source authority');
 ck(led.originalLotCount===2448&&led.profiles.length===3&&led.districts.length===296&&inv.rows.length===296,'wrong original cohort/inventory');
 const lmap=new Map(led.districts.map(d=>[d.district,d])),imap=new Map(inv.rows.map(d=>[d.district,d]));ck(lmap.size===296&&imap.size===296,'duplicate district');
 const eligible=new Set(led.profiles.map(p=>p.sourceType)),districts=[],changes=[],extraChild=[];
 const counts={exactOriginalFrameAndContext:0,sameFrameChangedContext:0,reprojectionRequired:0,changedProfile:0,missingOriginalLot:0,invalidChildFrame:0};
 let childBytes=0,originalUnchanged=0,reviewBytes=0,oldCount=0,childEligibleCount=0;
 for(const d of parent.manifest.districts){
  const a=lmap.get(d.id),b=imap.get(d.id);ck(a&&b&&a.sourceDigest===d.digest&&b.originalDigest===d.digest,'wrong original district linkage');
  const review=exactBytes(resolveRaw(b.reviewDigest,'review'),b.reviewDigest,'#2530 review '+d.id),core=review.review??review;reviewBytes++;
  ck(review.district===d.id&&core.district===d.id&&eq(core.parentPin,parent.pin)&&core.candidateDigest===b.unsignedCandidateDigest&&core.sourceOnly===true&&core.mayActivate===false&&core.authorizesWrite===false,'wrong child review linkage '+d.id);
  if(review.originalDigest!=null)ck(review.originalDigest===d.digest,'wrong wrapped original digest');
  if(review.unsignedCandidateDigest!=null)ck(review.unsignedCandidateDigest===b.unsignedCandidateDigest,'wrong wrapped child digest');
  let x;
  if(b.unsignedCandidateDigest===d.digest){x=parent.district(d.id);originalUnchanged++;}
  else{x=exactBytes(resolveRaw(b.unsignedCandidateDigest,'child'),b.unsignedCandidateDigest,'#2530 child '+d.id);childBytes++;}
  ck(x.district===d.id&&x.city===d.city&&x.state===d.state&&eq(x.format,{world:parent.pin.world,major:parent.pin.major,minor:parent.pin.minor,frame:parent.pin.frame,unitsPerMetre:parent.pin.unitsPerMetre}),'wrong child native district frame');
  const oldIDs=new Set(a.rows.map(r=>r.id));ck(oldIDs.size===a.rows.length,'duplicate original district lot');
  const view=a.rows.length?openDistrict(x,{cacheLimit:512}):null,states={};
  const childEligibleIDs=new Set(),childNativeBlocks=new Map();
  for(const place of x.places)for(const block of place.blocks){
   if(![...block[5],...block[6]].some(v=>eligible.has(x.specs[v<0?x.legacy[-v-1]?.[1]:v]?.type)))continue;
   for(const lot of readBlock(x,place,block).lots)if(eligible.has(lot.spec.type)){
    ck(!childEligibleIDs.has(lot.id),'duplicate eligible child ID');
    childEligibleIDs.add(lot.id);childNativeBlocks.set(lot.id,{place:place.id,rawBlock:block.slice(0,5)});
    if(!oldIDs.has(lot.id))extraChild.push({district:d.id,id:lot.id,type:lot.spec.type,specSHA:hash(lot.spec),formalEligibility:null});
   }
  }
  childEligibleCount+=childEligibleIDs.size;
  for(const r of a.rows){
   oldCount++;const p=led.profiles[r.profileIndex];ck(p&&p.sourceType&&p.profileSHA,'unknown ledger profile index');
   const lot=view.locate(r.id);let status,detail={};
   if(!lot)status='missingOriginalLot';
   else if(hash(lot.spec)!==p.profileSHA||!eq(lot.spec,p.originalSpec)){status='changedProfile';detail={childProfileSHA:hash(lot.spec),childType:lot.spec.type};}
   else{
    let f;try{f=childFrame(lot,p);}catch(e){status='invalidChildFrame';detail={reason:String(e.message)};}
    if(f){const childBlock=childNativeBlocks.get(lot.id),nativeAnchorSame=!!childBlock&&lot.district===d.id&&lot.settlementId===r.place&&childBlock.place===r.place&&eq(childBlock.rawBlock,r.rawBlock);const frameSame=eq(lot.rect,r.originalRect)&&eq(lot.facing,r.originalFacing)&&eq(lot.point,r.originalDoor)&&eq(lot.threshold,r.originalThreshold);
     const projectedSame=f.roomWorldSHA===r.existingWorldRoomDoorPointSHA&&eq(f.worldEntry,r.originalWorldEntry)&&eq(f.candidateWorldRoomProposals,r.candidateWorldRoomProposals);
     if(nativeAnchorSame&&frameSame&&projectedSame&&f.contextSHA===r.originalContextSHA&&f.parkingSHA===r.originalParkingSHA)status='exactOriginalFrameAndContext';
     else if(frameSame&&projectedSame)status='sameFrameChangedContext';
     else status='reprojectionRequired';
     if(status!=='exactOriginalFrameAndContext')detail={childFacing:lot.facing,childRect:lot.rect,childDoor:lot.point,childThreshold:lot.threshold,childContextSHA:f.contextSHA,childParkingSHA:f.parkingSHA,childWorldRoomDoorPointSHA:f.roomWorldSHA,childWorldEntry:f.worldEntry,childUnassignedRoomWorldProposal:f.candidateWorldRoomProposals,originalParkingSame:f.parkingSHA===r.originalParkingSHA,childFrameSame:frameSame,projectedSame,nativeAnchorSame,childNativeBlock:childBlock??null};
    }
   }
   ck(Object.hasOwn(counts,status),'unknown comparison state');
   counts[status]++;states[status]=(states[status]??0)+1;
   if(status!=='exactOriginalFrameAndContext')changes.push({district:d.id,id:r.id,type:p.sourceType,profileSHA:p.profileSHA,status,original:{place:r.place,rawBlock:r.rawBlock,facing:r.originalFacing,rect:r.originalRect,door:r.originalDoor,threshold:r.originalThreshold,contextSHA:r.originalContextSHA,parkingSHA:r.originalParkingSHA,roomWorldSHA:r.existingWorldRoomDoorPointSHA},child:detail,actualMigrationApproval:null,actualFormalWriteAuthorized:false});
  }
  districts.push({district:d.id,oldSourceDigest:d.digest,childDigest:b.unsignedCandidateDigest,reviewDigest:b.reviewDigest,oldLots:a.rows.length,childEligibleCount:childEligibleIDs.size,states,exactOriginalBytes:b.unsignedCandidateDigest===d.digest});
 }
 ck(oldCount===2448&&Object.values(counts).reduce((n,k)=>n+k,0)===oldCount&&childBytes===293&&originalUnchanged===3&&reviewBytes===296,'incomplete actual source comparison');
 return {scope:'exact-2530-unsigned-overlay-indoor-approved-source-lot-delta',pinned,sourcePins:sources,originalPin:parent.pin,sourceOnly:true,signedMapChanged:false,mayActivate:false,formalWriteAuthorized:false,actualMigrationApproval:null,actualRuntimeBinding:null,finalChildInventory:false,originalLots:oldCount,childEligibleCount,childBytesVerified:childBytes,exactOriginalBytes:originalUnchanged,reviewsVerified:reviewBytes,counts,changes,extraChild,districts};
}
