import {prepareNpcPoliticalMemory} from '../voting-model/npc-political-memory.mjs';
// Internal bridge: verify signed ledger; one historical projection per frozen contest.
export function newPinnedNpcMemoryReader({readAuthorityBundle,requireWorldClockRevision=false}={}){
 if(typeof readAuthorityBundle!=='function')throw Error('trusted-world-memory-source-required');
 const cache=new Map();
 return async function read({pin,root}){
  if(pin?.scope!=='fictional-npc-only'||typeof root!=='string'||!/^[a-f0-9]{64}$/.test(root))throw Error('invalid-npc-memory-bindings');
  if(requireWorldClockRevision&&!Number.isSafeInteger(pin.clockRevision))throw Error('missing-approved-memory-clock-revision');
  const key=JSON.stringify([root,pin.frozenWorldMs,pin.clockRevision??null,pin.snapshotRoot??null,pin.identityRoot??null,pin.privateTraitsRoot??null,pin.profileLogicDigest??null]);
  if(cache.has(key))return cache.get(key);
  const fetch=(async()=>{
   const inputs=await readAuthorityBundle({root,pin});
   const model=await prepareNpcPoliticalMemory(inputs);
   if(model.fence.root!==root)throw Error('wrong-frozen-memory-root');
   if(pin.clockRevision!==undefined&&model.fence.clockRevision!==pin.clockRevision)throw Error('wrong-frozen-memory-clock-revision');
   const at=model.at({worldMs:pin.frozenWorldMs,clockRevision:pin.clockRevision??model.fence.clockRevision});
   return Object.freeze({verified:true,root,lookup:(cid,district)=>at({cid,district})});
  })();
  if(cache.size>=4)cache.delete(cache.keys().next().value);
  cache.set(key,fetch);
  try{return await fetch;}catch(e){if(cache.get(key)===fetch)cache.delete(key);throw e;}
 };
}
