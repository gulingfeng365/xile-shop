// Private isolated game action admission. Not a route and not a production
// authentication provider. The host must issue an authenticated action
// capability; session and actor fields are never taken from an action body.
import {isolatedLakeMotionProducer,isolatedLakeProducerPolicy} from './world63-lake-committed-path-producer.mjs';
export const isolatedLakeIntentPolicy=Object.freeze({mode:'isolated-lake-intent-admission-v1'});
const keys=['uid','cid','sessionBinding','generation','worldEpoch','epochWorldMs','topologyVersion'];
const same=(a,b)=>a&&b&&keys.every(k=>a[k]===b[k]);
const stop=reason=>Object.freeze({ok:false,reason,maySettle:false});
const valid=h=>h?.authenticated===true&&typeof h.uid==='string'&&!!h.uid&&
 typeof h.cid==='string'&&!!h.cid&&typeof h.sessionBinding==='string'&&!!h.sessionBinding&&
 Number.isSafeInteger(h.generation)&&h.generation>0&&Number.isSafeInteger(h.epochWorldMs)&&
 typeof h.worldEpoch==='string'&&!!h.worldEpoch&&typeof h.topologyVersion==='string'&&!!h.topologyVersion;
export function isolatedLakeFootIntentAdmission({policy,owner,officialWorld,streamId,authenticate,readHead,captureBlockers}={}){
 if(policy!==isolatedLakeIntentPolicy||!owner||typeof owner!=='object'||
    typeof authenticate!=='function'||typeof readHead!=='function')throw Error('private isolated admission required');
 let active=null,busy=false,lastSeq=0,streamLife=null;
 const producer=isolatedLakeMotionProducer({policy:isolatedLakeProducerPolicy,owner,officialWorld,streamId,captureBlockers,
  readHead:async()=>{
   const pinned=active;
   const frame=await readHead();
   const still=await authenticate(pinned?.ticket);
   return pinned&&active===pinned&&valid(still)&&still.actionSequence===pinned.sequence&&same(still,pinned.life)&&same(frame,pinned.life)?frame:null;
  }});
 async function apply(caller,ticket,intent){
  if(caller!==owner||busy||!ticket||typeof ticket!=='object')return stop('private-action-unavailable');
  const seed=intent===undefined;
  if(!seed&&(!intent||Object.keys(intent).length!==1||
      !Object.hasOwn(intent,'direction')||!['north','south','east','west','hold'].includes(intent.direction)))
   return stop('unsupported-movement-intent');
  if(seed&&streamLife||!seed&&!streamLife)return stop('stream-unavailable');
  const normalized=seed?null:{direction:intent.direction};
  busy=true;
  try {
   const admission=await authenticate(ticket);
   if(!valid(admission)||!Number.isSafeInteger(admission.actionSequence)||admission.actionSequence<=lastSeq||
      (!seed&&!same(admission,streamLife)))return stop('unconfirmed-action-admission');
   const life=Object.freeze(Object.fromEntries(keys.map(k=>[k,admission[k]])));
   active={ticket,life,sequence:admission.actionSequence};
   // A submitted private action is single use even if geometry/clock rejects it.
   lastSeq=admission.actionSequence;
   const result=seed?await producer.seed(owner):await producer.step(owner,normalized);
   if(seed&&result.ok)streamLife=life;
   return result;
  }catch{return stop('motion-authority-unavailable')}finally{active=null;busy=false}
 }
 return Object.freeze({apply,readCommittedFoot:producer.readCommittedFoot});
}
