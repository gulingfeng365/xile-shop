import {isDeepStrictEqual as same} from 'node:util';
import {measuredExistingBlockDigest,reviewExistingAllocationSplitDistrict,reviewExistingReblockDistrict} from './existing-reblock-impact.mjs';
const ck=(x,m)=>{if(!x)throw Error(m)};
// Re-issue the original strict measured native impact review on exactly the
// retargeted row; every other prior approved native plan must remain exact.
export function reviewComposedRailNative({row,pin,parentManifestBytes,previousBytes,candidateBytes,priorNativeReview}){
 const old=JSON.parse(previousBytes),child=JSON.parse(candidateBytes),oldPlace=old.places.find(q=>q.id===row.settlement),place=child.places.find(q=>q.id===row.settlement);ck(oldPlace&&place,'original settlement missing');
 const targetBlock=oldPlace.blocks.findIndex(b=>same(b,row.oldRaw));const targetChild=place.blocks.filter(b=>same(b,row.nextRaw));ck(targetBlock>=0&&targetChild.length===1,'original or corrected compact block does not match one');
 const idx=priorNativeReview.changed.findIndex(q=>q.placeId===row.settlement&&q.blockIndex===targetBlock);ck(idx>=0,'prior measured native plan missing');
 const newDigest=measuredExistingBlockDigest(child,place,targetChild[0]),isSplit=priorNativeReview.scope==='existing-allocation-two-native-block-reflow-not-map';
 ck(isSplit||priorNativeReview.scope==='existing-block-reflow-no-additions','unknown prior review kind');
 let plans=priorNativeReview.changed.map(q=>isSplit?{placeId:q.placeId,blockIndex:q.blockIndex,beforeBlockDigest:q.beforeBlockDigest,afterBlockDigests:q.afterBlockDigests}:{placeId:q.placeId,blockIndex:q.blockIndex,beforeBlockDigest:q.beforeBlockDigest,afterBlockDigest:q.afterBlockDigest});
 if(isSplit){ck(plans[idx].afterBlockDigests.length===1,'retargeted block was unexpectedly split');plans[idx].afterBlockDigests=[newDigest];}else plans[idx].afterBlockDigest=newDigest;
 const fn=isSplit?reviewExistingAllocationSplitDistrict:reviewExistingReblockDistrict,result=fn({expectedParentPin:pin,parentManifestBytes,previousBytes,candidateBytes,plans});
 for(const k of ['blocks','oldBlocks','newBlocks','splitBlocks','lots','retainedBayOrdinals','changedBlocks'])ck(priorNativeReview.counts[k]===result.counts[k],'original allocation counts changed: '+k);
 ck(same(result.changed.map((v,i)=>i===idx?null:v),priorNativeReview.changed.map((v,i)=>i===idx?null:v)),'unrelated measured plan altered');
 return result;
}
