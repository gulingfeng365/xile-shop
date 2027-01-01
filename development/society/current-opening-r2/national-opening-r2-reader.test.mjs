import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {currentOpeningPin as P,nationalOpeningReadAuthority as A,createNationalOpeningOwnerReader} from './national-opening-r2-reader.mjs';
const dir=process.env.XILE_OPENING_FIXTURE_DIR;
const hash=b=>createHash('sha256').update(b).digest('hex');
let closure=null,parts=new Map();
if(dir){
 const m=JSON.parse(readFileSync(path.join(dir,'manifest.json')));
 const entries=m.entries.map(e=>{
  if(e.bytes<=4194304)return {district:e.district,sha:e.sha,bytes:e.bytes,parts:[{key:P.prefix+e.sha+'.gz',sha:e.sha,bytes:e.bytes}]};
  const b=readFileSync(path.join(dir,e.sha+'.gz')),p=[];
  for(const chunk of [b.subarray(0,4194304),b.subarray(4194304)]){
   const sha=hash(chunk),key=P.prefix+sha+'.part';parts.set(key,chunk);p.push({key,sha,bytes:chunk.length});
  }
  return {district:e.district,sha:e.sha,bytes:e.bytes,parts:p};
 });
 const body={kind:'national-current-model-storage-closure-v1',plannerHash:P.plannerHash,modelManifestHash:P.manifestHash,modelManifestKey:P.prefix+'manifest.json',complete:true,verifiedLogicalObjects:296,verifiedPhysicalObjects:297,entries};
 closure={...body,closureHash:hash(JSON.stringify(body))};
}
const sealPin=closure?{manifestHash:P.manifestHash,closureHash:closure.closureHash}:{manifestHash:P.manifestHash,closureHash:'a'.repeat(64)};
const request=new Request('https://xn--fjqs1p.shop/api/world/world63/society?feed=national-statistics&section=economy',{headers:{'X-Xile-Map-Mode':'national-63','sec-fetch-site':'same-origin'}});
const h={ok:true,source:'formal-committed-processed-clock-v1',epochId:P.anchor[0],epochAt:P.anchor[1],worldVersion:P.anchor[2]+1,processedWorldMs:P.anchor[3]+1000,
 clockRevision:3,authoritativeWorldMs:P.anchor[3]+1000,lagMs:0,paused:false,maxActualEventWorldMs:P.anchor[3]+1000,authorizesPay:false,clockWrites:0,writes:0};
const report={ok:true,schema:'world63-statistics-v1',section:'economy',readOnly:true,asOf:{version:h.worldVersion,worldMs:h.processedWorldMs,elapsedMs:h.processedWorldMs-h.epochAt,paused:h.paused}};
function fixture({seal=sealPin,actor='owner',tamperManifest=false,tamperDistrict=false,changed=false}={}){
 const reads=[];let headReads=0;
 const reader=createNationalOpeningOwnerReader({confirmedRemoteSeal:seal,authorize:async()=>actor,readProcessedHead:async()=>({ ...h, worldVersion:changed&&++headReads>=2?h.worldVersion+1:h.worldVersion})},A);
 const env={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',XILE_OWNER_UID:'owner',XILE_CURRENT_LIFE_R2:{async get(key){
  reads.push(key);assert.ok(dir);assert.ok(key.startsWith(P.prefix));
  let b=key.endsWith('storage-closure.json')?Buffer.from(JSON.stringify(closure)):parts.get(key)||readFileSync(path.join(dir,key.slice(P.prefix.length)));
  if(tamperManifest&&key.endsWith('manifest.json'))b=Buffer.from(JSON.stringify({...JSON.parse(b),complete:false}));
  if(tamperDistrict&&!key.endsWith('.json')){b=Buffer.from(b);b[0]^=1}
  return {size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
 }}};
 return {reader,env,reads};
}
test('unconfirmed remote seal and untrusted ordinary player never touch R2',async()=>{
 for(const f of [fixture({seal:null}),fixture({actor:'ordinary'})]){
  assert.equal(await f.reader.forStatistics({request,env:f.env,actor:'owner',report}),null);assert.equal(f.reads.length,0);
 }
 assert.throws(()=>createNationalOpeningOwnerReader({},Symbol()));
});
test('exact locally sealed 25M/296 manifest: two reads national; three/four reads requested district including hash verification',{skip:!dir},async()=>{
 const f=fixture();
 const v=await f.reader.forStatistics({request,env:f.env,actor:'owner',report});
 assert.equal(v.ok,true);assert.equal(v.modelOnly,true);assert.equal(v.staticOpening,true);assert.equal(v.national.population,25000000);
 assert.equal(v.actual.assets,null);assert.equal(v.actual.streetVisibleCount,null);assert.equal(v.observedCurrent.baselineLagMs,1000);
 assert.equal(v.coverage.districts,296);assert.equal(f.reads.length,2);assert.equal(v.district,null);
 const m=JSON.parse(readFileSync(path.join(dir,'manifest.json')));
 for(const e of [m.entries[0],m.entries.reduce((a,b)=>a.bytes>b.bytes?a:b)]){
  const before=f.reads.length;
  const x=await f.reader.forStatistics({request,env:f.env,actor:'owner',report,selectedDistrict:e.district});
  assert.equal(x?.district.population,e.people);assert.equal(x.district.households,e.households);
  assert.equal(x.coverage.requestedDistrictHashVerified,true);assert.equal(f.reads.length-before,e.bytes>4194304?4:3);
  assert.equal(x.district.fields,undefined);assert.equal(x.district.partitions,undefined);assert.equal(x.district.partitionPhaseDigest,undefined);
 }
});
test('wrong/incomplete manifest, changed head, corrupt district all fail closed; no full archive scan',{skip:!dir},async()=>{
 const m=JSON.parse(readFileSync(path.join(dir,'manifest.json')));
 for(const f of [fixture({tamperManifest:true}),fixture({changed:true}),fixture({tamperDistrict:true})]){
  assert.equal(await f.reader.forStatistics({request,env:f.env,actor:'owner',report,selectedDistrict:m.entries[0].district}),null);
  assert.ok(f.reads.length<=4);
 }
 const f=fixture();
 assert.equal(await f.reader.forStatistics({request,env:f.env,actor:'owner',report,selectedDistrict:'YD-NOT-A-DISTRICT'}),null);
 assert.equal(f.reads.length,2);
 assert.equal(await f.reader.forStatistics({request,env:f.env,actor:'owner',report:{...report,asOf:{...report.asOf,version:1}}}),null);
});
