// Full actual Workerd queue self-continuation of one original national model day.
// No actual Cloudflare queue, Worker, clock, or R2 is created/modified.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {join} from 'node:path';import {pathToFileURL} from 'node:url';import {performance} from 'node:perf_hooks';
const build=process.env.NATIONAL_LIFE_BUILD,inputs=process.env.NATIONAL_LIFE_INPUT_DIR,pkg=process.env.MINIFLARE_PACKAGE;
test('one genuine full national model day follows exact Workerd queue continuation, then stops',{skip:!build||!inputs||!pkg,timeout:600000},async t=>{
 const {Miniflare}=await import(pathToFileURL(pkg)),manifest=JSON.parse(readFileSync(join(build,'manifest.json'))),catalogue=JSON.parse(readFileSync(join(build,'catalogue.json'))),root=manifest.root;
 const epochAt=1699804800000,epochId='national-initial-world.formal.v2',start=Math.ceil((epochAt+28800000)/86400000)*86400000-28800000,now=start+86400000+100,authoritative=now+10000;
 const owner=readFileSync(join(build,'national-life-official-owner.mjs'),'utf8'),model=readFileSync(join(build,'national-life.mjs'),'utf8'),path='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/progress';
 // Test-only timing bucket records reduced cursor and elapsed per genuine queue event.
 const entry="import owner from './national-life-official-owner.mjs';export default {fetch:owner.fetch,scheduled:owner.scheduled,async queue(batch,e,ctx){const start=Date.now(); await owner.queue(batch,e,ctx); const file=await e.WORLD63_NATIONAL_LIFE_ARCHIVE.get("+JSON.stringify(path)+");const p=file?JSON.parse(await file.text()):null;await e.TIMING.put(crypto.randomUUID(),JSON.stringify({durationMs:Date.now()-start,day:p?.day??0,offset:p?.offset??-1}));}};";
 const clock="export default {fetch(){return Response.json({worldMs:"+authoritative+",motionMs:"+authoritative+",revision:2,paused:false,rate:1.5,protocol:'world63-dual-phase-v1'})}}";
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
 {name:'owner',compatibilityDate:'2025-04-01',modulesRoot:build,
 modules:[{type:'ESModule',path:join(build,'queue-test-only.mjs'),contents:entry},{type:'ESModule',path:join(build,'national-life-official-owner.mjs'),contents:owner},{type:'ESModule',path:join(build,'national-life.mjs'),contents:model}],
 bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_NATIONAL_LIFE_VIEW:'owner-approved-model-aggregate-v1',WORLD63_NATIONAL_LIFE_SOURCE:root,
 WORLD63_NATIONAL_LIFE_PROGRESS:'owner-approved-model-day-v1',WORLD63_NATIONAL_LIFE_SCHEDULED:'owner-approved-model-batches-v1',WORLD63_NATIONAL_LIFE_QUEUE:'owner-approved-model-continuation-v1',
 WORLD63_NATIONAL_LIFE_EPOCH_ID:epochId,WORLD63_NATIONAL_LIFE_EPOCH_AT:String(epochAt),WORLD63_NATIONAL_LIFE_INITIAL_BACKLOG_DAYS:'1'},
 d1Databases:{XILE_DB:'synthetic-queue-head'},r2Buckets:{WORLD63_NATIONAL_LIFE_ARCHIVE:'queue-model-archive',WORLD63_NATIONAL_LIFE_INPUTS:'queue-model-inputs',TIMING:'queue-model-timing'},serviceBindings:{WORLD_CLOCK:'clock'},
 queueProducers:{NATIONAL_LIFE_CONTINUATION_QUEUE:'model-continuation'},queueConsumers:{'model-continuation':{maxBatchSize:1,maxBatchTimeout:0,maxRetries:3,retryDelay:1}}},
 {name:'clock',compatibilityDate:'2025-04-01',modulesRoot:build,modules:[{type:'ESModule',path:join(build,'queue-clock-fixture.mjs'),contents:clock}]}]});t.after(()=>mf.dispose());
 const db=await mf.getD1Database('XILE_DB','owner');await db.prepare('CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT)').run();
 await db.prepare('CREATE TABLE society_receipts(actor TEXT,command TEXT,delta INTEGER,request_id TEXT,version INTEGER,world_ms INTEGER)').run();
 await db.prepare('INSERT INTO society_world VALUES(1,2,?)').bind(JSON.stringify({format:2,now,tick:Math.floor(now/14400000)})).run();
 await db.prepare("INSERT INTO society_receipts VALUES('','initial-national-world',0,?,2,?)").bind(epochId,epochAt).run();
 const bucket=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_INPUTS','owner'),archive=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_ARCHIVE','owner'),timing=await mf.getR2Bucket('TIMING','owner'),prefix='national-life-inputs/'+root+'/';
 await bucket.put(prefix+'catalogue.json',readFileSync(join(build,'catalogue.json')));
 for(const [i,d] of catalogue.rows.entries()){await bucket.put(prefix+'districts/'+d.district+'.json',readFileSync(join(inputs,'districts',d.district+'.json')));if(i%64===63)console.log('fixture inputs',i+1)}
 console.log('fixture all inputs ready');
 const queue=await mf.getQueueProducer('NATIONAL_LIFE_CONTINUATION_QUEUE','owner'),before=performance.now();console.log('queue sending initial event');await queue.send({kind:'national-life-continue-v1'});console.log('queue initial event sent');
 let completed=false,seen=0;const pause=()=>new Promise(r=>setTimeout(r,1000)),deadline=before+480000;
 while(performance.now()<deadline){
  const list=await timing.list();if(list.objects.length!==seen){seen=list.objects.length;console.log('queue events',seen)}
  const current=await archive.get(path);
  const p=current?JSON.parse(await current.text()):null;
  if(p?.day===2&&p.offset===0&&seen>=28){completed=true;break}
  await pause();
 }
 assert.ok(completed,'queue failed to close exact national day');const elapsed=performance.now()-before;
 // Terminal current event enqueues nothing; no extra event after an idle interval.
 await new Promise(r=>setTimeout(r,2500));const list=await timing.list();assert.equal(list.objects.length,28);
 const samples=[];for(const q of list.objects){const f=await timing.get(q.key);samples.push(JSON.parse(await f.text()))}
 const day1=samples.filter(s=>s.day===1).sort((a,b)=>a.offset-b.offset);assert.equal(day1.length,26);assert.equal(day1.at(-1).offset,296);
 for(let i=1;i<day1.length;i++)assert.ok(day1[i].offset-day1[i-1].offset>0&&day1[i].offset-day1[i-1].offset<=12);
 const result=await mf.dispatchFetch('https://queue-owner.invalid/api/world63/national-life-summary'),x=await result.json();assert.equal(result.status,200);assert.equal(x.population,25000000);assert.equal(x.worked,10106196);assert.equal(x.earned,234588816);assert.equal(x.spent,320352939);
 const times=samples.map(s=>s.durationMs).sort((a,b)=>a-b);
 console.log(JSON.stringify({queueEvents:28,computeTriggers:27,terminalEvents:1,population:x.population,day:1,wallMs:Math.round(elapsed),sumInvocationMs:times.reduce((a,b)=>a+b,0),p50Ms:times[Math.floor(times.length/2)],maxMs:times.at(-1),modelOnly:true}));
 assert.equal((await db.prepare('SELECT count(*) n FROM society_receipts').first()).n,1);
});

