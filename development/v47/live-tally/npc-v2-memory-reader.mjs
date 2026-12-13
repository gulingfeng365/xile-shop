import {prepareNpcPoliticalMemory} from '../voting-model/npc-political-memory.mjs';
// Internal bridge: verify signed ledger; one historical projection per frozen contest.
export function newPinnedNpcMemoryReader({readAuthorityBundle}={}){
 if(typeof readAuthorityBundle!=='function')throw Error('trusted-world-memory-source-required');
 const cache=new Map();
 return async function read({pin,root}){
  if(pin?.scope!=='fictional-npc-only'||typeof root!=='string'||!/^[a-f0-9]{64}$/.test(root))throw Error('invalid-npc-memory-bindings');
  const key=root+':'+pin.frozenWorldMs;
  if(cache.has(key))return cache.get(key);
  const fetch=(async()=>{
   const inputs=await readAuthorityBundle({root,pin});
   const model=await prepareNpcPoliticalMemory(inputs);
   if(model.fence.root!==root)throw Error('wrong-frozen-memory-root');
   const at=model.at({worldMs:pin.frozenWorldMs,clockRevision:model.fence.clockRevision});
   return Object.freeze({verified:true,root,lookup:(cid,district)=>at({cid,district})});
  })();
  if(cache.size>=4)cache.delete(cache.keys().next().value);
  cache.set(key,fetch);
  try{return await fetch;}catch(e){if(cache.get(key)===fetch)cache.delete(key);throw e;}
 };
}
