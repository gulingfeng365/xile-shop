import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const build=process.env.NATIONAL_LIFE_BUILD,inputs=process.env.NATIONAL_LIFE_INPUT_DIR,pkg=process.env.MINIFLARE_PACKAGE;
test('actual Workerd scheduled model owner settles bounded batches without browser, lease CAS and committed cursor correction guard',{skip:!build||!inputs||!pkg},async t=>{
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
 for(const d of catalogue.rows.slice(0,48))await bucket.put(prefix+'districts/'+d.district+'.json',readFileSync(join(inputs,'districts',d.district+'.json')));
 const go=async()=>{const r=await mf.dispatchFetch('https://owner.invalid/test-only-schedule'),raw=await r.text();assert.equal(r.status,200,raw);return JSON.parse(raw)};
 const outcomes=await Promise.all([go(),go()]);const done=outcomes.filter(x=>x.ok).sort((a,b)=>a.offset-b.offset);assert.ok(done.length>=1&&done.length<=2,JSON.stringify(outcomes));assert.ok(outcomes.filter(x=>!x.ok).every(x=>x.code==='busy'));let offset=0;for(const x of done){assert.ok(x.steps>0&&x.steps<=12);offset+=x.steps;assert.equal(x.offset,offset)}const p=JSON.parse(await (await archive.get(path)).text());assert.equal(p.offset,offset);
 await db.prepare('UPDATE society_world SET body=?').bind(world(now+500)).run();const bad=await go();assert.equal(bad.code,'elapsed-cursor-changed');assert.equal(JSON.parse(await (await archive.get(path)).text()).offset,p.offset);
 await db.prepare('UPDATE society_world SET body=?,version=3').bind(world(now+500)).run();const second=await go();assert.ok(second.ok&&second.steps>0&&second.steps<=12,JSON.stringify(second));const q=JSON.parse(await (await archive.get(path)).text());assert.equal(q.offset,p.offset+second.steps);assert.equal(q.worldVersion,3);
 assert.equal((await db.prepare('SELECT count(*) n FROM society_receipts').first()).n,1);assert.equal((await mf.dispatchFetch('https://owner.invalid/api/world63/national-life-summary')).status,503);
});

