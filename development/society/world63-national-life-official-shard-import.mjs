// Original model data, partitioned only for bounded transport. No player DB/RPC.
import {fingerprint,parseBytes} from './world63-national-life-checkpoint.mjs';
export const shardImportAuthority=Symbol('exact original model input shard');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const validId=x=>typeof x==='string'&&/^YD-[A-Z0-9-]+$/.test(x)&&x.length<=60;
const ranges=[[0,148],[148,296]];
async function verified(archive,key,digest,limit,active,required=true){
 if(!active())throw Error('shard-disabled');
 const f=await archive.get(key);if(!f&&!required)return null;
 if(!f||!Number.isSafeInteger(f.size)||f.size<1||f.size>limit)throw Error('missing-original-input');
 const v=new Uint8Array(await f.arrayBuffer());
 if(!active()||v.byteLength!==f.size||await fingerprint(v)!==digest)throw Error('original-input-digest-mismatch');
 return v;
}
async function ensure(archive,key,v,digest,limit,active){
 const before=await verified(archive,key,digest,limit,active,false);if(before){if(before.length!==v.length)throw Error('input-size-conflict');return false}
 if(!active())throw Error('shard-disabled');
 const stored=await archive.put(key,v,{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{digest}});
 const after=await verified(archive,key,digest,limit,active);if(after.length!==v.length)throw Error('unconfirmed-original-input');
 return Boolean(stored);
}
const checkDistrict=(v,row)=>{const x=parseBytes(v);if(x?.d?.district!==row.district||x.d.population!==row.population||x.income?.district!==row.district)throw Error('original-input-district-mismatch')};
export async function importNationalLifeShard({archive,read,root,kernelSha,shard,enabled=()=>false},authority){
 if(authority!==shardImportAuthority||!enabled()||!archive?.get||!archive.put||typeof read!=='function'||!sha(root)||!sha(kernelSha)||![0,1,2].includes(shard))throw Error('shard-disabled');
 const raw=await read('catalogue.json');
 if(!(raw instanceof Uint8Array)||raw.length<1||raw.length>512*1024||await fingerprint(raw)!==root)throw Error('catalogue-root-mismatch');
 const cat=parseBytes(raw);if(cat.format!=='national-life-source-v2'||cat.policy!=='c38-local-day-v17'||cat.kernelSha!==kernelSha||cat.rows?.length!==296)throw Error('catalogue-shape');
 let end=0;const ids=new Set();
 for(const r of cat.rows){if(!validId(r.district)||ids.has(r.district)||!sha(r.digest)||!Number.isSafeInteger(r.population)||r.population<=0||r.ordinalFirst!==end+1||r.ordinalLast!==end+r.population)throw Error('catalogue-range');ids.add(r.district);end=r.ordinalLast}
 if(end!==25000000)throw Error('catalogue-population');
 const prefix='national-life-inputs/'+root+'/',key=r=>'districts/'+r.district+'.json';
 let uploaded=0,reused=0,bytes=0;
 if(shard<2){
  const [a,b]=ranges[shard];
  for(const r of cat.rows.slice(a,b)){
   if(!enabled())throw Error('shard-disabled');
   const v=await read(key(r));if(!(v instanceof Uint8Array)||v.length<1||v.length>4*1024*1024||await fingerprint(v)!==r.digest)throw Error('original-input-digest-mismatch');
   checkDistrict(v,r);const stored=await ensure(archive,prefix+key(r),v,r.digest,4*1024*1024,enabled);if(stored)uploaded++;else reused++;bytes+=v.length;
  }
  // Only finalizer may publish the catalogue, even when both shards already exist.
  return {modelOnly:true,formal:false,root,shard,start:a,end:b,districts:b-a,uploaded,reused,bytes,cataloguePublished:false};
 }
 // Explicit separate finalizer, no per-district payload or PUT permission by implementation.
 // Read every original district directly from private bucket before catalogue CAS.
 for(const r of cat.rows){const v=await verified(archive,prefix+key(r),r.digest,4*1024*1024,enabled);checkDistrict(v,r);bytes+=v.length;reused++}
 const published=await ensure(archive,prefix+'catalogue.json',raw,root,512*1024,enabled);
 return {modelOnly:true,formal:false,root,shard:2,districts:296,population:end,uploaded:0,reused,bytes:bytes+raw.length,cataloguePublished:published,verifiedHashes:true,objects:297};
}

