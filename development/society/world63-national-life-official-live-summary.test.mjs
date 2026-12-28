// Positive actual Workerd host read, using the generated full-day local model seal only.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';import {join} from 'node:path';import {pathToFileURL} from 'node:url';
const dir=process.env.NATIONAL_LIFE_BUILD,fixture=process.env.NATIONAL_LIFE_SEALED_FIXTURE,pkg=process.env.MINIFLARE_PACKAGE;
test('real sealed day is exposed only as 25M aggregate by official owner, tampered seal withheld',{skip:!dir||!fixture||!pkg},async t=>{
 const {Miniflare}=await import(pathToFileURL(pkg));const files=readdirSync(fixture);
 const pointer=files.map(f=>join(fixture,f)).filter(f=>statSync(f).size>0&&statSync(f).size<=2048).map(f=>{try{const raw=readFileSync(f),p=JSON.parse(raw);return {p,raw}}catch{return null}}).find(x=>x?.p.day===2&&x.p.offset===0&&x.p.reportHash);
 assert.ok(pointer);const p=pointer.p,epochAt=p.epochAt,epochId=p.epochId,root=p.root,now=p.processedWorldMs;
 const report=readFileSync(join(fixture,p.reportHash)),closed=readFileSync(join(fixture,p.closedHash));
 const owner=readFileSync(join(dir,'national-life-official-owner.mjs'),'utf8'),model=readFileSync(join(dir,'national-life.mjs'),'utf8');
 const clock=`export default {fetch(){return Response.json({worldMs:${now},motionMs:${now},revision:${p.clockRevision},paused:false,rate:1.5,protocol:'world63-dual-phase-v1'})}}`;
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
 {name:'owner',compatibilityDate:'2025-04-01',modulesRoot:dir,
 modules:[{type:'ESModule',path:join(dir,'national-life-official-owner.mjs'),contents:owner},{type:'ESModule',path:join(dir,'national-life.mjs'),contents:model}],
 bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_NATIONAL_LIFE_VIEW:'owner-approved-model-aggregate-v1',WORLD63_NATIONAL_LIFE_SOURCE:root},
 d1Databases:{XILE_DB:'mock-head-only'},r2Buckets:{WORLD63_NATIONAL_LIFE_ARCHIVE:'model-archive',WORLD63_NATIONAL_LIFE_INPUTS:'model-inputs'},serviceBindings:{WORLD_CLOCK:'clock'}},
 {name:'clock',compatibilityDate:'2025-04-01',modulesRoot:dir,modules:[{type:'ESModule',path:join(dir,'clock-fixture.mjs'),contents:clock}]}]});t.after(()=>mf.dispose());
 const db=await mf.getD1Database('XILE_DB','owner');await db.prepare('CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT)').run();
 await db.prepare('CREATE TABLE society_receipts(actor TEXT,command TEXT,delta INTEGER,request_id TEXT,version INTEGER,world_ms INTEGER)').run();
 await db.prepare('INSERT INTO society_world VALUES(1,2,?)').bind(JSON.stringify({format:2,now,tick:Math.floor(now/14400000)})).run();
 await db.prepare("INSERT INTO society_receipts VALUES('','initial-national-world',0,?,2,?)").bind(epochId,epochAt).run();
 const bucket=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_ARCHIVE','owner'),prefix='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/';
 const save=async(key,raw)=>bucket.put(prefix+key,raw,{customMetadata:{digest:createHash('sha256').update(raw).digest('hex')}});
 await save('progress',pointer.raw);await save('reports/1',report);await save('national-life/'+root+'/1/complete',closed);
 let r=await mf.dispatchFetch('https://owner.invalid/api/world63/national-life-summary'),raw=await r.text();assert.equal(r.status,200,raw);
 const m=JSON.parse(raw);assert.equal(m.population,25000000);assert.equal(m.households,13227834);assert.equal(m.employed,11791445);assert.equal(m.worked,10106196);assert.equal(m.earned,234588816);assert.equal(m.spent,320352939);assert.equal(m.formal,false);assert.equal(m.modelOnly,true);assert.equal(m.actualAssignment,false);assert.equal(m.day,1);assert.doesNotMatch(raw,/"(?:uid|cid|members|places|ordinal|account|cash|seat|coordinates)"\s*:/);
 const tampered=Uint8Array.from(closed);tampered[tampered.length-3]^=1;await save('national-life/'+root+'/1/complete',tampered);
 r=await mf.dispatchFetch('https://owner.invalid/api/world63/national-life-summary');assert.equal(r.status,503);
});

