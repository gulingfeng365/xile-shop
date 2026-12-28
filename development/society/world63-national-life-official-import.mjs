// Source-only import contract, not an HTTP route or production operator.
// Read exact prebuilt #1316 296 district documents. Catalogue is published last;
// partial uploads can only be resumed with the same immutable root.
import {fingerprint,parseBytes} from './world63-national-life-checkpoint.mjs';
export const nationalLifeImportAuthority=Symbol('authorized immutable source import');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const validDistrict=x=>typeof x==='string'&&/^YD-[A-Z0-9-]+$/.test(x)&&x.length<=60;
async function ensure(archive,key,raw,digest,active){
 if(!active())throw Error('source-import-disabled');
 const current=await archive.get(key);
 if(current){
  if(current.size!==raw.byteLength||await fingerprint(new Uint8Array(await current.arrayBuffer()))!==digest)throw Error('different-existing-source');
  return false;
 }
 if(!active())throw Error('source-import-disabled');
 const stored=await archive.put(key,raw,{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{digest}});
 if(!stored){
  const found=await archive.get(key);
  if(!found||found.size!==raw.byteLength||await fingerprint(new Uint8Array(await found.arrayBuffer()))!==digest)throw Error('unconfirmed-source');
  return false;
 }
 return true;
}
export async function importNationalLifeInput({archive,read,root,kernelSha,enabled=()=>false},authority){
 if(authority!==nationalLifeImportAuthority||!enabled()||!archive?.get||!archive.put||typeof read!=='function'||!sha(root)||!sha(kernelSha))throw Error('source-import-disabled');
 const raw=await read('catalogue.json');
 if(!(raw instanceof Uint8Array)||raw.length<1||raw.length>512*1024||await fingerprint(raw)!==root)throw Error('invalid-catalogue-source');
 const cat=parseBytes(raw);
 if(cat.format!=='national-life-source-v2'||cat.policy!=='c38-local-day-v17'||cat.kernelSha!==kernelSha||
  !Array.isArray(cat.rows)||cat.rows.length!==296)throw Error('invalid-catalogue-shape');
 let prior=0;const ids=new Set();
 for(const d of cat.rows){
  if(!validDistrict(d.district)||ids.has(d.district)||!positive(d.population)||!sha(d.digest)||
   d.ordinalFirst!==prior+1||d.ordinalLast!==prior+d.population)throw Error('invalid-district-range');
  prior=d.ordinalLast;ids.add(d.district);
 }
 if(prior!==25000000)throw Error('invalid-national-count');
 let uploaded=0,reused=0,bytes=0;
 for(const d of cat.rows){
  if(!enabled())throw Error('source-import-disabled');
  const key='districts/'+d.district+'.json',value=await read(key);
  if(!(value instanceof Uint8Array)||value.length<1||value.length>4*1024*1024||await fingerprint(value)!==d.digest)throw Error('district-source-hash');
  const v=parseBytes(value);if(v.d?.district!==d.district||v.d?.population!==d.population||v.income?.district!==d.district)throw Error('district-source-shape');
  const created=await ensure(archive,'national-life-inputs/'+root+'/'+key,value,d.digest,enabled);
  if(created)uploaded++;else reused++;bytes+=value.length;
 }
 const created=await ensure(archive,'national-life-inputs/'+root+'/catalogue.json',raw,root,enabled);
 return {formal:false,modelOnly:true,root,districts:ids.size,population:prior,uploaded,reused,bytes,cataloguePublished:created};
}

