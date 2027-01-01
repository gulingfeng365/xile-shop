// Deterministic bounded delta for current R933 map to three source-owner candidate.
export const deltaBasis=Object.freeze({"before":"65c200d62691da21dd262afd8545f538353893b1a5f42cf391fa78fb6e78b2b4","after":"d7bf0931923a161c2cc74a6c57ba4d2ae975c65292e414735ca3487d209813d5","gzip":"a437000d55ae87072c570e1f1d0b3dfe57428e66eb313f9e296707fa36b812ec","oldBytes":2138801,"newBytes":2146144,"deltaBytes":125455,"ops":20527,"expanded":253727,"water":{"sha256":"35e09143b6730a1953a725c5094cda692400f1558799290bbb2445ee4d48eee2","bytes":437274,"gzipSha256":"f8b9b70c6bee082b85c9216ee788de1e67df39620ff96fdaf9f94855d7eb7688","gzipBytes":141382}});
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
export async function applyR933ThreeOwnerMapDelta(oldCode,gzipBase64){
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

export async function decodeR933WaterShared(waterGzipBase64){const gzip=Uint8Array.from(atob(waterGzipBase64.trim()),c=>c.charCodeAt(0)),m=deltaBasis.water;if(gzip.length!==m.gzipBytes||await hash(gzip)!==m.gzipSha256)throw Error('water shared gzip mismatch');const bytes=new Uint8Array(await new Response(new Blob([gzip]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());if(bytes.length!==m.bytes||await hash(bytes)!==m.sha256)throw Error('water shared module mismatch');return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
