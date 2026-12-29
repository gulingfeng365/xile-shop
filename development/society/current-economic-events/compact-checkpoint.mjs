// Compact private economic checkpoints against the original sealed opening.
// No additional model authority: exact raw checkpoint digest restores, no
// replay of financial events. Independent R2 host may consume this format.
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
export const compactEconomicAuthority=Symbol('verified anonymous economic checkpoint packing');
const N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),CHUNK=4*1024*1024,MAX=96*1024*1024;
const check=(x,t)=>{if(!x)throw Error(t)},enc=new TextEncoder(),dec=new TextDecoder('utf8',{fatal:true});
const hash=async x=>fingerprint(enc.encode(JSON.stringify(x)));
async function compress(bytes){
 const b=await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();return new Uint8Array(b)
}
async function decompress(bytes,size){
 const out=new Uint8Array(size),reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();let at=0;
 try{for(;;){const q=await reader.read();if(q.done)break;check(at+q.value.length<=size,'gzip expansion overflow');out.set(q.value,at);at+=q.value.length}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 check(at===size,'gzip expansion length');return out;
}
function layout(v,raw){
 check(v?.verified===true&&H(v.openingSha)&&v.openingColumns instanceof Uint8Array&&raw instanceof Uint8Array&&raw.length<=MAX,'verified opening/raw checkpoint');
 const h=v.header,[p,x,j,e,b]=h.fields??[];
 check(h.kind==='national-current-model-opening-v1'&&h.modelOnly===true&&h.formalWrites===0&&h.executedEvents===0&&h.priorHistoryReplayed===false&&p?.[0]==='phase'&&x?.[0]==='householdOpeningCash'&&j?.[0]==='postHolders'&&e?.[0]==='experience'&&b?.[0]==='businessOpeningFunds'&&N(p[2])&&N(x[3])&&N(j[3])&&N(b[3])&&p[3]===p[2]&&e[3]===p[3],'opening column shape');
 const ob=v.openingColumns,off=Math.ceil((4+new DataView(ob.buffer,ob.byteOffset,4).getUint32(0,true))/8)*8;
 check(off+p[3]+x[3]+j[3]+e[3]+b[3]===ob.length,'opening length');
 const n=new DataView(raw.buffer,raw.byteOffset,4).getUint32(0,true),base=Math.ceil((4+n)/8)*8,meta=JSON.parse(dec.decode(raw.subarray(4,4+n)));
 check(n>0&&n<=raw.length&&base+x[3]+b[3]+2*p[3]+8*p[3]===raw.length&&meta.kind==='anonymous-current-economic-checkpoint-v1'&&meta.openingSha===v.openingSha&&meta.district===h.district&&meta.last?.formalWrites===0&&meta.last?.modelOnly===true&&H(meta.stateDigest),'checkpoint identity');
 const oo=off+p[3],expOff=oo+x[3]+j[3],fundOff=expOff+e[3];let at=base;
 const fields=[{name:'header',at:0,size:base,origin:null}];
 for(const [name,size,origin] of [['cash',x[3],ob.subarray(oo,oo+x[3])],['funds',b[3],ob.subarray(fundOff,fundOff+b[3])],['phase',p[3],ob.subarray(off,off+p[3])],['experience',e[3],ob.subarray(expOff,expOff+e[3])],['accrued',8*p[3],null]]){fields.push({name,at,size,origin});at+=size}
 check(at===raw.length,'checkpoint column offsets');return{fields,meta};
}
function manifestOK(m,v){
 return m?.kind==='current-anonymous-compact-economic-v1'&&m.openingSha===v.openingSha&&m.district===v.header.district&&m.modelOnly===true&&m.formalWrites===0&&H(m.stateDigest)&&H(m.rawSha)&&N(m.rawBytes)&&m.rawBytes>0&&m.rawBytes<=MAX&&N(m.sequence)&&m.sequence>0&&N(m.through)&&Array.isArray(m.parts)&&m.parts.length<=128;
}
async function checkedPrevious(previous,v){
 if(!previous)return new Map();
 const {manifestSha,...body}=previous;check(H(manifestSha)&&await hash(body)===manifestSha&&manifestOK(previous,v),'previous compact manifest');return new Map(previous.parts.filter(p=>p.encoding!=='opening'&&p.encoding!=='zero'&&H(p.storedSha)).map(p=>[p.storedSha,p.storedBytes]));
}
export async function compactCurrentEconomicCheckpoint({checkpoint,verifiedOpening:v,verifiedPrevious=null}={},authority){
 check(authority===compactEconomicAuthority&&checkpoint?.bytes instanceof Uint8Array&&H(checkpoint.sha)&&await fingerprint(checkpoint.bytes)===checkpoint.sha,'private checkpoint proof');
 const raw=checkpoint.bytes,{fields,meta}=layout(v,raw),prior=await checkedPrevious(verifiedPrevious,v),parts=[],objects=new Map();
 let storedBytes=0,newBytes=0,newPuts=0,openingRefs=0,zeroRefs=0,reused=0;
 for(const f of fields)for(let offset=0;offset<f.size;offset+=CHUNK){
  const size=Math.min(CHUNK,f.size-offset),a=raw.subarray(f.at+offset,f.at+offset+size),rawSha=await fingerprint(a);
  let encoding,stored=null,baseSha=null;
  if(f.origin){
   const base=f.origin.subarray(offset,offset+size);baseSha=await fingerprint(base);
   if(rawSha===baseSha){encoding='opening';openingRefs++}
   else{const delta=new Uint8Array(size);for(let i=0;i<size;i++)delta[i]=a[i]^base[i];stored=await compress(delta);encoding='opening-xor-gzip';if(stored.length>=size){stored=a;encoding='raw';baseSha=null}}
  }else if(f.name==='accrued'&&a.every(x=>x===0)){encoding='zero';zeroRefs++}
  else{stored=await compress(a);encoding='gzip';if(stored.length>=size){stored=a;encoding='raw'}}
  const p={column:f.name,offset,rawBytes:size,rawSha,encoding,baseSha};
  if(stored){const sha=await fingerprint(stored);p.storedSha=sha;p.storedBytes=stored.length;storedBytes+=stored.length;
    if(prior.get(sha)===stored.length){reused++}
    else if(!objects.has(sha)){objects.set(sha,stored);newPuts++;newBytes+=stored.length}
  }
  parts.push(p);
 }
 const body={kind:'current-anonymous-compact-economic-v1',modelOnly:true,formalWrites:0,openingSha:v.openingSha,district:v.header.district,sequence:meta.sequence,through:meta.through,stateDigest:meta.stateDigest,rawSha:checkpoint.sha,rawBytes:raw.length,parts};
 check(manifestOK(body,v),'compact manifest shape');
 return {manifest:{...body,manifestSha:await hash(body)},objects,metrics:{rawBytes:raw.length,storedBytes,newBytes,newPuts,openingRefs,zeroRefs,reused,parts:parts.length}};
}
// Rebuild exact raw frame from authenticated manifest and immutable original
// model columns; caller obtains opening via existing sealed verifier.
export async function restoreCompactCurrentEconomicCheckpoint({manifest:m,verifiedOpening:v,getPart}={},authority){
 check(authority===compactEconomicAuthority&&typeof getPart==='function'&&manifestOK(m,v),'private compact manifest');const {manifestSha,...body}=m;
 check(H(manifestSha)&&await hash(body)===manifestSha,'compact manifest digest');
 const ob=v.openingColumns,h=v.header,[p,x,j,e,b]=h.fields,off=Math.ceil((4+new DataView(ob.buffer,ob.byteOffset,4).getUint32(0,true))/8)*8,co=off+p[3],exp=co+x[3]+j[3],fund=exp+e[3];
 const baseBytes=m.rawBytes-x[3]-b[3]-10*p[3];check(baseBytes>0&&baseBytes<=16*1024*1024,'compact header size');
 const origins={cash:ob.subarray(co,co+x[3]),funds:ob.subarray(fund,fund+b[3]),phase:ob.subarray(off,off+p[3]),experience:ob.subarray(exp,exp+e[3])},fields=[['header',baseBytes],['cash',x[3]],['funds',b[3]],['phase',p[3]],['experience',e[3]],['accrued',8*p[3]]];
 const raw=new Uint8Array(m.rawBytes);let global=0,index=0;
 for(const [name,count] of fields)for(let offset=0;offset<count;offset+=CHUNK){
  const p=m.parts[index++],size=Math.min(CHUNK,count-offset);check(p?.column===name&&p.offset===offset&&p.rawBytes===size&&H(p.rawSha),'compact part shape');
  const origin=origins[name]?.subarray(offset,offset+size);let a;
  if(p.encoding==='opening'){check(origin&&p.baseSha===p.rawSha&&await fingerprint(origin)===p.baseSha&&!p.storedSha,'opening reference');a=origin}
  else if(p.encoding==='zero'){check(name==='accrued'&&!p.storedSha,'zero reference');a=new Uint8Array(size)}
  else{
   check(H(p.storedSha)&&N(p.storedBytes)&&p.storedBytes>0&&p.storedBytes<=CHUNK,'stored part');
   const stored=await getPart(p.storedSha);check(stored instanceof Uint8Array&&stored.length===p.storedBytes&&await fingerprint(stored)===p.storedSha,'stored part hash');
   if(p.encoding==='raw'){check(stored.length===size,'raw part length');a=stored}
   else if(p.encoding==='gzip')a=await decompress(stored,size);
   else if(p.encoding==='opening-xor-gzip'){check(origin&&H(p.baseSha)&&await fingerprint(origin)===p.baseSha,'delta origin');a=await decompress(stored,size);for(let i=0;i<size;i++)a[i]^=origin[i]}
   else throw Error('unknown compact encoding');
  }
  check(await fingerprint(a)===p.rawSha,'compact raw part hash');raw.set(a,global);global+=size;
 }
 check(index===m.parts.length&&global===raw.length&&await fingerprint(raw)===m.rawSha,'restored exact frame');
 const {meta}=layout(v,raw);check(meta.stateDigest===m.stateDigest&&meta.sequence===m.sequence&&meta.through===m.through,'restored head');
 return {bytes:raw,sha:m.rawSha,stateDigest:m.stateDigest,sequence:m.sequence,through:m.through,modelOnly:true,formalWrites:0};
}
