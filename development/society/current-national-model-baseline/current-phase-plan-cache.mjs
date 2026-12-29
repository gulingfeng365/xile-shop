// Immutable bounded descriptor cache for exact v3 plans. The cache is derived
// only from verifyCurrentOpening; it never contains a formal ID or finances.
import {buildPhasePlan,fingerprint} from './current-phase-owner.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const assert=(v,why)=>{if(!v)throw Error(why)};
const fmt='anonymous-current-phase-descriptor-v1',width=14;
const json=x=>enc.encode(JSON.stringify(x));
const signed=(view,off,x)=>{assert(x===null||(Number.isInteger(x)&&x>=-32767&&x<=32767),'route minute');view.setInt16(off,x===null?-32768:x,true)};
const unsign=(view,off)=>{const n=view.getInt16(off,true);return n===-32768?null:n};
export function encodeDescriptor({d,book,roster,row,entry,header,phase,first,count}){
 assert(row.population===d.population&&row.ordinalFirst===d.ordinalFirst&&first>=0&&count>0&&first+count<=row.population&&phase.length===row.population,'descriptor source');
 const meta={kind:fmt,source:row.digest,openingSha:entry.sha,staticProof:header.staticProof,district:row.district,first,count,ordinalFirst:row.ordinalFirst};
 const h=json(meta),base=Math.ceil((4+h.length)/8)*8,b=new Uint8Array(base+count*width),view=new DataView(b.buffer);
 view.setUint32(0,h.length,true);b.set(h,4);
 let local=0,end=d.places[0].population;
 for(let i=first;i<first+count;i++){
  while(i>=end){local++;end+=d.places[local].population}
  const p=base+(i-first)*width,flag=book.flags[i],rank=book.assignment[i],route=rank<0||(flag&(roster.child|roster.senior))?null:roster.routeFor(book,local,rank,i,false);
  view.setUint8(p,flag);view.setUint8(p+1,rank<0?255:book.sector[rank]);view.setUint8(p+2,phase[i]);view.setUint8(p+3,route?.reachable?1:0);
  for(const [k,x] of [route?.depart??null,route?.start??null,route?.end??null,route?.arrive??null,route?.walkMinutes??0].entries())signed(view,p+4+k*2,x);
 }
 return b;
}
export function decodeDescriptor(b,{row,entry,first,count,roster,epoch,openingWorldMs}){
 assert(b instanceof Uint8Array&&b.length>=8&&b.length<=count*width+8192,'descriptor bound');
 const view=new DataView(b.buffer,b.byteOffset,b.byteLength),n=view.getUint32(0,true),base=Math.ceil((4+n)/8)*8;
 assert(n>0&&n<=8188&&base+count*width===b.length,'descriptor length');
 const h=JSON.parse(dec.decode(b.subarray(4,4+n)));
 assert(h.kind===fmt&&h.source===row.digest&&h.openingSha===entry.sha&&H(h.staticProof)&&h.district===row.district&&h.first===first&&h.count===count&&h.ordinalFirst===row.ordinalFirst,'descriptor pin');
 const flags=new Uint8Array(count),assignment=new Int32Array(count).fill(-1),sector=new Uint8Array(count),phase=new Uint8Array(count);
 for(let i=0;i<count;i++){
  const p=base+i*width;flags[i]=view.getUint8(p);sector[i]=view.getUint8(p+1);phase[i]=view.getUint8(p+2);
  assert(phase[i]<10&&(sector[i]===255||sector[i]<12)&&view.getUint8(p+3)<=1,'descriptor actor');
  if(sector[i]!==255)assignment[i]=i;
 }
 const routeFor=(_book,_local,rank)=>{const p=base+rank*width;return{reachable:view.getUint8(p+3)===1,depart:unsign(view,p+4),start:unsign(view,p+6),end:unsign(view,p+8),arrive:unsign(view,p+10),walkMinutes:unsign(view,p+12)}};
 const d={population:count,ordinalFirst:row.ordinalFirst+first,places:[{population:count}]},book={flags,assignment,sector};
 const exact=buildPhasePlan({d,book,child:roster.child,senior:roster.senior,resting:roster.resting,entryStatus:roster.entryStatus,routeFor,epoch,openingWorldMs});
 return {verified:true,openingSha:entry.sha,phase,plan:{...exact,first},sourceStaticProof:h.staticProof};
}
const compressed=async raw=>new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
async function decompress(b,limit){
 const reader=new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(),raw=new Uint8Array(limit);let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;assert(n+value.length<=limit,'descriptor overflow');raw.set(value,n);n+=value.length}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 return raw.subarray(0,n);
}
async function read(bucket,key,max){
 const obj=await bucket.get(key);if(!obj)return null;assert(N(obj.size)&&obj.size>0&&obj.size<=max,'cached descriptor bound');const b=new Uint8Array(await obj.arrayBuffer());assert(b.length===obj.size,'cached descriptor truncated');return b;
}
export function createCurrentPhasePlanCache({archive,manifestHash,enabled,roster,epoch,openingWorldMs}){
 assert(H(manifestHash)&&typeof enabled==='function','cache scope');
 const root='current-phase-v3/'+manifestHash+'/wide-v1/plan-cache-v1/';
 const lane=(entry,first)=>root+entry.district+'/'+first+'/';
 async function get({row,entry,first,count}){
  assert(enabled(),'cache disabled');
  const key=lane(entry,first),b=await read(archive,key+'head.json',4096);if(!b)return null;
  const h=JSON.parse(dec.decode(b));
  assert(h.kind===fmt&&h.source===row.digest&&h.openingSha===entry.sha&&h.first===first&&h.count===count&&H(h.sha)&&N(h.bytes)&&h.bytes>0&&h.bytes<=count*width+8192,'descriptor head');
  const z=await read(archive,key+h.sha+'.gz',count*width+8192);
  assert(z&&z.length===h.bytes&&await fingerprint(z)===h.sha,'descriptor checksum');
  return decodeDescriptor(await decompress(z,count*width+8192),{row,entry,first,count,roster,epoch,openingWorldMs});
 }
 async function put({row,entry,first,count,descriptor}){
  assert(enabled(),'cache disabled');
  const verified=decodeDescriptor(descriptor,{row,entry,first,count,roster,epoch,openingWorldMs}),z=await compressed(descriptor),sha=await fingerprint(z),key=lane(entry,first),blobKey=key+sha+'.gz';
  assert(z.length<=count*width+8192&&enabled(),'cache bound');
  let result;try{result=await archive.put(blobKey,z,{onlyIf:{etagDoesNotMatch:'*'}})}catch{}
  if(!result){const b=await read(archive,blobKey,count*width+8192);assert(b&&await fingerprint(b)===sha,'descriptor immutable conflict')}
  assert(enabled(),'cache disabled');
  const meta={kind:fmt,source:row.digest,openingSha:entry.sha,first,count,sha,bytes:z.length};
  try{await archive.put(key+'head.json',json(meta),{onlyIf:{etagDoesNotMatch:'*'}})}catch{}
  const got=await read(archive,key+'head.json',4096);assert(got&&JSON.stringify(JSON.parse(dec.decode(got)))===JSON.stringify(meta),'descriptor cache CAS conflict');
  return {verified,compressedBytes:z.length,rawBytes:descriptor.length};
 }
 return {get,put};
}

