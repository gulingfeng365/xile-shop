// Fictional community behavior policy; never an action/consent authority.
// This read-only result is deliberately not #1081's verified decision receipt.
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const key=x=>typeof x==='string'&&/^[A-Za-z0-9_.:@/-]{1,128}$/.test(x);
const ticket=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{8,64}$/.test(x);
const plain=x=>x&&Object.getPrototypeOf(x)===Object.prototype;
const scopeFields=['epochId','epochAt','worldMs','worldVersion','topologyHash','actorCid','actorGeneration',
 'peerCid','peerGeneration','operation','kind','offerId'];
const maxProofAge=5000,maxNeedTime=15*60000;
export function npcIntentPreviewResult(candidateDecision,code){
 return Object.freeze({ok:false,candidateDecision,code,candidateOnly:true,decisionVerified:false,
  canCommit:false,formalOfferCreated:false,formalResponseRecorded:false,writes:0});
}
const unknown=code=>npcIntentPreviewResult('unknown',code);
export function intentRequestOK(operation,kind,offerId){
 return ['accompany','deescalate'].includes(kind)&&(
  operation==='offer'&&offerId===null||operation==='answer'&&ticket(offerId));
}
const sources={relationship:'verified-current-relationship',need:'verified-specific-community-need',
 availability:'verified-npc-calendar',offer:'verified-community-request-state'};
export const intentReaderNames=['readRelationship','readNeed','readAvailability','readOfferState'];
const evidenceOK=(proof,type,context)=>plain(proof)&&proof.verified===true&&proof.source===sources[type]&&
 scopeFields.every(k=>proof[k]===context[k])&&key(proof.receiptId)&&nat(proof.revision)&&proof.revision>0&&
 nat(proof.observedRealMs)&&proof.observedRealMs<=context.realMs&&context.realMs-proof.observedRealMs<=maxProofAge&&
 nat(proof.validUntilRealMs)&&proof.validUntilRealMs>context.realMs;

/** Data inputs come only from the protected owners. Returning a suggestion does
 * not verify a decision, issue an offer ID, consume an action or update state.
 * The caller must independently reread actual world/identity/motion/routines.
 */
export function planNpcIntentPreview(context,{relationship,need,availability,offer}={}){
 if(!plain(context)||!intentRequestOK(context.operation,context.kind,context.offerId)||!nat(context.realMs)||
    !nat(context.worldMs)||!nat(context.actorSocialUntil)||context.actorSocialUntil<=context.worldMs)return unknown('current-social-window-required');
 if(!evidenceOK(relationship,'relationship',context)||!evidenceOK(need,'need',context)||
    !evidenceOK(availability,'availability',context)||!evidenceOK(offer,'offer',context))return unknown('specific-owner-evidence-unavailable');
 // Active concrete need (not a generic need cohort), directed at this peer.
 // Deliberately limited to two nonviolent, voluntary community categories.
 const offerOp=context.operation==='offer', requester=offerOp?context.actorCid:context.peerCid,
   requesterGen=offerOp?context.actorGeneration:context.peerGeneration;
 if(need.needOwnerCid!==requester||need.needOwnerGeneration!==requesterGen||need.status!=='active'||
    need.nonCoercive!==true||!nat(need.requiredWorldMs)||need.requiredWorldMs===0||need.requiredWorldMs>maxNeedTime||
    !nat(need.untilWorldMs)||need.untilWorldMs-context.worldMs<need.requiredWorldMs)
  return unknown('specific-current-benign-need-required');
 if(offerOp){
  if(offer.stage!=='clear')return unknown('existing-request-not-cleared');
 }else if(offer.stage!=='pending'||offer.fromCid!==context.peerCid||offer.fromGeneration!==context.peerGeneration||
    offer.toCid!==context.actorCid||offer.toGeneration!==context.actorGeneration||
    !nat(offer.expiresRealMs)||offer.expiresRealMs<=context.realMs)return unknown('same-live-pending-offer-required');
 if(!['known','strained','blocked'].includes(relationship.status)||
    !['clear','busy'].includes(availability.status)||!nat(availability.freeUntilWorldMs))
  return unknown('specific-relationship-or-calendar-unclassified');
 // These are transparent conservative game-policy choices, not fabricated
 // demographic rates and not any human's decision. No forced dialogue.
 const enoughTime=availability.status==='clear'&&
   Math.min(availability.freeUntilWorldMs,context.actorSocialUntil)-context.worldMs>=need.requiredWorldMs;
 const accepts=relationship.status==='known'&&enoughTime;
 if(offerOp)return accepts?npcIntentPreviewResult('offer','specific-need-and-free-known-contact'):
   unknown('actor-not-willing-to-initiate');
 return accepts?npcIntentPreviewResult('accept','specific-need-and-free-known-contact'):
   npcIntentPreviewResult('decline',enoughTime?'relationship-not-willing':'calendar-not-available');
}
