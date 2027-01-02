import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const dir=process.env.NATIONAL_LIFE_INPUT_PACKAGE,pkg=process.env.MINIFLARE_PACKAGE;
test('full compiled original input import into real Workerd R2, 297 SHA readbacks and no public write route',{skip:!dir||!pkg},async t=>{
 const {Miniflare}=await import(pathToFileURL(pkg)),m=JSON.parse(readFileSync(join(dir,'import-manifest.json')));
 const modules=m.modules.map(f=>{const code=readFileSync(join(dir,f.name));assert.equal(createHash('sha256').update(code).digest('hex'),f.sha);return{type:'ESModule',path:join(dir,f.name),contents:code.toString()}});
 const entry="import owner,{importOnly} from './import-owner.mjs';export default {fetch(r,e){return new URL(r.url).pathname==='/test-only'?importOnly(e).then(x=>Response.json(x)):owner.fetch(r,e)}};";
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{name:'import',compatibilityDate:'2025-04-01',modulesRoot:dir,
 modules:[{type:'ESModule',path:join(dir,'test-only.mjs'),contents:entry},...modules],bindings:{WORLD63_NATIONAL_LIFE_IMPORT:'owner-approved-original-source-v1',WORLD63_NATIONAL_LIFE_SOURCE:m.root},
 r2Buckets:{WORLD63_NATIONAL_LIFE_INPUTS:'synthetic-model-inputs'}}]});t.after(()=>mf.dispose());
 const call=async()=>{const r=await mf.dispatchFetch('https://test.invalid/test-only');const raw=await r.text();assert.equal(r.status,200,raw);return JSON.parse(raw)};
 const first=await call();assert.equal(first.uploaded,296);assert.equal(first.population,25000000);assert.equal(first.cataloguePublished,true);assert.equal(first.formal,false);
 const bucket=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_INPUTS','import');
 const prefix='national-life-inputs/'+m.root+'/';
 for(const f of m.objectDigests){const o=await bucket.get(prefix+f.name);assert.equal(o.size,f.bytes);assert.equal(createHash('sha256').update(new Uint8Array(await o.arrayBuffer())).digest('hex'),f.sha)}
 const second=await call();assert.equal(second.uploaded,0);assert.equal(second.reused,296);assert.equal(second.cataloguePublished,false);
 assert.equal((await mf.dispatchFetch('https://test.invalid/import',{method:'POST'})).status,404);
});

