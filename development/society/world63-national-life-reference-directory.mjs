// Pure anonymous opening reference directory; no formal identity or rights.
// Materialize offline once from exact original #1316 inputs, one district at
// a time. Readers consume only signed digest-pinned private model objects.
import {openingRoster} from './offline-district-cycle/national-roster.mjs';
import {openingCrosswalk} from './offline-district-cycle/national-opening-crosswalk.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {planInitialNationalSimulation600k} from './world63-pop-initial-simulation-state.mjs';
import {fingerprint,parseBytes} from './world63-national-life-checkpoint.mjs';
export const modelReferenceSource='79767f5394c1d64939ad17af81202a39cef624ec';
const format='anonymous-opening-reference-directory-v1',policy='original-C38-geographic-coordinate-crosswalk-not-person-v1';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=(x,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=a&&x<=b,enc=x=>new TextEncoder().encode(JSON.stringify(x)),same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
export async function buildAnonymousOpeningReferenceDirectory({root,epochId,epochAt,catalogueBytes,loadDistrict,emitDistrict,auditAll=false,emitFullDistrict}={}){
 if(!H(root)||!N(epochAt,1)||!/^national-initial-world\.formal\.v[12]$/.test(epochId)||!(catalogueBytes instanceof Uint8Array)||await fingerprint(catalogueBytes)!==root||typeof loadDistrict!=='function'||typeof emitDistrict!=='function')throw Error('exact-original-catalogue-required');
 const cat=parseBytes(catalogueBytes),index=populationIndexInfo().districts,plan=await planInitialNationalSimulation600k({epochId,epochAt});
 if(cat?.format!=='national-life-source-v2'||cat.rows?.length!==296||plan.people!==600000||plan.rangesByDistrict?.length!==296)throw Error('original-model-source-invalid');
 const directory=[];let total=0,bytesTotal=0,fullCount=0,fullMoved=0;const allRows=[],denseRows=[];
 for(let i=0;i<index.length;i++){
  const d=index[i],r=cat.rows[i],p=plan.rangesByDistrict[i];
  if(!same(r,d,['district','city','population','ordinalFirst','ordinalLast'])||r.employed!==d.baselineEmployed||p.originDistrict!==d.district||!H(r.digest))throw Error('district-original-index-mismatch');
  const raw=await loadDistrict(r.district);if(!(raw instanceof Uint8Array)||await fingerprint(raw)!==r.digest)throw Error('original-district-source-digest');
  const src=parseBytes(raw)?.d; if(!src||!same(src,r,['district','city','population']))throw Error('original-district-input-shape');
  const book=openingRoster(src),cross=openingCrosswalk(src,book,d);
  if(book.posts!==r.employed||book.capacity!==r.jobs||book.units!==r.units||book.families.length!==r.households+1)throw Error('original-opening-book-mismatch');
  if(auditAll===true||typeof emitFullDistrict==='function'){
   // Dense model-only ordinal offset → original anonymous slot offset. A
   // full district is at most one bounded offline allocation; no formal
   // person records, no CIDs, no household/asset assignments are created.
   const all=new Uint8Array(r.population*4),view=new DataView(all.buffer);let moved=0;
   for(let ordinal=r.ordinalFirst;ordinal<=r.ordinalLast;ordinal++){
    const slot=cross.toSlot(ordinal);if(!N(slot,r.ordinalFirst,r.ordinalLast)||cross.toOrdinal(slot)!==ordinal)throw Error('full-model-inverse-mismatch');
    view.setUint32((ordinal-r.ordinalFirst)*4,slot-r.ordinalFirst,true);if(slot!==ordinal)moved++;
   }
   const fullRow={district:r.district,first:r.ordinalFirst,last:r.ordinalLast,population:r.population,inputDigest:r.digest,digest:await fingerprint(all),bytes:all.byteLength,moved};
   const chunks=[];for(let i=0;i<all.byteLength;i+=16384)chunks.push(await fingerprint(all.subarray(i,Math.min(i+16384,all.length))));
   const indexBytes=enc({format:'anonymous-dense-reference-chunk-index-v1',district:r.district,bytes:all.byteLength,chunkBytes:16384,digest:fullRow.digest,chunks}),denseRow={...fullRow,indexDigest:await fingerprint(indexBytes),chunkCount:chunks.length};
   if(typeof emitFullDistrict==='function')await emitFullDistrict(Object.freeze(denseRow),all,indexBytes);
   denseRows.push(denseRow);allRows.push(fullRow);fullCount+=r.population;fullMoved+=moved;
  }
  const count=p.ranges.reduce((s,[a,b])=>s+b-a+1,0),data=new Uint8Array(count*8),dv=new DataView(data.buffer),used=new Set();let j=0,prior=d.ordinalFirst-1;
  for(const [a,b] of p.ranges){
   if(!N(a,prior+1,d.ordinalLast)||!N(b,a,d.ordinalLast))throw Error('original-plan-overlap');prior=b;
   for(let o=a;o<=b;o++){
    const slot=cross.toSlot(o),back=cross.toOrdinal(slot);
    if(!N(slot,d.ordinalFirst,d.ordinalLast)||back!==o||used.has(slot))throw Error('original-reference-inverse-mismatch');used.add(slot);
    // Distinct ordinal and slot, only coordinates in anonymous model domain.
    dv.setUint32(j*8,o-d.ordinalFirst,true);dv.setUint32(j*8+4,slot-d.ordinalFirst,true);j++;
   }
  }
  if(j!==count)throw Error('directory-count-mismatch');
  const digest=await fingerprint(data),row={district:r.district,first:r.ordinalFirst,last:r.ordinalLast,population:r.population,selected:count,inputDigest:r.digest,digest,bytes:data.byteLength};
  await emitDistrict(Object.freeze(row),data);directory.push(row);total+=count;bytesTotal+=data.byteLength;
 }
 if(total!==600000||bytesTotal!==4800000)throw Error('national-reference-conservation');
 const manifest={format,policy,source:modelReferenceSource,root,epochId,epochAt,planHash:plan.planHash,selected:total,districts:directory,modelOnly:true,identityAssignment:false,actualActivity:false};
 const manifestBytes=enc(manifest);let fullModelProof=null,fullDirectory=null;
 if(auditAll===true||typeof emitFullDistrict==='function'){
  if(fullCount!==25000000||allRows.length!==296)throw Error('full-anonymous-model-conservation');
  const body={format:'anonymous-opening-full-model-coordinate-proof-v1',policy,source:modelReferenceSource,root,epochId,epochAt,coordinates:fullCount,moved:fullMoved,districts:allRows,modelOnly:true,formalIdentitiesAdded:0,actualActivity:false};
  fullModelProof={...body,proofRoot:await fingerprint(enc(body)),artifactBytes:fullCount*4};
  const dense={format:'anonymous-dense-reference-directory-v1',policy,source:modelReferenceSource,root,epochId,epochAt,planHash:plan.planHash,coordinates:fullCount,chunkBytes:16384,districts:denseRows,modelOnly:true,identityAssignment:false,actualActivity:false};
  const bytes=enc(dense);fullDirectory={manifest:dense,manifestBytes:bytes,directoryRoot:await fingerprint(bytes)};
 }
 return {manifest,manifestBytes,directoryRoot:await fingerprint(manifestBytes),objects:296,bytesTotal,fullModelProof,fullDirectory};

}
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
