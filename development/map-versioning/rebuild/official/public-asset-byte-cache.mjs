// Only the immutable packed public browser resource of one compiled release.
// No request, response, cookies, account, authorization or database state.
// Cache residency: at most 16 objects / 2 MiB decoded, plus two pending
// bounded 1 MiB collectors. Each collector temporarily holds its chunks and
// completed copy (up to 2 MiB). Response copies belong to normal requests.
// Observed tokens reference the original per-release packed strings; no new
// compressed assets are copied. No persistent or cross-release storage.
export function createPublicAssetByteCache({maxEntries=16,maxBytes=2*1024*1024,maxItem=1024*1024,maxFills=2,maxObserved=256}={}){
 const entries=new Map(),fills=new Map(),observed=new Map();let bytes=0;
 function remember(key,packed,data){
  if(observed.get(key)!==packed||!data||data.byteLength>maxItem||data.byteLength>maxBytes)return;
  if(entries.has(key)){bytes-=entries.get(key).data.byteLength;entries.delete(key)}
  while(entries.size>=maxEntries||bytes+data.byteLength>maxBytes){const first=entries.keys().next().value;if(first===undefined)return;bytes-=entries.get(first).data.byteLength;entries.delete(first)}
  entries.set(key,{packed,data});bytes+=data.byteLength;
 }
 async function collect(stream){
  const reader=stream.getReader(),chunks=[];let size=0;
  try{
   for(;;){const {done,value}=await reader.read();if(done)break;if(!(value instanceof Uint8Array)||size+value.byteLength>maxItem){void reader.cancel().catch(()=>{});return null}size+=value.byteLength;chunks.push(value)}
   const data=new Uint8Array(size);let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.byteLength}return data;
  }finally{reader.releaseLock()}
 }
 function body(key,packed,open,ctx){
  const cached=entries.get(key);
  if(cached?.packed===packed){entries.delete(key);entries.set(key,cached);const copy=cached.data.slice();return new ReadableStream({start(c){c.enqueue(copy);c.close()}})}
  if(cached){entries.delete(key);bytes-=cached.data.byteLength}
  const stream=open();
  // The original cold response keeps streaming. At most two collectors,
  // each bounded by maxItem, avoid retaining an oversized resource.
  if(!ctx?.waitUntil)return stream;
  // Do not collect any first-use public asset. Only a real repeated GET
  // of the same immutable release/path may consume bounded cache space.
  if(observed.get(key)!==packed){
   if(!observed.has(key)&&observed.size>=maxObserved)observed.delete(observed.keys().next().value);
   observed.set(key,packed);return stream;
  }
  if(fills.has(key)||fills.size>=maxFills)return stream;
  const [visible,copy]=stream.tee();
  const fill=collect(copy).then(data=>remember(key,packed,data)).catch(()=>{}).finally(()=>{if(fills.get(key)===fill)fills.delete(key)});
  fills.set(key,fill);
  // Cache only opportunistically; never fail the original public response.
  try{ctx.waitUntil(fill)}catch{}
  return visible;
 }
 return Object.freeze({body,inspect:()=>({entries:entries.size,bytes,pending:fills.size,observed:observed.size})});
}
