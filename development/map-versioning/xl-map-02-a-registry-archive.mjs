// Local candidate public source archive. This reader imports no world/map
// generator and does not open a production database. External archive pins
// bind immutable content-addressed page and object-bucket bytes.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const hashBytes=x=>createHash('sha256').update(x).digest('hex');
const hash=x=>hashBytes(JSON.stringify(x));
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const kinds=['admin-federal','admin-state','admin-city','admin-district','building','development-site','public-entrance','road-segment','bus-stop','metro-station','rail-station','airport-terminal','ferry-terminal','bus-curb'];
const PAGE=200,MAX_BLOB_BYTES=8*1024*1024,MAX_MANIFEST_BYTES=4*1024*1024;
const fail=m=>{throw Error(m)};
const key=(kind,id)=>kind+'\0'+id;
const bucketFor=id=>hashBytes(id).slice(0,2);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const safePin=p=>p&&id(p.world)&&id(p.revision)&&sha(p.manifestDigest)&&sha(p.registryDigest);
function root(directory){
 if(typeof directory!=='string'||!/^\/tmp\/xl-map-02-a-registry-[A-Za-z0-9_-]+$/.test(directory))fail('Explicit temporary candidate registry archive directory required');
 const st=fs.lstatSync(directory);
 if(!st.isDirectory()||st.isSymbolicLink()||fs.realpathSync(directory)!==directory)fail('Registry archive root not a real temporary directory');
 return directory;
}
function secureRead(file,max){
 const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
 try{const st=fs.fstatSync(fd);if(!st.isFile()||st.size>max)fail('Registry archive file outside byte budget');
  const bytes=Buffer.alloc(st.size);let offset=0;
  while(offset<bytes.length){const n=fs.readSync(fd,bytes,offset,bytes.length-offset,offset);if(!n)fail('Registry archive file shortened');offset+=n}
  if(fs.fstatSync(fd).size!==st.size)fail('Registry archive file changed while reading');return bytes
 }finally{fs.closeSync(fd)}
}
function put(directory,value,max=MAX_BLOB_BYTES){
 const bytes=Buffer.from(JSON.stringify(value)),digest=hashBytes(bytes);if(bytes.length>max)fail('Registry archive blob exceeds byte budget');
 const file=path.join(directory,digest+'.json');
 try{fs.writeFileSync(file,bytes,{flag:'wx',mode:0o600})}
 catch(e){if(e.code!=='EEXIST')throw e;if(hashBytes(secureRead(file,max))!==digest)fail('Existing archive blob corrupt')}
 return {digest,bytes:bytes.length};
}
function verified(directory,digest,max){
 if(!sha(digest))fail('Bad archive content pin');
 const bytes=secureRead(path.join(directory,digest+'.json'),max);if(hashBytes(bytes)!==digest)fail('Registry archive content digest mismatch');
 return {value:JSON.parse(bytes.toString('utf8')),bytes:bytes.length};
}
const exact=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join('|')===[...keys].sort().join('|');
const validRef=r=>r&&id(r.id)&&kinds.includes(r.kind)&&
 (r.status==='source-record'&&exact(r,['kind','id','status','geometryRevision','recordDigest'])&&sha(r.recordDigest)&&(r.geometryRevision===null||sha(r.geometryRevision))||
  r.status==='ambiguous-owner-geometry-or-district'&&exact(r,['kind','id','status','conflictDigest'])&&sha(r.conflictDigest));
