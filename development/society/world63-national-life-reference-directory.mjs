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
export {verifyAnonymousReferenceManifest,readAnonymousOpeningReferences,readDenseAnonymousReference,verifyDenseAnonymousReferenceManifest,readDenseAnonymousReferenceChunks} from './world63-national-life-reference-read.mjs';
