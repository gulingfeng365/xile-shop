import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import {createHash} from 'node:crypto';
const {Miniflare}=await import(process.env.MINIFLARE_ENTRY??'miniflare'),release=resolve(process.env.RELEASE_BUNDLE),model=process.env.MODEL_FIXTURE,openingDir=process.env.OPENING_FIXTURE,full=process.env.FULL_QUEUE==='1';
const mraw=await readFile(openingDir+'/manifest.json'),m=JSON.parse(mraw),closureRaw=await readFile(process.env.OPENING_CLOSURE),closure=JSON.parse(closureRaw),catRaw=await readFile(model+'/inputs/catalogue.json'),cat=JSON.parse(catRaw),releaseMeta=JSON.parse(await readFile(join(release,'release-manifest.json')));
const sha=b=>createHash('sha256').update(b).digest('hex'),pause=ms=>new Promise(r=>setTimeout(r,ms));
assert.equal(sha(closureRaw),'e8907f2286f52b6a29573ed8076097afbed2ecbf49e6940b885bb5bde403013d');
const modules=await Promise.all(releaseMeta.artifacts.map(async a=>{const contents=await readFile(join(release,a.name),'utf8');assert.equal(sha(contents),a.sha256);return {type:'ESModule',path:join(release,a.name),contents}}));
const qname='xile-national-current-phase-wide-v1-1h',limitOne=process.env.LIMIT_ONE==='1',target=m.anchor[3]+3600000;
const clock=`let paused=false;export default {async fetch(req){if(new URL(req.url).pathname==='/fixture-pause'&&req.method==='POST'){paused=true;return Response.json({paused})}return Response.json({protocol:'world63-dual-phase-v1',worldMs:${target},motionMs:123456,revision:paused?5:4,rate:paused?0:1.5,paused})}}`;
// Test-only wrapper delegates exact built queue entry and logs bounded
// invocation evidence in a physically separate emulator bucket.
const wrapper=`import exact from './current-phase-worker-entry.mjs';export default {fetch:exact.fetch,async queue(batch,e,ctx){const at=Date.now();
 const env=${limitOne}?{...e,WORLD63_CURRENT_PHASE_TASKS:{send(body,options){if(body.op==='dispatch'&&body.offset>0)return Promise.resolve();return e.WORLD63_CURRENT_PHASE_TASKS.send(body,options)},sendBatch(items){return e.WORLD63_CURRENT_PHASE_TASKS.sendBatch(items.filter(x=>x.body.district===${JSON.stringify(m.entries[0].district)}))}}}:e;
 try{await exact.queue(batch,env,ctx)}finally{await e.TIMING.put(crypto.randomUUID(),JSON.stringify({op:batch.messages[0]?.body?.op,durationMs:Date.now()-at}))}}}`;

