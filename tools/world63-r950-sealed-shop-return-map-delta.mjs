// Exact sealed shop-return map-only delta. Runtime build input: e2f94fb8
// (reproduces current e6d7 bytes) plus PR #1786's six verified source files.
// R950/R951 browser-only changes are kept in the actual entry, not rebuilt here.
export const deltaBasis=Object.freeze({"before":"e6d7f7291f355e0d8ccda0589d66cd049a0cc2cf4c959cec8ab3d476c3afe928","after":"a271fb74fc5a8f15b5b082d78f0e3a996495cdf18073450cb8bd082f6546a811","gzip":"e832a82a5b0566b8ebd48884ae3abf69ab0d812d2edd7d5323a6e1a6d9ccadcf","oldBytes":2162856,"newBytes":2163384,"deltaBytes":56328,"ops":7460,"expanded":110027});
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
export async function applyR950SealedShopReturnMapDelta(oldCode,gzipBase64){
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
