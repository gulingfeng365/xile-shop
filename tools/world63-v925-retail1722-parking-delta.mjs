// Deterministic, bounded binary delta for only the v925 → #1722+parking map module.
export const deltaBasis=Object.freeze({
 before:'6c580f60f917a1d60bbf939e81c6ee76b0cdf6025d49607da49b52c530cfd799',
 after:'65c200d62691da21dd262afd8545f538353893b1a5f42cf391fa78fb6e78b2b4',
 gzip:'ebde753d33a63fab40a7ac156c9060f0e7c22baf79fbbb30343fa4ea2f35236a',
 oldBytes:2135193,newBytes:2138801,deltaBytes:89879,ops:16205,expanded:181509
});
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
export async function applyV925RetailParkingDelta(oldCode,gzipBase64){
 const old=new TextEncoder().encode(oldCode),compressed=Uint8Array.from(atob(gzipBase64.trim()),c=>c.charCodeAt(0));
 if(old.length!==deltaBasis.oldBytes||await hash(old)!==deltaBasis.before)throw Error('unexpected active map runtime');
 if(compressed.length!==deltaBasis.deltaBytes||await hash(compressed)!==deltaBasis.gzip)throw Error('delta hash mismatch');
 const raw=new Uint8Array(await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 if(raw.length!==deltaBasis.expanded||new TextDecoder().decode(raw.slice(0,5))!=='XLPD1')throw Error('delta format mismatch');
 const arr=new Uint8Array(deltaBasis.newBytes),dv=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 let i=5,out=0,nops=0,terminated=false;
 const u32=()=>{if(i+4>raw.length)throw Error('truncated delta');const x=dv.getUint32(i,false);i+=4;return x};
 while(i<raw.length){
   const tag=raw[i++];
   if(tag===255){terminated=true;break}
   if(++nops>deltaBasis.ops)throw Error('too many delta commands');
   if(tag===0){const from=u32(),count=u32();if(!count||from+count>old.length||out+count>arr.length)throw Error('copy overflow');arr.set(old.subarray(from,from+count),out);out+=count}
   else if(tag===1){const count=u32();if(!count||i+count>raw.length||out+count>arr.length)throw Error('literal overflow');arr.set(raw.subarray(i,i+count),out);i+=count;out+=count}
   else throw Error('unknown delta command');
 }
 if(!terminated||i!==raw.length||nops!==deltaBasis.ops||out!==arr.length||await hash(arr)!==deltaBasis.after)throw Error('delta result mismatch');
 return new TextDecoder('utf-8',{fatal:true}).decode(arr);
}
