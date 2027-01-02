import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const dir=process.env.NATIONAL_LIFE_SHARDED_INPUT_PACKAGE,rawDir=process.env.NATIONAL_LIFE_INPUT_DIR,pkg=process.env.MINIFLARE_PACKAGE;
test('actual Workerd two disjoint import shards, missing/tampered input rejected, 296 exact verification then catalogue finally CAS, replay no new writes',{skip:!dir||!rawDir||!pkg},async t=>{
 const {Miniflare}=await import(pathToFileURL(pkg)),m=JSON.parse(readFileSync(join(dir,'sharded-import-manifest.json')));
 const workers=m.shards.map(shard=>{const d=join(dir,String(shard.index)),modules=shard.modules.map(f=>{const code=readFileSync(join(d,f.name));assert.equal(createHash('sha256').update(code).digest('hex'),f.sha);return{type:'ESModule',path:join(d,f.name),contents:code.toString()}});
 const entry="import owner,{importOnly} from './import-shard.mjs';export default {async fetch(r,e){if(new URL(r.url).pathname!=='/test-only')return owner.fetch(r,e);try{return Response.json(await importOnly(e))}catch(x){return Response.json({error:x.message},{status:409})}}};";
 return {name:'s'+shard.index,compatibilityDate:'2025-04-01',modulesRoot:d,modules:[{type:'ESModule',path:join(d,'test-only.mjs'),contents:entry},...modules],
 bindings:{WORLD63_NATIONAL_LIFE_IMPORT:'owner-approved-original-source-shard-v1',WORLD63_NATIONAL_LIFE_IMPORT_SHARD:String(shard.index),WORLD63_NATIONAL_LIFE_SOURCE:m.root},
 r2Buckets:{WORLD63_NATIONAL_LIFE_INPUTS:'shared-model-inputs'}}});
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers});t.after(()=>mf.dispose());
 const bucket=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_INPUTS','s0'),prefix='national-life-inputs/'+m.root+'/';
 const dispatch=async(i,expect=200)=>{const w=await mf.getWorker('s'+i),r=await w.fetch('https://test.invalid/test-only'),raw=await r.text();assert.equal(r.status,expect,raw);return JSON.parse(raw)};
 assert.equal((await dispatch(2,409)).error,'missing-original-input');assert.equal(await bucket.get(prefix+'catalogue.json'),null);
 const a=await dispatch(0);assert.equal(a.uploaded,148);assert.equal(a.cataloguePublished,false);assert.equal(await bucket.get(prefix+'catalogue.json'),null);
 const replay=await dispatch(0);assert.equal(replay.uploaded,0);assert.equal(replay.reused,148);
 assert.equal((await dispatch(2,409)).error,'missing-original-input');
 const b=await dispatch(1);assert.equal(b.uploaded,148);assert.equal(await bucket.get(prefix+'catalogue.json'),null);
 const item=m.objectDigests[1],broken=Uint8Array.from(readFileSync(join(rawDir,item.name)));broken[broken.length-10]^=1;
 await bucket.put(prefix+item.name,broken);assert.equal((await dispatch(0,409)).error,'original-input-digest-mismatch');assert.equal((await dispatch(2,409)).error,'original-input-digest-mismatch');assert.equal(await bucket.get(prefix+'catalogue.json'),null);
 // Repair only the synthetic isolated test object, not a real bucket.
 await bucket.put(prefix+item.name,readFileSync(join(rawDir,item.name)));
 const final=await dispatch(2);assert.equal(final.cataloguePublished,true);assert.equal(final.population,25000000);assert.equal(final.objects,297);assert.equal(final.reused,296);assert.equal(final.verifiedHashes,true);
 for(const f of m.objectDigests){const o=await bucket.get(prefix+f.name);assert.equal(o.size,f.bytes);assert.equal(createHash('sha256').update(new Uint8Array(await o.arrayBuffer())).digest('hex'),f.sha)}
 const again=await dispatch(2);assert.equal(again.cataloguePublished,false);assert.equal(again.uploaded,0);
 for(let i=0;i<3;i++)assert.equal((await (await mf.getWorker('s'+i)).fetch('https://test.invalid/write',{method:'POST'})).status,404);
});