const bindings={WORLD63_CURRENT_PHASE_MODE:'owner-approved-current-activity-v3',WORLD63_CURRENT_PHASE_MANIFEST_HASH:m.manifestHash,WORLD63_CURRENT_PHASE_CLOSURE_HASH:closure.closureHash,WORLD63_CURRENT_PHASE_SOURCE_ROOT:m.sourceRoot,WORLD63_CURRENT_PHASE_EXPIRES_REAL_MS:'1999999999999',WORLD63_CURRENT_PHASE_THROUGH_WORLD_MS:String(target),WORLD63_CURRENT_PHASE_QUEUE_MODE:'dedicated-v1',WORLD63_CURRENT_PHASE_QUEUE_NAME:qname};
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
 {name:'phase',compatibilityDate:'2025-04-01',modulesRoot:release,modules:[{type:'ESModule',path:join(release,'fixture-queue-entry.mjs'),contents:wrapper},...modules],serviceBindings:{WORLD_CLOCK:'clock'},r2Buckets:{XILE_CURRENT_LIFE_R2:'isolated-current-bucket',WORLD63_NATIONAL_LIFE_INPUTS:'isolated-source-bucket',TIMING:'timing-fixture'},bindings,queueProducers:{WORLD63_CURRENT_PHASE_TASKS:qname},queueConsumers:{[qname]:{maxBatchSize:1,maxBatchTimeout:0,maxRetries:3,retryDelay:1}}},
 {name:'clock',compatibilityDate:'2025-04-01',modules:true,script:clock}
]});
try{
 const current=await mf.getR2Bucket('XILE_CURRENT_LIFE_R2','phase'),source=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_INPUTS','phase'),timing=await mf.getR2Bucket('TIMING','phase');
 const root='national-life-inputs/'+m.sourceRoot+'/',prefix=closure.modelManifestKey.slice(0,-'manifest.json'.length),entries=full?m.entries:m.entries.slice(0,limitOne?1:16);
 await source.put(root+'catalogue.json',catRaw);await current.put(prefix+'manifest.json',mraw);await current.put(prefix+'storage-closure.json',closureRaw);
 for(let i=0;i<entries.length;i+=8)await Promise.all(entries.slice(i,i+8).map(async e=>{const raw=await readFile(openingDir+'/'+e.sha+'.gz');const sourceRaw=await readFile(model+'/inputs/districts/'+e.district+'.json');assert.equal(sha(sourceRaw),cat.rows.find(r=>r.district===e.district).digest);await source.put(root+'districts/'+e.district+'.json',sourceRaw);
  let off=0;for(const p of closure.entries.find(x=>x.district===e.district).parts){const b=raw.subarray(off,off+p.bytes);assert.equal(sha(b),p.sha);await current.put(p.key,b);off+=p.bytes}}));
 const queue=await mf.getQueueProducer('WORLD63_CURRENT_PHASE_TASKS','phase'),start=Date.now();
 await queue.send({op:'start'});console.log(JSON.stringify({initialMessages:1,seededDistricts:entries.length,full,limitOne,target}));
 let latest=0,seen=0,status=null,national=null,deadline=start+(full?1800000:180000);
 // Local test observes real R2 output; production does not expose this polling endpoint.
 while(Date.now()<deadline){
  const s=await current.get(releaseMeta.outputPrefix+'control/run.json');if(s)status=JSON.parse(await s.text());
  if(full){const n=await current.get(releaseMeta.outputPrefix+'seals/national-head.json');if(n){national=JSON.parse(await n.text());break}}
  else{const l=await current.list({prefix:releaseMeta.outputPrefix,limit:1000});if((limitOne&&Object.keys(status?.done??{}).length>=1)||(!limitOne&&l.objects.some(x=>x.key.endsWith('.phase')))){seen=l.objects.length;console.log('genuine output observed',seen,Object.keys(status?.done??{}).length);break}}
  const n=Object.keys(status?.done??{}).length;if(n>=latest+20){latest=n;console.log(JSON.stringify({completed:n,wallMs:Date.now()-start}))}
  await pause(1000);
 }
 if(full){
  assert.ok(national,'full queue current hour not sealed');assert.equal(national.target,target);assert.equal(national.sequence,1);
  const frame=await current.get(releaseMeta.outputPrefix+'seals/'+target+'/national/'+national.digest+'.json'),n=JSON.parse(await frame.text());
  assert.equal(n.population,25000000);assert.deepEqual(n.counts,[20425597,353571,1535857,805276,0,825976,241838,0,0,0,186071,625814]);assert.equal(n.districts.length,296);
  await pause(2000);const a=(await timing.list({limit:1000})).objects.length;await pause(3000);const b=(await timing.list({limit:1000})).objects.length;assert.equal(a,b,'cap caused additional events');
  const control=JSON.parse(await (await current.get(releaseMeta.outputPrefix+'control/run.json')).text());assert.equal(control.status,'sealed');assert.equal(control.lastThrough,target);
  console.log(JSON.stringify({full:true,actualWorkerdQueue:true,nationalHead:n.digest??national.digest,people:n.population,counts:n.counts,events:b,wallMs:Date.now()-start,terminalNoRepeat:true,formalWrites:0}));
 }else{
  assert.ok(seen>0,'no genuine first-lane queue phase');const ctl=await mf.getWorker('clock');console.log('freeze fixture clock');await ctl.fetch('https://clock.invalid/fixture-pause',{method:'POST'});
  // Allow queued in-flight tasks to drain under frozen authority.
  await pause(12000);const a=(await current.list({prefix:releaseMeta.outputPrefix,limit:1000})).objects.length;await pause(3000);const b=(await current.list({prefix:releaseMeta.outputPrefix,limit:1000})).objects.length;assert.equal(a,b,'frozen clock generated additional output');
  console.log(JSON.stringify({full:false,limitOne,actualWorkerdQueue:true,genuineCurrentOutput:true,actualDistrictCompleted:Object.keys(status?.done??{}).length,oneInitialMessage:true,outputObjects:b,wallMs:Date.now()-start,pauseStopsOutput:true,formalWrites:0}));
 }
 assert.equal(sha(new Uint8Array(await (await current.get(prefix+'manifest.json')).arrayBuffer())),sha(mraw));assert.equal(sha(new Uint8Array(await (await current.get(prefix+'storage-closure.json')).arrayBuffer())),sha(closureRaw));
}finally{await mf.dispose()}

