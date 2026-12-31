// Independently compare complete immutable A public-source archive snapshots.
// Verify every archived object/page through the existing owner verifier first,
// then check exact existing serialized records and district dependencies.
// Expected additions must be explicitly supplied from original owner evidence.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex'),validDigest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),key=x=>JSON.stringify([x.kind,x.id]);
const bytesEqual=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const readBlob=(root,digest,byteCount=null)=>{assert(validDigest(digest));const raw=readFileSync(join(root,digest+'.json'));assert.equal(sha(raw),digest);if(byteCount!==null)assert.equal(raw.length,byteCount);return JSON.parse(raw)};
const config=JSON.parse(readFileSync(process.argv[2],'utf8'));
const dir=config.aDirectory;if(!dir||!config.before?.directory||!config.after?.directory||!validDigest(config.before.digest)||!validDigest(config.after.digest)||!Array.isArray(config.expectedAdditions)||!config.expectedAdditions.length)throw Error('Exact archive owner directories, digests and known source additions required');
const a=await import(pathToFileURL(resolve(dir,'xl-map-02-a-registry-archive.mjs')).href);
const expected=new Map(config.expectedAdditions.map(x=>[key(x),x]));assert.equal(expected.size,config.expectedAdditions.length);
for(const [k,e] of expected){assert(typeof e.id==='string'&&typeof e.kind==='string'&&e.geometry&&Array.isArray(e.districtIds)&&e.districtIds.length&&e.owner&&e.scope&&e.sourceCommit,k)}
const open=x=>{const v=a.verifyPublicRegistryArchive({directory:x.directory,expectedArchiveDigest:x.digest});assert.equal(v.fullyVerified,true);const m=readBlob(x.directory,x.digest);const r=a.openPublicRegistryArchive({directory:x.directory,expectedArchiveDigest:x.digest,maxCachedBlobs:8,maxCachedBytes:4*1024*1024});return {v,m,r,dir:x.directory}};
const before=open(config.before),after=open(config.after);assert.equal(before.m.pin.world,after.m.pin.world);assert.equal(before.m.pin.revision,after.m.pin.revision);assert.equal(before.m.pin.manifestDigest,after.m.pin.manifestDigest);
assert.notEqual(before.m.pin.registryDigest,after.m.pin.registryDigest);assert.equal(after.m.objectCount-before.m.objectCount,expected.size);
const bm=new Map(before.m.buckets.map(x=>[x.bucket,x])),am=new Map(after.m.buckets.map(x=>[x.bucket,x])),found=new Map();let unchangedRecords=0,unchangedBuckets=0,changedBuckets=0;const changedBucketKeys=[];
for(const bucket of new Set([...bm.keys(),...am.keys()])){
 const old=bm.get(bucket),now=am.get(bucket);assert(now,`Removed bucket ${bucket}`);
 if(old&&bytesEqual(old,now)){unchangedBuckets++;unchangedRecords+=old.count;continue}
 changedBuckets++;changedBucketKeys.push(bucket);
 const oldRecords=old?readBlob(before.dir,old.digest,old.bytes).records:[],newRecords=readBlob(after.dir,now.digest,now.bytes).records;
 const newByKey=new Map(newRecords.map(r=>[key(r),r]));assert.equal(newByKey.size,newRecords.length);
 for(const r of oldRecords){const k=key(r);assert(bytesEqual(r,newByKey.get(k)),`Changed or removed original object ${k}`);unchangedRecords++;newByKey.delete(k)}
 for(const [k,r] of newByKey){
  const e=expected.get(k);assert(e,`Unexpected new object ${k}`);assert(!found.has(k));assert.deepEqual(r.geometry,e.geometry);assert.deepEqual(r.districtIds,e.districtIds);
  assert.equal(r.status,'source-record');assert.equal(r.activationEligible,false);assert.equal(r.formalRights,null);assert.equal(r.operatingStatus,null);assert.equal(r.actualCapacity,null);assert(r.claims.some(c=>c.owner===e.owner&&c.scope===e.scope&&c.sourceCommit===e.sourceCommit&&c.sourceRevision===before.m.pin.revision),`Original claim mismatch ${k}`);
  found.set(k,r);
 }
}
assert.equal(unchangedRecords,before.m.objectCount);assert.equal(found.size,expected.size);
const affected=new Set([...found.values()].flatMap(r=>r.districtIds)),newDistricts=new Map(after.m.districts.map(d=>[d.districtId,d])),actualChanged=[];let unchangedDistricts=0,newRefs=0,oldChangedRefs=0;
const readAll=(a,id)=>{let offset=0,out=[];do{const p=a.r.readDistrict({...a.r.pin(),districtId:id,offset,limit:200});assert(p);out.push(...p.records);offset=p.nextOffset}while(offset!==null);return out};
for(const d of before.m.districts){
 const now=newDistricts.get(d.districtId);assert(now);
 if(!affected.has(d.districtId)){assert(bytesEqual(d,now),`Unrelated district/page metadata changed ${d.districtId}`);unchangedDistricts++;continue}
 assert(!bytesEqual(d,now));actualChanged.push(d.districtId);
 const orig=readAll(before,d.districtId),fresh=readAll(after,d.districtId),expectedHere=[...found.values()].filter(r=>r.districtIds.includes(d.districtId)),byKey=new Map(fresh.map(r=>[key(r),r]));
 assert.equal(orig.length,d.recordCount);assert.equal(fresh.length,now.recordCount);assert.equal(fresh.length-orig.length,expectedHere.length);
 // Existing ordered subsequence and exact reference bytes are preserved.
 const originalKeys=new Set(orig.map(key));assert.deepEqual(fresh.filter(r=>originalKeys.has(key(r))),orig);
 for(const r of orig){assert(bytesEqual(r,byKey.get(key(r))));byKey.delete(key(r));oldChangedRefs++}
 for(const r of expectedHere){const v=byKey.get(key(r));assert(v&&v.recordDigest===r.recordDigest&&v.geometryRevision===r.geometryRevision);byKey.delete(key(r));newRefs++}assert.equal(byKey.size,0);
 const kinds=new Set(expectedHere.map(r=>r.kind));for(const [kind,g] of Object.entries(d.groups))if(kind!=='all'&&!kinds.has(kind))assert(bytesEqual(g,now.groups[kind]),`Unrelated kind page changed ${d.districtId} ${kind}`);
}
assert.equal(actualChanged.length,affected.size);assert.equal(unchangedDistricts+actualChanged.length,296);assert.equal(after.m.districtRefs-before.m.districtRefs,newRefs);
// The exact comparison is always performed above. For restricted source
// cohorts never publish IDs, coordinates, per-object digests, bucket keys or
// source rows: the aggregate option returns only counts and a set digest.
// Inputs, failures and full source archives remain within the authorized local
// environment and must not be uploaded as a workaround to a denied disclosure.
const common={before:{archiveDigest:config.before.digest,pin:before.v.pin,objects:before.m.objectCount,refs:before.m.districtRefs},
 after:{archiveDigest:config.after.digest,pin:after.v.pin,objects:after.m.objectCount,refs:after.m.districtRefs},
 unchangedRecords,unchangedBuckets,changedBuckets,unchangedDistricts,oldChangedRefs,newRefs,oldAndNewFullArchiveVerified:true,formalNavigationVerified:false,formalRightsGranted:false,productionActivated:false};
