import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const build=process.env.NATIONAL_LIFE_BUILD,inputs=process.env.NATIONAL_LIFE_INPUT_DIR,pkg=process.env.MINIFLARE_PACKAGE;
test('actual Workerd 27 serial owner triggers complete one national day, timing without queue broker',{skip:!build||!inputs||!pkg,timeout:600000},async t=>{
 const {Miniflare}=await import(pathToFileURL(pkg)),manifest=JSON.parse(readFileSync(join(build,'manifest.json'))),catalogue=JSON.parse(readFileSync(join(build,'catalogue.json'))),root=manifest.root;
 const epochAt=1699804800000,epochId='national-initial-world.formal.v2',start=Math.ceil((epochAt+28800000)/86400000)*86400000-28800000,now=start+86400000+100,authoritative=now+10000;
 const owner=readFileSync(join(build,'national-life-official-owner.mjs'),'utf8'),model=readFileSync(join(build,'national-life.mjs'),'utf8');
 const entry="import owner,{stepOfficialLife} from './national-life-official-owner.mjs';export default {fetch(r,e){return new URL(r.url).pathname==='/test-only-schedule'?stepOfficialLife(e).then(x=>Response.json(x)):owner.fetch(r,e)},scheduled:owner.scheduled};";
 const clock="export default {fetch(){return Response.json({worldMs:"+authoritative+",motionMs:"+authoritative+",revision:2,paused:false,rate:1.5,protocol:'world63-dual-phase-v1'})}}";
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
 {name:'owner',compatibilityDate:'2025-04-01',modulesRoot:build,
 modules:[{type:'ESModule',path:join(build,'test-only.mjs'),contents:entry},{type:'ESModule',path:join(build,'national-life-official-owner.mjs'),contents:owner},{type:'ESModule',path:join(build,'national-life.mjs'),contents:model}],
 bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_NATIONAL_LIFE_VIEW:'owner-approved-model-aggregate-v1',WORLD63_NATIONAL_LIFE_SOURCE:root,
 WORLD63_NATIONAL_LIFE_PROGRESS:'owner-approved-model-day-v1',WORLD63_NATIONAL_LIFE_SCHEDULED:'owner-approved-model-batches-v1',
 WORLD63_NATIONAL_LIFE_EPOCH_ID:epochId,WORLD63_NATIONAL_LIFE_EPOCH_AT:String(epochAt),WORLD63_NATIONAL_LIFE_INITIAL_BACKLOG_DAYS:'1'},
 d1Databases:{XILE_DB:'synthetic-head'},r2Buckets:{WORLD63_NATIONAL_LIFE_ARCHIVE:'model-archive',WORLD63_NATIONAL_LIFE_INPUTS:'model-inputs'},serviceBindings:{WORLD_CLOCK:'clock'}},
 {name:'clock',compatibilityDate:'2025-04-01',modulesRoot:build,modules:[{type:'ESModule',path:join(build,'clock-fixture.mjs'),contents:clock}]}]});t.after(()=>mf.dispose());
 const db=await mf.getD1Database('XILE_DB','owner');await db.prepare('CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT)').run();
 await db.prepare('CREATE TABLE society_receipts(actor TEXT,command TEXT,delta INTEGER,request_id TEXT,version INTEGER,world_ms INTEGER)').run();
 const world=ms=>JSON.stringify({format:2,now:ms,tick:Math.floor(ms/14400000)});
 await db.prepare('INSERT INTO society_world VALUES(1,2,?)').bind(world(now)).run();await db.prepare("INSERT INTO society_receipts VALUES('','initial-national-world',0,?,2,?)").bind(epochId,epochAt).run();
 const bucket=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_INPUTS','owner'),archive=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_ARCHIVE','owner'),prefix='national-life-inputs/'+root+'/',path='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/progress';
 await bucket.put(prefix+'catalogue.json',readFileSync(join(build,'catalogue.json')));
 for(const d of catalogue.rows)await bucket.put(prefix+'districts/'+d.district+'.json',readFileSync(join(inputs,'districts',d.district+'.json')));
 const go=async()=>{const r=await mf.dispatchFetch('https://owner.invalid/test-only-schedule'),raw=await r.text();assert.equal(r.status,200,raw);return JSON.parse(raw)};
 const began=Date.now(),times=[],offsets=[];
 for(let i=0;i<27;i++){const at=Date.now(),x=await go();assert.ok(x.ok&&x.steps<=12,JSON.stringify(x));times.push(Date.now()-at);offsets.push({step:i+1,code:x.code,offset:x.offset,ms:times.at(-1),residents:x.residents});if(i%4===3)console.log(JSON.stringify(offsets.at(-1)));}
 const current=JSON.parse(await(await archive.get(path)).text());assert.equal(current.day,2);assert.equal(current.offset,0);
 const response=await mf.dispatchFetch('https://owner.invalid/api/world63/national-life-summary'),summary=await response.json();assert.equal(response.status,200);assert.equal(summary.population,25000000);assert.equal(summary.worked,10106196);assert.equal(summary.earned,234588816);assert.equal(summary.spent,320352939);
 const total=Date.now()-began,sorted=times.slice().sort((a,b)=>a-b);console.log(JSON.stringify({triggers:27,computeWallMs:total,p50Ms:sorted[Math.floor(sorted.length/2)],maxMs:sorted.at(-1),modelOnly:true,population:summary.population,day:1}));
 assert.equal((await db.prepare('SELECT count(*) n FROM society_receipts').first()).n,1);
});