const coordinateArray=x=>Array.isArray(x)&&x.every(v=>typeof v==='number'?Number.isFinite(v):coordinateArray(v));
function validObject(r){
 if(!r||!id(r.id)||!kinds.includes(r.kind)||r.activationEligible!==false||!Array.isArray(r.districtIds)||!r.districtIds.every(id))return false;
 if(r.status==='ambiguous-owner-geometry-or-district')return exact(r,['id','kind','status','districtIds','sourceOwners','activationEligible','conflictDigest'])&&sha(r.conflictDigest)&&Array.isArray(r.sourceOwners)&&r.sourceOwners.every(id);
 if(r.status!=='source-record'||!exact(r,['id','kind','category','districtIds','geometry','geometryRevision','claims','status','activationEligible','operatingStatus','formalRights','actualCapacity','recordDigest'])||
   r.operatingStatus!==null||r.formalRights!==null||r.actualCapacity!==null||!id(r.category)||!sha(r.recordDigest)||!Array.isArray(r.claims)||!r.claims.length||
   r.claims.some(c=>!exact(c,['owner','sourceCommit','scope','sourceRevision','evidenceStatus','districtCoverage'])||
     !id(c.owner)||typeof c.scope!=='string'||typeof c.sourceCommit!=='string'||typeof c.sourceRevision!=='string'||!id(c.evidenceStatus)||!id(c.districtCoverage)))return false;
 if(r.geometry===null?r.geometryRevision!==null:!exact(r.geometry,['type','frame','coordinates'])||
   !['Point','LineString','Rectangle','Polygon','MultiPolygon'].includes(r.geometry.type)||!['world-units','XL-KM-SE-1'].includes(r.geometry.frame)||
   !coordinateArray(r.geometry.coordinates)||hash(r.geometry)!==r.geometryRevision)return false;
 const {recordDigest,claims,...semantic}=r;
 return hash({...semantic,claims:claims.map(({sourceCommit,sourceRevision,...c})=>c)})===recordDigest;
}
function makePages(directory,districtId,kind,rows){
 const pages=[];
 for(let offset=0;offset<rows.length;offset+=PAGE){
  const records=rows.slice(offset,offset+PAGE),p=put(directory,{schema:'xl-map-02-public-district-page-v1',districtId,kind,offset,records});
  pages.push({...p,offset,count:records.length});
 }
 return {count:rows.length,pages};
}
// Builds once from the original verified full registry, not from guessed
// source data. Independent district page bytes contain only original ordered
// ref records: no global revision/provenance fields that would churn unchanged
// district content. Complete full-object buckets preserve exact original
// response fields, including owner source commit and conflict evidence.
export function exportPublicRegistryArchive({directory,registry}={}){
 directory=root(directory);
 if(!registry||['pin','summary','compareIndex','readDistrictPin','readDistrict','readObject'].some(k=>typeof registry[k]!=='function'))fail('Verified source registry required');
 const pin=registry.pin(),summary=registry.summary(pin),index=registry.compareIndex();
 if(!safePin(pin)||summary?.registryDigest!==pin.registryDigest||summary.districtCount!==296||index.districtPins.length!==296||
  index.records.length!==summary.objectCount+summary.conflictCount)fail('Incomplete source registry');
 const districts=[],objectBuckets=new Map(),seen=new Set();let districtRefs=0;
 for(const {districtId,districtDigest} of index.districtPins){
   const original=registry.readDistrictPin({...pin,districtId});if(!original||original.districtDigest!==districtDigest)fail('Registry district pin mismatch');
   const refs=[];
   for(let offset=0;;offset+=PAGE){
     const page=registry.readDistrict({...pin,districtId,offset,limit:PAGE});
     if(!page||page.total!==original.recordCount||page.districtDigest!==districtDigest||page.offset!==offset||page.records.some(r=>!validRef(r)))fail('Invalid source district page');
     refs.push(...page.records);if(page.nextOffset===null)break;if(page.nextOffset!==offset+PAGE)fail('Incomplete source page');
   }
   if(refs.length!==original.recordCount||hash({districtId,records:refs})!==districtDigest)fail('Incomplete source district digest');
   districtRefs+=refs.length;
   const groups={all:makePages(directory,districtId,null,refs)};
   for(const kind of kinds){const rows=refs.filter(r=>r.kind===kind);if(rows.length)groups[kind]=makePages(directory,districtId,kind,rows)}
   districts.push({districtId,districtDigest,recordCount:refs.length,groups});
 }
 for(const ref of index.records){
   const k=key(ref.kind,ref.id);if(seen.has(k))fail('Duplicate registry object');seen.add(k);
   const row=registry.readObject({...pin,kind:ref.kind,id:ref.id});
   if(!validObject(row)||row.id!==ref.id||row.kind!==ref.kind||row.status!==ref.status||row.activationEligible!==false||
     row.status==='source-record'&&row.recordDigest!==ref.recordDigest||!same(row.districtIds,ref.districtIds))fail('Incomplete source object');
   const bucket=bucketFor(row.id),list=objectBuckets.get(bucket)??[];list.push(row);objectBuckets.set(bucket,list);
 }
 const buckets=[...objectBuckets.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([bucket,records])=>({bucket,count:records.length,...put(directory,{schema:'xl-map-02-public-object-bucket-v1',bucket,records})}));
 const archive={schema:'xl-map-02-public-registry-archive-v1',pin,summary,districtCount:296,districtRefs,objectCount:index.records.length,
   pageSize:PAGE,districts,buckets,activationEligible:false,formalCompleteness:false};
 if(!same(registry.pin(),pin))fail('Source registry version changed during export');
 const result=put(directory,archive,MAX_MANIFEST_BYTES);
 return {archiveDigest:result.digest,manifestBytes:result.bytes,objectCount:archive.objectCount,districtRefs,activationEligible:false};
}
function countGroup(g){
 if(!g||!Number.isSafeInteger(g.count)||g.count<0||!Array.isArray(g.pages)||g.pages.length!==Math.ceil(g.count/PAGE))fail('Invalid archived district pages');
 let offset=0;for(const p of g.pages){
  if(!sha(p.digest)||!Number.isSafeInteger(p.bytes)||p.bytes<1||p.bytes>MAX_BLOB_BYTES||p.offset!==offset||p.count!==Math.min(PAGE,g.count-offset))fail('Invalid page manifest');
  offset+=p.count;
 }
 if(offset!==g.count)fail('Missing archive page');
}
export function openPublicRegistryArchive({directory,expectedArchiveDigest,maxCachedBlobs=8,maxCachedBytes=8*1024*1024}={}){
 directory=root(directory);
 if(!Number.isSafeInteger(maxCachedBlobs)||maxCachedBlobs<0||maxCachedBlobs>128||!Number.isSafeInteger(maxCachedBytes)||maxCachedBytes<0||maxCachedBytes>64*1024*1024)fail('Invalid archive cache bounds');
 const {value:m,bytes:manifestBytes}=verified(directory,expectedArchiveDigest,MAX_MANIFEST_BYTES);
 if(m?.schema!=='xl-map-02-public-registry-archive-v1'||!safePin(m.pin)||m.summary?.registryDigest!==m.pin.registryDigest||
  m.summary.districtCount!==296||m.districtCount!==296||m.pageSize!==PAGE||m.activationEligible!==false||m.formalCompleteness!==false||
  m.objectCount!==m.summary.objectCount+m.summary.conflictCount||!Array.isArray(m.districts)||!Array.isArray(m.buckets)||m.districts.length!==296)fail('Wrong archive source scope');
 const districts=new Map(),buckets=new Map();let refs=0,objects=0;
 for(const d of m.districts){
   if(!id(d.districtId)||!sha(d.districtDigest)||districts.has(d.districtId)||!d.groups?.all||d.groups.all.count!==d.recordCount)fail('Bad district metadata');
   countGroup(d.groups.all);
   let grouped=0;for(const [kind,g] of Object.entries(d.groups)){if(kind==='all')continue;if(!kinds.includes(kind))fail('Unknown archive record kind');countGroup(g);grouped+=g.count}
   if(grouped!==d.recordCount)fail('Incomplete district page groups');
   refs+=d.recordCount;districts.set(d.districtId,d);
 }
 for(const b of m.buckets){
   if(!/^[a-f0-9]{2}$/.test(b.bucket)||buckets.has(b.bucket)||!sha(b.digest)||!Number.isSafeInteger(b.count)||b.count<1||
     !Number.isSafeInteger(b.bytes)||b.bytes<1||b.bytes>MAX_BLOB_BYTES)fail('Bad object bucket metadata');
   objects+=b.count;buckets.set(b.bucket,b);
 }
 if(refs!==m.districtRefs||objects!==m.objectCount)fail('Incomplete archive manifest');
 const cache=new Map(),checkedBuckets=new WeakSet();let cacheBytes=0,blobReads=0,readBytes=0,hits=0,misses=0,corruptReads=0,batchCalls=0,batchObjects=0;
 function load(ref){
   const hit=cache.get(ref.digest);if(hit){cache.delete(ref.digest);cache.set(ref.digest,hit);hits++;return hit.value;}
   misses++;const result=verified(directory,ref.digest,MAX_BLOB_BYTES);blobReads++;readBytes+=result.bytes;
   if(result.bytes!==ref.bytes)fail('Archive blob byte count mismatch');
   if(maxCachedBlobs&&result.bytes<=maxCachedBytes){
     while(cache.size&&(cache.size>=maxCachedBlobs||cacheBytes+result.bytes>maxCachedBytes)){const k=cache.keys().next().value;cacheBytes-=cache.get(k).bytes;cache.delete(k)}
     cache.set(ref.digest,result);cacheBytes+=result.bytes;
   }
   return result.value;
 }
 const match=q=>q?.world===m.pin.world&&q.revision===m.pin.revision&&q.manifestDigest===m.pin.manifestDigest&&q.registryDigest===m.pin.registryDigest;
 const safe=fn=>{try{return fn()}catch{corruptReads++;return null}};
 function pageRows(group,district,kind,offset,limit){
   const rows=[],end=Math.min(offset+limit,group.count);
   for(let start=Math.floor(offset/PAGE)*PAGE;start<end;start+=PAGE){
     const ref=group.pages[start/PAGE],page=load(ref);
     if(page?.schema!=='xl-map-02-public-district-page-v1'||page.districtId!==district||page.kind!==kind||page.offset!==ref.offset||
       !Array.isArray(page.records)||page.records.length!==ref.count||page.records.some(r=>!validRef(r)||kind!==null&&r.kind!==kind))fail('Wrong archive page scope');
     rows.push(...page.records.slice(Math.max(0,offset-start),Math.min(ref.count,end-start)));
   }
   if(rows.length!==end-offset)fail('Incomplete archive page response');return rows;
 }
 function loadBucket(ref){
   const b=load(ref);
   if(!checkedBuckets.has(b)){
     if(b?.schema!=='xl-map-02-public-object-bucket-v1'||b.bucket!==ref.bucket||!Array.isArray(b.records)||b.records.length!==ref.count||
       b.records.some(r=>!validObject(r)||bucketFor(r.id)!==ref.bucket))fail('Wrong archive object bucket');
     checkedBuckets.add(b);
   }
   return b;
 }
 function recordsFor(sourceId){
   const ref=buckets.get(bucketFor(sourceId));if(!ref)return [];
   const b=loadBucket(ref);
   const rows=b.records.filter(r=>r.id===sourceId);if(new Set(rows.map(r=>r.kind)).size!==rows.length)fail('Ambiguous duplicate object bucket key');return rows;
 }
 return Object.freeze({
   pin:()=>structuredClone(m.pin),
   summary:q=>match(q)?structuredClone(m.summary):null,
   readDistrictPin(q){const d=districts.get(q?.districtId);return match(q)&&d&&(q.expectedDistrictDigest===undefined||q.expectedDistrictDigest===d.districtDigest)?
    {districtId:d.districtId,districtDigest:d.districtDigest,registryDigest:m.pin.registryDigest,recordCount:d.recordCount,activationEligible:false}:null},
   readDistrict(q){
     const d=districts.get(q?.districtId);if(!match(q)||!d||q.kind!==undefined&&!kinds.includes(q.kind)||q.expectedDistrictDigest!==undefined&&q.expectedDistrictDigest!==d.districtDigest)return null;
     const group=d.groups[q.kind??'all']??{count:0,pages:[]},offset=q.offset??0,limit=q.limit??100;
     if(!Number.isSafeInteger(offset)||offset<0||offset>group.count||!Number.isSafeInteger(limit)||limit<1||limit>PAGE)return null;
     return safe(()=>({scope:'candidate-public-source-only',districtId:d.districtId,registryDigest:m.pin.registryDigest,districtDigest:d.districtDigest,total:group.count,offset,limit,
       records:structuredClone(pageRows(group,d.districtId,q.kind??null,offset,limit)),nextOffset:offset+limit<group.count?offset+limit:null,activationEligible:false}));
   },
   readObject(q){if(!match(q)||!id(q.id)||!kinds.includes(q.kind))return null;
     return safe(()=>{const r=recordsFor(q.id).find(r=>r.kind===q.kind);return r&&(q.expectedRecordDigest===undefined||r.recordDigest===q.expectedRecordDigest)?structuredClone(r):null})},
   // Exact bounded request-local batch; callers must have verified every
   // reference and object permission. Internal only: no new HTTP bulk route.
   // Iterate buckets once, preserve source query order and all-or-nothing
   // semantics, do not pin/expand the process LRU or retain unrequested rows.
   readObjects(q){
     if(!match(q)||!Array.isArray(q.references)||q.references.length>100||
       q.references.some(r=>!exact(r,['kind','id','expectedRecordDigest'])||!id(r.id)||!kinds.includes(r.kind)||!sha(r.expectedRecordDigest))||
       new Set(q.references.map(r=>key(r.kind,r.id))).size!==q.references.length)return null;
     return safe(()=>{
       batchCalls++;batchObjects+=q.references.length;
       const groups=new Map(),out=new Array(q.references.length);
       for(const [i,r] of q.references.entries()){
         const bucket=bucketFor(r.id),rows=groups.get(bucket)??[];rows.push({i,r});groups.set(bucket,rows);
       }
       // Visit already-resident buckets first. Loading a cold bucket before
       // visiting a warm one would evict a ref still needed by this page.
       // Stable sort of request-local groups leaves output order untouched.
       const order=[...groups.entries()].sort(([a],[b])=>Number(cache.has(buckets.get(b)?.digest))-Number(cache.has(buckets.get(a)?.digest)));
       for(const [bucket,rows] of order){
         const ref=buckets.get(bucket);if(!ref)return null;
         const b=loadBucket(ref),wanted=new Map(rows.map(({i,r})=>[key(r.kind,r.id),{i,r}]));
         for(const record of b.records){
           const hit=wanted.get(key(record.kind,record.id));if(!hit)continue;
           if(out[hit.i]!==undefined||record.recordDigest!==hit.r.expectedRecordDigest)return null;
           out[hit.i]=structuredClone(record);
         }
         if(rows.some(({i})=>out[i]===undefined))return null;
       }
       return out;
     });
   },
   inspectId(q){if(!match(q)||!id(q.id))return null;
     return safe(()=>{const rows=recordsFor(q.id);if(!rows.length)return null;
       const types=rows.map(r=>r.kind).sort(),districtIds=[...new Set(rows.flatMap(r=>r.districtIds))].sort();
       return {id:q.id,kinds:types,districtIds,status:types.length>1?'ambiguous-kind':'single-kind',activationEligible:false}})},
   // Internal archive content-reference comparison; not a general public
   // object bulk export. District refs can be physically reused across versions.
   districtPagePins:q=>match(q)?m.districts.map(({districtId,districtDigest,groups})=>({districtId,districtDigest,
     groups:Object.fromEntries(Object.entries(groups).map(([kind,g])=>[kind,g.pages.map(p=>p.digest)]))})):null,
   stats:()=>({archiveDigest:expectedArchiveDigest,manifestBytes,districtCount:districts.size,objectCount:m.objectCount,districtRefs:m.districtRefs,
    cachedBlobs:cache.size,cachedBytes:cacheBytes,blobReads,readBytes,hits,misses,corruptReads,batchCalls,batchObjects})
 });
}

