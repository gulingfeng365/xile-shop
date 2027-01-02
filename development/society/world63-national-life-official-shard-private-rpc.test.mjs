// Optional private named RPC diagnostic fallback. Source-only and isolated.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {join} from 'node:path';import {pathToFileURL} from 'node:url';
const dir=process.env.NATIONAL_LIFE_SHARDED_INPUT_PACKAGE,pkg=process.env.MINIFLARE_PACKAGE;
test('private shard named entrypoint default off, wrong scope refused, exact one-shot isolated R2, no HTTP write route',{skip:!dir||!pkg},async t=>{
 const {Miniflare}=await import(pathToFileURL(pkg)),m=JSON.parse(readFileSync(join(dir,'sharded-import-manifest.json'))),d=join(dir,'0'),shard=m.shards[0];
 const modules=shard.modules.map(f=>({type:'ESModule',path:join(d,f.name),contents:readFileSync(join(d,f.name),'utf8')}));
 const wrapper=readFileSync(new URL('world63-national-life-official-shard-private-rpc-entry.mjs',import.meta.url),'utf8');
 const owner=(name,enabled)=>({name,compatibilityDate:'2025-04-01',modulesRoot:d,modules:[{type:'ESModule',path:join(d,'private-rpc-wrapper.mjs'),contents:wrapper},...modules],
 bindings:{WORLD63_NATIONAL_LIFE_IMPORT:'owner-approved-original-source-shard-v1',WORLD63_NATIONAL_LIFE_IMPORT_SHARD:'0',WORLD63_NATIONAL_LIFE_SOURCE:m.root,...(enabled?{WORLD63_NATIONAL_LIFE_IMPORT_RPC:'owner-approved-private-shard-one-shot-v1'}:{})},
 r2Buckets:{WORLD63_NATIONAL_LIFE_INPUTS:'private-synthetic-rpc'}});
 const driver="export default {async fetch(r,e){const x=await r.json();return Response.json(await (x.disabled?e.DISABLED:e.ENABLED).runOnce(x.request))}};";
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
 {name:'test-driver',compatibilityDate:'2025-04-01',modulesRoot:d,modules:[{type:'ESModule',path:join(d,'test-driver.mjs'),contents:driver}],serviceBindings:{DISABLED:{name:'disabled',entrypoint:'ImportShardControl'},ENABLED:{name:'enabled',entrypoint:'ImportShardControl'}}},owner('disabled',false),owner('enabled',true)]});t.after(()=>mf.dispose());
 const request={kind:'national-life-import-shard-v1',root:m.root,shard:0},call=async(v)=>{const r=await mf.dispatchFetch('https://test.invalid/',{method:'POST',body:JSON.stringify(v)});assert.equal(r.status,200);return r.json()};
 const bucket=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_INPUTS','enabled'),prefix='national-life-inputs/'+m.root+'/';
 assert.equal((await call({disabled:true,request})).code,'disabled-or-scope-mismatch');assert.equal((await call({request:{...request,shard:1}})).ok,false);assert.equal((await call({request:{...request,day:99}})).ok,false);assert.equal((await bucket.list({prefix})).objects.length,0);
 const done=await call({request});assert.equal(done.ok,true);assert.equal(done.uploaded,148);assert.equal(done.cataloguePublished,false);assert.equal((await bucket.list({prefix})).objects.length,148);
 const replay=await call({request});assert.equal(replay.uploaded,0);assert.equal(replay.reused,148);
 assert.equal((await(await mf.getWorker('enabled')).fetch('https://isolate.invalid/write',{method:'POST'})).status,404);
});

