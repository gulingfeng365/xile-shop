import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {territories} from '../../site/city2d-territories.js';
import catalogue from '../society/housing-supply/housing-supply-catalogue.json' with {type:'json'};
const fixture=process.env.XL_MAP_A_BATCH_ARCHIVE;
const key=r=>r.kind+'\0'+r.id;
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const now=()=>performance.now();
test('actual original national listing public building and entrance references, exact local scheduling hint and checked reads',{skip:!fixture},()=>{
 const {directory,archiveDigest}=JSON.parse(fixture),open=()=>openPublicRegistryArchive({directory,expectedArchiveDigest:archiveDigest,maxCachedBlobs:8,maxCachedBytes:8*1024*1024});
 const start=now(),prep=open(),pin=prep.pin(),ids=new Set(catalogue.cities.flatMap(c=>c.listings.map(l=>'road-'+l[1]))),refs=[];
 for(const {id:districtId} of territories.filter(x=>x.tier==='district'))for(const kind of ['building','public-entrance']){
   const q={...pin,districtId,kind},meta=prep.readDistrictKindPin(q);assert.ok(meta);
   for(let offset=0;;){const page=prep.readDistrict({...q,offset,limit:200,expectedDistrictDigest:meta.districtDigest});assert.ok(page);
     for(const r of page.records)if(ids.has(r.id)){assert.ok(r.status==='source-record');refs.push({kind,id:r.id,expectedRecordDigest:r.recordDigest})}
     if(page.nextOffset===null)break;offset=page.nextOffset}
 }
 assert.equal(ids.size,1890);assert.equal(refs.length,3780);assert.equal(new Set(refs.map(key)).size,refs.length);
 const preparation={ms:now()-start,stats:prep.stats()},planReader=open(),before=planReader.stats(),planStart=now();
 const plan=planReader.planExactReferenceBatches({...pin,references:refs}),planningMs=now()-planStart;
 assert.ok(plan.every(b=>b.length>0&&b.length<=100));assert.equal(plan.flat().length,refs.length);
 const wanted=new Map(refs.map(r=>[key(r),r.expectedRecordDigest]));for(const r of plan.flat()){assert.ok(wanted.get(key(r))===r.expectedRecordDigest);wanted.delete(key(r))}assert.equal(wanted.size,0);
 assert.deepEqual(planReader.stats(),before);assert.deepEqual(planReader.planExactReferenceBatches({...pin,references:refs}),plan);
 assert.ok(plan[0][0]!==refs[0]);assert.deepEqual(planReader.planExactReferenceBatches({...pin,references:[]}),[]);
 for(const references of [[refs[0],refs[0]],[{...refs[0],owner:'unauthorized'}],[{...refs[0],expectedRecordDigest:'unknown'}],Array(4097).fill(refs[0])])assert.equal(planReader.planExactReferenceBatches({...pin,references}),null);
 assert.equal(planReader.planExactReferenceBatches({...pin,registryDigest:'0'.repeat(64),references:refs}),null);
 const bad={...refs[0],expectedRecordDigest:'0'.repeat(64)},badPlan=planReader.planExactReferenceBatches({...pin,references:[bad]});assert.ok(badPlan);
 assert.equal(planReader.readObjects({...pin,references:badPlan[0]}),null); // scheduling isn't evidence
 const naive=[];for(let i=0;i<refs.length;i+=100)naive.push(refs.slice(i,i+100));
 const execute=batches=>{const r=open(),begin=now(),byKey=new Map();let peakRSS=process.memoryUsage().rss;
   for(const references of batches){const records=r.readObjects({...pin,references});assert.ok(records&&records.length===references.length);
     for(let i=0;i<records.length;i++){const record=records[i],ref=references[i];assert.ok(key(record)===key(ref)&&record.recordDigest===ref.expectedRecordDigest);assert.ok(!byKey.has(key(ref)));byKey.set(key(ref),digest(record))}
     peakRSS=Math.max(peakRSS,process.memoryUsage().rss)}
   return {batches:batches.length,ms:now()-begin,processSampledPeakRSS:peakRSS,stats:r.stats(),contentDigest:digest(refs.map(ref=>byKey.get(key(ref))))}};
 const a=execute(naive),b=execute(plan);assert.equal(a.contentDigest,b.contentDigest);assert.equal(a.stats.batchObjects,3780);assert.equal(b.stats.batchObjects,3780);
 assert.ok(b.stats.blobReads<=a.stats.blobReads);assert.ok(b.stats.readBytes<=a.stats.readBytes);
 console.log(JSON.stringify({scope:'same national 3780 original public references; prewarm preparation shared; sampled RSS single process, not independent peak',preparation,planningMs,naive:a,planned:b}));
});