if(config.aggregateOnly===true){
 const rows=[...found.values()].sort((a,b)=>key(a).localeCompare(key(b))),counts={},districtCounts={};
 for(const r of rows){counts[r.kind]=(counts[r.kind]??0)+1;for(const id of r.districtIds)districtCounts[id]=(districtCounts[id]??0)+1}
 console.log(JSON.stringify({schema:'h-public-source-immutable-append-aggregate-v1',...common,addedObjects:rows.length,changedDistrictCount:affected.size,
   addedKinds:counts,addedDistrictCounts:Object.entries(districtCounts).sort(([a],[b])=>a.localeCompare(b)).map(([districtId,count])=>({districtId,count})),
   addedRecordSetDigest:sha(JSON.stringify(rows)),detailedOutput:false}));
 }else{
 console.log(JSON.stringify({schema:'h-public-source-immutable-append-audit-v1',before:{archiveDigest:config.before.digest,pin:before.v.pin,objects:before.m.objectCount,refs:before.m.districtRefs},after:{archiveDigest:config.after.digest,pin:after.v.pin,objects:after.m.objectCount,refs:after.m.districtRefs},unchangedRecords,unchangedBuckets,changedBuckets,changedBucketKeys,unchangedDistricts,changedDistricts:actualChanged.sort(),oldChangedRefs,newRefs,additions:[...found.values()].map(r=>({id:r.id,kind:r.kind,districtIds:r.districtIds,recordDigest:r.recordDigest,geometryRevision:r.geometryRevision})),oldAndNewFullArchiveVerified:true,formalNavigationVerified:false,formalRightsGranted:false,productionActivated:false}));
}
