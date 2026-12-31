// Deterministic bounded delta: current R936 map to ferry/lanes/single-flight with same two providers.
export const deltaBasis=Object.freeze({"before":"d7bf0931923a161c2cc74a6c57ba4d2ae975c65292e414735ca3487d209813d5","after":"62b328835f2e68902814e7d8e8451b011af47f1b055e5f0abd5ce08692174f92","gzip":"1ea39d51c86c283bf972be6831c7ce6af13772a971e96259d4268c65143c0d05","oldBytes":2146144,"newBytes":2162331,"deltaBytes":136733,"ops":15959,"expanded":271352,"water":{"sha256":"3b44ea67fc558b6fe7e75b45a10f67d5150bb42d18edd06c69362201f4eb26c4","bytes":442310,"gzipSha256":"68b60ff38d8660586bb83ac66ef4545cc8347c166ce24b31a1854ce439745459","gzipBytes":143758}});
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
export async function applyR936CoastLaneMapDelta(oldCode,gzipBase64){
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

export async function decodeR936WaterShared(waterGzipBase64){const gzip=Uint8Array.from(atob(waterGzipBase64.trim()),c=>c.charCodeAt(0)),m=deltaBasis.water;if(gzip.length!==m.gzipBytes||await hash(gzip)!==m.gzipSha256)throw Error('water shared gzip mismatch');const bytes=new Uint8Array(await new Response(new Blob([gzip]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());if(bytes.length!==m.bytes||await hash(bytes)!==m.sha256)throw Error('water shared module mismatch');return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}

