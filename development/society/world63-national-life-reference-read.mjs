// Lightweight model-only reference validation. No roster or formal state owner imported.
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {fingerprint,parseBytes} from './world63-national-life-checkpoint.mjs';
export const modelReferenceSource='79767f5394c1d64939ad17af81202a39cef624ec';
const format='anonymous-opening-reference-directory-v1',policy='original-C38-geographic-coordinate-crosswalk-not-person-v1';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=(x,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=a&&x<=b,same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
export async function verifyAnonymousReferenceManifest(bytes,expected){
 if(!(bytes instanceof Uint8Array)||bytes.byteLength>131072||!H(expected?.directoryRoot)||await fingerprint(bytes)!==expected.directoryRoot)return null;
 try{
  const m=parseBytes(bytes),index=populationIndexInfo().districts;
  if(m?.format!==format||m.policy!==policy||m.source!==modelReferenceSource||!same(m,expected,['root','epochId','epochAt','planHash'])||m.selected!==600000||m.modelOnly!==true||m.identityAssignment!==false||m.actualActivity!==false||m.districts?.length!==296)return null;
  let selected=0;for(let i=0;i<296;i++){const x=m.districts[i],d=index[i];if(x.district!==d.district||x.first!==d.ordinalFirst||x.last!==d.ordinalLast||x.population!==d.population||!N(x.selected,0,d.population)||x.bytes!==x.selected*8||!H(x.digest)||!H(x.inputDigest))return null;selected+=x.selected;}
  return selected===600000?Object.freeze(m):null;
 }catch{return null}
}
// Validating immutable content is independent from authorization. No cross-
// request C38/overlay/lease cache. Only selected model coordinates returned.
export async function readAnonymousOpeningReferences(bytes,row,ordinals){
 if(!(bytes instanceof Uint8Array)||bytes.byteLength!==row?.bytes||await fingerprint(bytes)!==row.digest||!Array.isArray(ordinals)||ordinals.length>512||new Set(ordinals).size!==ordinals.length||ordinals.some((o,i)=>!N(o,row.first,row.last)||i>0&&o<=ordinals[i-1]))return null;
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),out=[];let prior=-1;const used=new Set();
 for(let i=0;i<row.selected;i++){const a=d.getUint32(i*8,true),b=d.getUint32(i*8+4,true);if(a<=prior||a>=row.population||b>=row.population||used.has(b))return null;prior=a;used.add(b);}
 for(const o of ordinals){let lo=0,hi=row.selected-1,slot=null;while(lo<=hi){const m=(lo+hi)>>1,n=row.first+d.getUint32(m*8,true);if(n<o)lo=m+1;else if(n>o)hi=m-1;else{slot=row.first+d.getUint32(m*8+4,true);break}}
  if(slot===null)return null;out.push(Object.freeze({referenceCoordinate:o,anonymousModelSlot:slot}));
 }
 return Object.freeze(out);
}

// O(1) optional dense anonymous model coordinate lookup from one immutable
// district, never queries or changes formal population admission.
export async function readDenseAnonymousReference(bytes,row,ordinals){
 if(!(bytes instanceof Uint8Array)||bytes.byteLength!==row?.bytes||row.bytes!==row.population*4||await fingerprint(bytes)!==row.digest||!Array.isArray(ordinals)||ordinals.length>512||ordinals.some((o,i)=>!N(o,row.first,row.last)||i>0&&o<=ordinals[i-1]))return null;
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),refs=ordinals.map(o=>({referenceCoordinate:o,anonymousModelSlot:row.first+d.getUint32((o-row.first)*4,true)}));
 return refs.every(x=>N(x.anonymousModelSlot,row.first,row.last))&&new Set(refs.map(x=>x.anonymousModelSlot)).size===refs.length?Object.freeze(refs.map(Object.freeze)):null;
}

export async function verifyDenseAnonymousReferenceManifest(bytes,expected){
 if(!(bytes instanceof Uint8Array)||bytes.byteLength>262144||!H(expected?.directoryRoot)||await fingerprint(bytes)!==expected.directoryRoot)return null;
 try{const m=parseBytes(bytes),idx=populationIndexInfo().districts;
  if(m?.format!=='anonymous-dense-reference-directory-v1'||m.policy!==policy||m.source!==modelReferenceSource||!same(m,expected,['root','epochId','epochAt','planHash'])||m.coordinates!==25000000||m.chunkBytes!==16384||m.modelOnly!==true||m.identityAssignment!==false||m.actualActivity!==false||m.districts?.length!==296)return null;
  let total=0;for(let i=0;i<296;i++){const r=m.districts[i],d=idx[i];if(r.district!==d.district||r.first!==d.ordinalFirst||r.last!==d.ordinalLast||r.population!==d.population||r.bytes!==d.population*4||r.chunkCount!==Math.ceil(r.bytes/m.chunkBytes)||!H(r.digest)||!H(r.inputDigest)||!H(r.indexDigest))return null;total+=r.population;}
  return total===25000000?Object.freeze(m):null;
 }catch{return null}
}
export async function readDenseAnonymousReferenceChunks(indexBytes,row,ordinals,readRange){
 if(!(indexBytes instanceof Uint8Array)||indexBytes.byteLength>131072||await fingerprint(indexBytes)!==row?.indexDigest||typeof readRange!=='function'||!Array.isArray(ordinals)||ordinals.length>512||ordinals.some((o,i)=>!N(o,row.first,row.last)||i>0&&o<=ordinals[i-1])||ordinals.length&&ordinals.at(-1)-ordinals[0]>=512)return null;
 try{
  const x=parseBytes(indexBytes);if(x?.format!=='anonymous-dense-reference-chunk-index-v1'||!same(x,row,['district','bytes','digest'])||x.chunkBytes!==16384||x.chunks?.length!==row.chunkCount||!x.chunks.every(H))return null;
  const needed=[...new Set(ordinals.map(o=>Math.floor((o-row.first)*4/x.chunkBytes)))];if(needed.length>2)return null;
  const chunks=new Map();for(const i of needed){const offset=i*x.chunkBytes,length=Math.min(x.chunkBytes,row.bytes-offset),b=await readRange(offset,length);if(!(b instanceof Uint8Array)||b.byteLength!==length||await fingerprint(b)!==x.chunks[i])return null;chunks.set(i,new DataView(b.buffer,b.byteOffset,b.byteLength));}
  const refs=ordinals.map(o=>{const off=(o-row.first)*4,i=Math.floor(off/x.chunkBytes);return Object.freeze({referenceCoordinate:o,anonymousModelSlot:row.first+chunks.get(i).getUint32(off%x.chunkBytes,true)})});
  return refs.every(x=>N(x.anonymousModelSlot,row.first,row.last))&&new Set(refs.map(x=>x.anonymousModelSlot)).size===refs.length?Object.freeze(refs):null;
 }catch{return null}
}
