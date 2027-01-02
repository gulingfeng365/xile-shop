// Static new 9,893-lot increment comparison against exact #2530 unsigned child
// inventory. No final map, no automatic store/room binding or formal writes.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {national,metre} from '../../../site/city2d-grid.js';
import {readBlock,openDistrict} from '../../../site/city2d-rebuild-district.js';
import {fromFloor,toFloor} from '../../../site/city2d-rebuild-block.js';
import {readArtifact,hash} from './artifact.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ck=(a,m)=>{if(!a)throw Error(m)};
const pinned={
 originalLedgerSHA:'a083409a37454e8ca68bd115948d86e15243cf6f28ae67a7dfab9298cc1c58ad',
 originalLedgerRef:'84f8e144cc23350c635d7a29042800bf83094379',
 priorDeltaPR:2544,priorDeltaRef:'6a18c54570a0c59f8f2cb65f9365071f43bf0bee',priorDeltaMerge:'2bbe563eae9c4a9bfa055f80297dc11d26cf06a7',priorDeltaSHA:'ce94c0ea2c6c715f47333d62fa1e4d1f9ceaa8c58f6b485c2c9570a685a083c2',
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
 ck(eq(threshold,lot.threshold)&&eq(outside,lot.point)&&eq(toFloor(lot,threshold),[s.frontage/2,s.depth])&&eq(rect.slice(2),size),'wrong native child frame');
 const projections=p.changedFloors.map(f=>({level:f.level,entry:fromFloor(lot,f.entry),core:f.core?fromFloor(lot,f.core):null,oldRooms:f.oldRooms.map(([id,door,point])=>[id,fromFloor(lot,door),fromFloor(lot,point)]),unassigned:f.unassignedRooms.map(r=>{const[x,y,w,h]=r.rect;return [r.key,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(q=>fromFloor(lot,q)),fromFloor(lot,r.door),fromFloor(lot,r.point),null];})}));
 const context={rect:lot.rect,parcel:lot.parcel,point:lot.point,threshold:lot.threshold,facing:lot.facing,sidewalk:lot.sidewalk,corner:lot.corner,approach:lot.approach,bays:lot.bays};
 return {contextSHA:hash(context),parkingSHA:hash(lot.bays),projectionSHA:hash(projections),unassigned:projections.flatMap(f=>f.unassigned.map(r=>[f.level,...r]))};
}
export function compareIndoorIncrementAgainst2530({parentRoot,ledgerBytes,priorDeltaBytes,inventoryBytes,resolveChildRaw}){
 ck(national&&metre===24&&typeof resolveChildRaw==='function','national static source and actual digest resolver required');
 for(const [path,h]of Object.entries(sources))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong native source '+path);
 const led=exactBytes(ledgerBytes,pinned.originalLedgerSHA,'new 9893 original ledger'),prior=exactBytes(priorDeltaBytes,pinned.priorDeltaSHA,'prior reviewed 2448 child delta'),inv=exactBytes(inventoryBytes,pinned.childInventorySHA,'#2530 inventory'),parent=readArtifact(parentRoot);
 ck(parent.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&eq(led.originalPin,parent.pin)&&eq(inv.parentPin,parent.pin)&&eq(prior.originalPin,parent.pin)&&led.sourceOnly===true&&led.mayActivate===false&&led.signedMapChanged===false&&inv.sourceOnly===true&&inv.signedMap===false&&inv.mayActivate===false&&inv.formalWriteAuthorized===false,'wrong parent or source authority');
 ck(led.additionalLots===9893&&led.combinedOriginalLots===12341&&led.profiles.length===34&&led.districts.length===296&&inv.rows.length===296&&prior.originalLots===2448&&prior.counts.exactOriginalFrameAndContext===2448&&prior.reviewsVerified===296&&prior.childBytesVerified===293&&prior.pinned.childInventorySHA===pinned.childInventorySHA&&prior.sourceOnly===true&&prior.mayActivate===false,'wrong original increment or prior reviewed child delta');
 const fields=['id','place','rawBlock','profileIndex','facing','rect','door','threshold','contextSHA','parkingSHA','allChangedFloorProjectionSHA','unassignedRoomWorldProposal'];ck(eq(led.lotRowFields,fields),'wrong compact row fields');
 const lmap=new Map(led.districts.map(d=>[d.district,d])),imap=new Map(inv.rows.map(d=>[d.district,d])),pmap=new Map(prior.districts.map(d=>[d.district,d]));ck(lmap.size===296&&imap.size===296&&pmap.size===296,'duplicate district');
 const eligible=new Set(led.profiles.map(p=>p.type)),districts=[],changes=[],extraChild=[];
 const counts={exactOriginalFrameAndContext:0,sameFrameChangedContext:0,reprojectionRequired:0,changedProfile:0,missingOriginalLot:0,invalidChildFrame:0};
 let childBytes=0,originalUnchanged=0,priorReviewLinks=0,oldCount=0,childEligibleCount=0;
 for(const d of parent.manifest.districts){
  const a=lmap.get(d.id),b=imap.get(d.id),v=pmap.get(d.id);ck(a&&b&&v&&a.sourceDigest===d.digest&&b.originalDigest===d.digest&&v.oldSourceDigest===d.digest&&v.childDigest===b.unsignedCandidateDigest&&v.reviewDigest===b.reviewDigest,'wrong prior reviewed inventory link');
  priorReviewLinks++;
  let x;if(b.unsignedCandidateDigest===d.digest){x=parent.district(d.id);originalUnchanged++;}else{x=exactBytes(resolveChildRaw(b.unsignedCandidateDigest),b.unsignedCandidateDigest,'#2530 child '+d.id);childBytes++;}
  ck(x.district===d.id&&x.city===d.city&&x.state===d.state&&eq(x.format,{world:parent.pin.world,major:parent.pin.major,minor:parent.pin.minor,frame:parent.pin.frame,unitsPerMetre:parent.pin.unitsPerMetre}),'wrong child native district frame');
  const oldIDs=new Set(a.rows.map(r=>r[0]));ck(oldIDs.size===a.rows.length,'duplicate original district increment');
  const view=a.rows.length?openDistrict(x,{cacheLimit:512}):null,states={},childEligibleIDs=new Set(),childNativeBlocks=new Map();
  for(const place of x.places)for(const block of place.blocks){
   if(![...block[5],...block[6]].some(v=>eligible.has(x.specs[v<0?x.legacy[-v-1]?.[1]:v]?.type)))continue;
   for(const lot of readBlock(x,place,block).lots)if(eligible.has(lot.spec.type)){
    ck(!childEligibleIDs.has(lot.id),'duplicate eligible child ID');childEligibleIDs.add(lot.id);childNativeBlocks.set(lot.id,{place:place.id,rawBlock:block.slice(0,5)});
    if(!oldIDs.has(lot.id))extraChild.push({district:d.id,id:lot.id,type:lot.spec.type,specSHA:hash(lot.spec),formalEligibility:null});
   }
  }childEligibleCount+=childEligibleIDs.size;
  for(const r of a.rows){
   oldCount++;ck(r.length===fields.length,'bad original packed row');const [id,place,rawBlock,index,facing,rect,door,threshold,contextSHA,parkingSHA,projectionSHA,unassigned]=r,p=led.profiles[index];ck(p&&p.type&&p.profileSHA,'wrong ledger profile');
   const lot=view.locate(id);let status,detail={};
   if(!lot)status='missingOriginalLot';
   else if(hash(lot.spec)!==p.profileSHA||!eq(lot.spec,p.originalSpec)){status='changedProfile';detail={childProfileSHA:hash(lot.spec),childType:lot.spec.type};}
   else{
    let f;try{f=childFrame(lot,p);}catch(e){status='invalidChildFrame';detail={reason:String(e.message)};}
    if(f){const cb=childNativeBlocks.get(lot.id),nativeAnchorSame=!!cb&&lot.district===d.id&&lot.settlementId===place&&cb.place===place&&eq(cb.rawBlock,rawBlock),frameSame=eq(lot.rect,rect)&&lot.facing===facing&&eq(lot.point,door)&&eq(lot.threshold,threshold),projectedSame=f.projectionSHA===projectionSHA&&eq(f.unassigned,unassigned);
     if(nativeAnchorSame&&frameSame&&projectedSame&&f.contextSHA===contextSHA&&f.parkingSHA===parkingSHA)status='exactOriginalFrameAndContext';
     else if(frameSame&&projectedSame)status='sameFrameChangedContext';
     else status='reprojectionRequired';
     if(status!=='exactOriginalFrameAndContext')detail={childFacing:lot.facing,childRect:lot.rect,childDoor:lot.point,childThreshold:lot.threshold,childContextSHA:f.contextSHA,childParkingSHA:f.parkingSHA,childChangedFloorProjectionSHA:f.projectionSHA,childUnassignedRoomWorldProposal:f.unassigned,originalParkingSame:f.parkingSHA===parkingSHA,childFrameSame:frameSame,projectedSame,nativeAnchorSame,childNativeBlock:cb??null};
    }
   }
   ck(Object.hasOwn(counts,status),'unknown comparison state');counts[status]++;states[status]=(states[status]??0)+1;
   if(status!=='exactOriginalFrameAndContext')changes.push({district:d.id,id,type:p.type,profileSHA:p.profileSHA,status,original:{place,rawBlock,facing,rect,door,threshold,contextSHA,parkingSHA,projectionSHA},child:detail,actualMigrationApproval:null,actualFormalWriteAuthorized:false});
  }
  districts.push({district:d.id,oldSourceDigest:d.digest,childDigest:b.unsignedCandidateDigest,reviewDigest:b.reviewDigest,oldLots:a.rows.length,childEligibleCount:childEligibleIDs.size,states,exactOriginalBytes:b.unsignedCandidateDigest===d.digest});
 }
 ck(oldCount===9893&&Object.values(counts).reduce((n,k)=>n+k,0)===oldCount&&childBytes===293&&originalUnchanged===3&&priorReviewLinks===296,'incomplete actual child comparison');
 return {scope:'exact-2530-unsigned-overlay-new-9893-reviewed-indoor-lot-delta',pinned,sourcePins:sources,originalPin:parent.pin,sourceOnly:true,signedMapChanged:false,mayActivate:false,formalWriteAuthorized:false,actualMigrationApproval:null,actualRuntimeBinding:null,finalChildInventory:false,originalLots:oldCount,unchangedPrior2448NotRechecked:2448,childEligibleCount,childBytesVerified:childBytes,exactOriginalBytes:originalUnchanged,priorReviewedLinksReused:priorReviewLinks,counts,changes,extraChild,districts};
}