// Explicit archive inspection for candidate lifecycle management. Ordinary
// request readers never enumerate all blob references/records.
export function inspectPublicRegistryArchiveReferences({directory,expectedArchiveDigest}={}){
 directory=root(directory);
 const reader=openPublicRegistryArchive({directory,expectedArchiveDigest,maxCachedBlobs:0,maxCachedBytes:0});
 const {value:m}=verified(directory,expectedArchiveDigest,MAX_MANIFEST_BYTES),digests=new Set([expectedArchiveDigest]);
 for(const d of m.districts)for(const g of Object.values(d.groups))for(const p of g.pages)digests.add(p.digest);
 for(const b of m.buckets)digests.add(b.digest);
 return {archiveDigest:expectedArchiveDigest,pin:reader.pin(),objectCount:m.objectCount,districtRefs:m.districtRefs,
   digests:[...digests].sort(),activationEligible:false};
}
export function verifyPublicRegistryArchive({directory,expectedArchiveDigest}={}){
 directory=root(directory);
 const reader=openPublicRegistryArchive({directory,expectedArchiveDigest,maxCachedBlobs:0,maxCachedBytes:0});
 const {value:m}=verified(directory,expectedArchiveDigest,MAX_MANIFEST_BYTES),pin=reader.pin(),objects=new Map();
 // Full candidate verification occurs at lifecycle stage/switch, never per
 // request. Ensure each complete source object and district page agrees.
 for(const ref of m.buckets){
   const {value:b,bytes}=verified(directory,ref.digest,MAX_BLOB_BYTES);
   if(bytes!==ref.bytes||b?.schema!=='xl-map-02-public-object-bucket-v1'||b.bucket!==ref.bucket||!Array.isArray(b.records)||b.records.length!==ref.count)fail('Wrong archived object bucket');
   for(const r of b.records){
     const k=key(r.kind,r.id);if(!validObject(r)||bucketFor(r.id)!==ref.bucket||objects.has(k))fail('Invalid archived source object');
     const row=r.status==='source-record'?{kind:r.kind,id:r.id,status:r.status,geometryRevision:r.geometryRevision,recordDigest:r.recordDigest}:
        {kind:r.kind,id:r.id,status:r.status,conflictDigest:r.conflictDigest};
     objects.set(k,{row,districts:new Set(r.districtIds)});
   }
 }
 if(objects.size!==m.objectCount)fail('Incomplete archived source object count');
 let refs=0;
 for(const d of m.districts){
   const q={...pin,districtId:d.districtId,expectedDistrictDigest:d.districtDigest},all=[];
   const readAll=kind=>{
     const rows=[];for(let offset=0;;){const p=reader.readDistrict({...q,...(kind?{kind}:{}),offset,limit:PAGE});
       if(!p)fail('Broken archived source page');rows.push(...p.records);if(p.nextOffset===null)break;offset=p.nextOffset}
     return rows;
   };
   all.push(...readAll(null));
   if(all.length!==d.recordCount||hash({districtId:d.districtId,records:all})!==d.districtDigest)fail('Wrong full district content digest');
   for(const row of all){const object=objects.get(key(row.kind,row.id));if(!object||!same(row,object.row)||!object.districts.delete(d.districtId))fail('Archived district/object reference mismatch')}
   for(const kind of Object.keys(d.groups).filter(x=>x!=='all')){
     const grouped=readAll(kind);if(!same(grouped,all.filter(r=>r.kind===kind)))fail('Archived kind page inconsistent');
   }
   refs+=all.length;
 }
 if(refs!==m.districtRefs||[...objects.values()].some(o=>o.districts.size))fail('Missing archived district references');
 return {...inspectPublicRegistryArchiveReferences({directory,expectedArchiveDigest}),fullyVerified:true,activationEligible:false};
}
