// Isolated diagnostic invokes the exact generated scheduled handler, not importOnly.
// Production importer has no HTTP write route; the local test entry is never packaged.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const dir=process.env.NATIONAL_LIFE_SHARDED_INPUT_PACKAGE,pkg=process.env.MINIFLARE_PACKAGE;
test('actual generated scheduled event handler imports both shards and then catalogue on isolated R2', {skip:!dir||!pkg}, async t=>{
 const {Miniflare}=await import(pathToFileURL(pkg)),m=JSON.parse(readFileSync(join(dir,'sharded-import-manifest.json')));
 const workers=m.shards.map(shard=>{const d=join(dir,String(shard.index)),modules=shard.modules.map(f=>{const code=readFileSync(join(d,f.name));assert.equal(createHash('sha256').update(code).digest('hex'),f.sha);return {type:'ESModule',path:join(d,f.name),contents:code.toString()}});
 const entry="import owner from './import-shard.mjs';export default {async fetch(r,e,ctx){if(new URL(r.url).pathname!=='/test-only-scheduled')return owner.fetch(r,e);try{await owner.scheduled({cron:'* * * * *',scheduledTime:Date.now()},e,ctx);return Response.json({ok:true})}catch(x){return Response.json({code:x.message},{status:409})}}};";
 return {name:'shard'+shard.index,compatibilityDate:'2025-04-01',modulesRoot:d,modules:[{type:'ESModule',path:join(d,'test-only-scheduled.mjs'),contents:entry},...modules],bindings:{WORLD63_NATIONAL_LIFE_IMPORT:'owner-approved-original-source-shard-v1',WORLD63_NATIONAL_LIFE_IMPORT_SHARD:String(shard.index),WORLD63_NATIONAL_LIFE_SOURCE:m.root},r2Buckets:{WORLD63_NATIONAL_LIFE_INPUTS:'isolated-scheduled'}}});
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers});t.after(()=>mf.dispose());
 const bucket=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_INPUTS','shard0'),prefix='national-life-inputs/'+m.root+'/';
 const invoke=async(i,status)=>{const w=await mf.getWorker('shard'+i),r=await w.fetch('https://isolated.invalid/test-only-scheduled'),line=await r.text();assert.equal(r.status,status,line);return JSON.parse(line)};
 const missing=await invoke(2,409);assert.equal(missing.code,'missing-original-input');
 await invoke(0,200);assert.equal((await bucket.list({prefix})).objects.length,148);assert.equal(await bucket.get(prefix+'catalogue.json'),null);
 await invoke(1,200);assert.equal((await bucket.list({prefix})).objects.length,296);assert.equal(await bucket.get(prefix+'catalogue.json'),null);
 await invoke(2,200);assert.equal((await bucket.list({prefix})).objects.length,297);
 const catalogue=m.objectDigests[0],file=await bucket.get(prefix+catalogue.name);
 assert.equal(createHash('sha256').update(new Uint8Array(await file.arrayBuffer())).digest('hex'),catalogue.sha);
 await invoke(2,200);assert.equal((await bucket.list({prefix})).objects.length,297);
 for(let i=0;i<3;i++)assert.equal((await(await mf.getWorker('shard'+i)).fetch('https://isolated.invalid/write',{method:'POST'})).status,404);
});

