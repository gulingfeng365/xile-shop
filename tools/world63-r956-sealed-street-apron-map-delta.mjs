// Exact one-insertion map delta for #1809. Only anonymous route coverage
// accepts an existing signed pedestrian apron; no vehicle/bay permission.
export const deltaBasis=Object.freeze({
 before:'91e6651c5022fb5e0c177ea51fcace333f3c085283a68463bfa17b50d3be51a4',
 after:'559447c5287e247ae97e03b7fad81b529abdb10b9a1f98a654ed7e1ef9739700',
 oldBytes:2164456,newBytes:2164472,offset:2075854,inserted:',...S.aprons??[]'
});
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
export async function applyR956SealedStreetApronDelta(oldCode){
 const a=encoder.encode(oldCode),x=encoder.encode(deltaBasis.inserted),p=deltaBasis.offset;
 if(a.length!==deltaBasis.oldBytes||await hash(a)!==deltaBasis.before)throw Error('unexpected active map runtime');
 const b=new Uint8Array(deltaBasis.newBytes);b.set(a.subarray(0,p));b.set(x,p);b.set(a.subarray(p),p+x.length);
 if(await hash(b)!==deltaBasis.after)throw Error('candidate map runtime mismatch');
 return decoder.decode(b);
}
export async function revertR956SealedStreetApronDelta(newCode){
 const b=encoder.encode(newCode),x=encoder.encode(deltaBasis.inserted),p=deltaBasis.offset;
 if(b.length!==deltaBasis.newBytes||await hash(b)!==deltaBasis.after||decoder.decode(b.subarray(p,p+x.length))!==deltaBasis.inserted)throw Error('unexpected candidate map runtime');
 const a=new Uint8Array(deltaBasis.oldBytes);a.set(b.subarray(0,p));a.set(b.subarray(p+x.length),p);
 if(await hash(a)!==deltaBasis.before)throw Error('original map runtime mismatch');
 return decoder.decode(a);
}
