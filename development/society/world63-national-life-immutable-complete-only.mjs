// Narrow request-local cache only for the original immutable completed-day
// closure object. Original district inputs, clock, progress, leases, puts,
// per-object SHA validation and original calculation all remain unchanged.
const SHA=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
export function completeOnlyArchive(archive,root,epochId,epochAt){
 if(!archive?.get||!archive?.put||!SHA(root)||!/^national-initial-world\.formal\.v[12]$/.test(epochId)||!Number.isSafeInteger(epochAt))throw Error('archive scope');
 const prefix='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/national-life/'+root+'/';
 let one=null;
 const complete=k=>typeof k==='string'&&k.startsWith(prefix)&&/^[1-9][0-9]*\/complete$/.test(k.slice(prefix.length));
 const clone=f=>({size:f.size,etag:f.etag,customMetadata:f.customMetadata,arrayBuffer:async()=>f.bytes.slice().buffer});
 return Object.freeze({async get(k){
  if(!complete(k))return archive.get(k);
  if(one?.key===k)return clone(one.file);
  const raw=await archive.get(k);if(!raw)return null;
  if(!Number.isSafeInteger(raw.size)||raw.size<1||raw.size>4*1024*1024||typeof raw.arrayBuffer!=='function'||!SHA(raw.customMetadata?.digest))throw Error('unverified-complete-object');
  const bytes=new Uint8Array(await raw.arrayBuffer());if(bytes.length!==raw.size||await digest(bytes)!==raw.customMetadata.digest)throw Error('unverified-complete-digest');
  one={key:k,file:{bytes,size:bytes.length,etag:raw.etag,customMetadata:Object.freeze({...raw.customMetadata})}};
  return clone(one.file)
 },put(k,v,o){if(one?.key===k)one=null;return archive.put(k,v,o)}})
}
export async function stepWithImmutableNationalLifeReads(env,originalStep){
 if(typeof originalStep!=='function')throw Error('original step required');
 if(env?.WORLD63_NATIONAL_LIFE_QUEUE!=='disabled'||env.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_DUAL_PHASE!=='cutover-v1'||env.WORLD63_NATIONAL_LIFE_PROGRESS!=='owner-approved-model-day-v1'||env.WORLD63_NATIONAL_LIFE_SCHEDULED!=='owner-approved-model-batches-v1'||!env.WORLD63_NATIONAL_LIFE_INPUTS?.get||!env.WORLD63_NATIONAL_LIFE_ARCHIVE?.get||!env.WORLD63_NATIONAL_LIFE_ARCHIVE?.put||!SHA(env.WORLD63_NATIONAL_LIFE_SOURCE))return originalStep(env);
 const root=env.WORLD63_NATIONAL_LIFE_SOURCE,epochId=env.WORLD63_NATIONAL_LIFE_EPOCH_ID,epochAt=Number(env.WORLD63_NATIONAL_LIFE_EPOCH_AT);
 if(!/^national-initial-world\.formal\.v[12]$/.test(epochId)||!Number.isSafeInteger(epochAt))return originalStep(env);
 const archive=completeOnlyArchive(env.WORLD63_NATIONAL_LIFE_ARCHIVE,root,epochId,epochAt);
 return originalStep(new Proxy(env,{get(t,k){return k==='WORLD63_NATIONAL_LIFE_ARCHIVE'?archive:Reflect.get(t,k)}}))
}
