// CITY_NATIONAL=1 node services-national.mjs MAP EXPECTED_PIN [WORKERS [NEW_PROOF_DIR]]
// Prove a shop walk or the advertised train access at every residential
// building. No earlier exception file, inferred tenant, or radius credit.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {availableParallelism} from 'node:os';
import {metre,national} from '../../../site/city2d-grid.js';
import {readArtifact,encode,sha} from './artifact.mjs';
import {allServiceDistrict} from './services-final.mjs';
import {hydrography,retainedWorld} from './settlement-audit.mjs';

function merge(dest,row){
  for(const [k,n] of Object.entries(row)){
    assert.ok(Number.isFinite(n)&&n>=0,k);
    dest[k]=k.startsWith('max')?Math.max(dest[k]??0,n):(dest[k]??0)+n;
  }
  return dest;
}
export function verifyServiceCount({stats,rows},ref){
  const {housing:h,streets:r}=ref.summary;
  const total=merge(merge({},stats.local),stats.rural);
  assert.equal(total.homes,h.buildings,'missing residential doors '+ref.id);
  assert.equal(total.units,h.units,'missing residential units '+ref.id);
  assert.equal(stats.rural.places,r.ruralRoutes,'missing rural origin '+ref.id);
  assert.equal(stats.local.rail,r.shoppingDoors,'unverified local assignment '+ref.id);
  assert.equal(total.walk+total.rail+total.pending,total.homes);
  const ids=new Set();
  for(const row of rows){
    assert.equal(row.district,ref.id);
    for(const items of [row.walk,row.rail,row.transfers,row.pending])for(const [id] of items){
      assert.ok(!ids.has(id),'duplicate origin '+id);ids.add(id);
    }
  }
  assert.equal(ids.size,h.buildings);
  return total;
}
function scan(root,pin,ids,progress,proofDir){
  const artifact=readArtifact(root,pin),water=hydrography(),world=retainedWorld(artifact);
  const refs=new Map(artifact.manifest.districts.map(d=>[d.id,d]));
  return ids.map(id=>{
    const proof=allServiceDistrict(artifact.district(id),pin,water,world);
    const total=verifyServiceCount(proof,refs.get(id));
    const bytes=encode(proof.rows);
    const row={id,total,stats:proof.stats,exposure:proof.exposure,proofDigest:sha(bytes)};
    if(proofDir)writeFileSync(join(proofDir,id+'.json'),bytes,{flag:'wx'});
    if(total.pending)row.missing=proof.rows.flatMap(q=>q.pending);
    progress?.(id,total);
    return row;
  });
}
function split(root,pin,ids,progress,proofDir){
  return new Promise((resolve,reject)=>{
    let rows;
    const worker=new Worker(new URL(import.meta.url),{workerData:{task:'all-services',root,pin,ids,proofDir}});
    worker.on('message',m=>{if(m.rows)rows=m.rows;else progress?.(m.id,m.total)});
    worker.once('error',reject);
    worker.once('exit',code=>!code&&rows?resolve(rows):reject(Error('incomplete residential access audit')));
  });
}
export async function checkNationalServices(root,pin,{workers=1,progress,proofDir}={}){
  assert.ok(national&&metre===24&&Number.isSafeInteger(workers)&&workers>=1&&workers<=16);
  const {manifest}=readArtifact(root,pin);
  if(proofDir)mkdirSync(proofDir,{mode:0o700});
  const jobs=Array.from({length:workers},()=>({load:0,ids:[]}));
  for(const d of manifest.districts.toSorted((a,b)=>b.summary.housing.buildings-a.summary.housing.buildings)){
    const j=jobs.reduce((a,b)=>a.load<=b.load?a:b);
    j.ids.push(d.id);j.load+=d.summary.housing.buildings;
  }
  const districts=(workers===1?scan(root,pin,jobs[0].ids,progress,proofDir):
    (await Promise.all(jobs.map(j=>split(root,pin,j.ids,progress,proofDir)))).flat())
    .sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const stats={},exposure={};
  for(const d of districts){merge(stats,d.total);merge(exposure,d.exposure)}
  assert.deepEqual(districts.map(d=>d.id),manifest.districts.map(d=>d.id).sort());
  assert.equal(districts.length,296);
  assert.equal(stats.homes,manifest.summary.housing.buildings);
  assert.equal(stats.units,manifest.summary.housing.units);
  assert.equal(stats.rail+stats.walk+stats.pending,stats.homes);
  const maxM=Math.max(stats.maxWalkM,stats.maxEntryM,stats.maxExitM,stats.maxChangeM);
  assert.ok(maxM<=800);
  readArtifact(root,pin);
  return {pin,scope:'all-residential-doors',ok:stats.pending===0,capM:800,maxM,
    stats,exposure,districts,occupancy:null,writes:0};
}
if(!isMainThread&&workerData?.task==='all-services'){
  const {root,pin,ids,proofDir}=workerData;
  parentPort.postMessage({rows:scan(root,pin,ids,(id,total)=>parentPort.postMessage({id,total}),proofDir)});
}else if(import.meta.main){
  const [root,file,n,proofDir]=process.argv.slice(2);
  const workers=n===undefined?Math.min(2,availableParallelism()):Number(n);
  let count=0,homes=0,missing=0;
  const result=await checkNationalServices(root,JSON.parse(readFileSync(file)),{workers,proofDir,progress:(id,t)=>{
    count++;homes+=t.homes;missing+=t.pending;
    if(count===1||count%10===0||count===296||t.pending)
      console.error(count+'/296',id,'doors',homes,'pending',missing);
  }});
  console.log(JSON.stringify(result));
  if(!result.ok)process.exitCode=2;
}
