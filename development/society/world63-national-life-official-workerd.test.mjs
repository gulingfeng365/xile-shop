import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
const pkg=process.env.MINIFLARE_PACKAGE,es=process.env.ESBUILD_MODULE;
test('Workerd D1: original binary checkpoints, conditional publish and disabled official mount',{skip:!pkg||!es},async t=>{
 const {Miniflare}=await import(pathToFileURL(pkg)),{build}=await import(pathToFileURL(es)),cwd=new URL('.',import.meta.url).pathname;
 const out=await build({stdin:{resolveDir:cwd,contents:`import {createD1ModelArchive} from './world63-national-life-d1-archive.mjs';
 import {fingerprint} from './world63-national-life-checkpoint.mjs';
 export default {async fetch(r,env){try{
 const root='a'.repeat(64),key='national-life-v1/national-initial-world.formal.v2/1/'+root+'/progress';
 const a=createD1ModelArchive(env.MODEL,{namespace:'archive:'+root,enabled:()=>true,write:true}),u=new URL(r.url);
 if(u.pathname==='/read'){const f=await a.get(key);return Response.json(f?{etag:f.etag,sha:await fingerprint(new Uint8Array(await f.arrayBuffer())),size:f.size}:null)}
 const raw=new Uint8Array(await r.arrayBuffer()),etag=u.searchParams.get('etag');
 return Response.json(await a.put(key,raw,{onlyIf:etag?{etagMatches:etag}:{etagDoesNotMatch:'*'},customMetadata:{digest:await fingerprint(raw)}}));
 }catch(e){return Response.json({error:e.message},{status:500})}}};`},bundle:true,write:false,format:'esm',platform:'browser'});
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{name:'driver',compatibilityDate:'2025-04-01',modules:[{type:'ESModule',path:join(cwd,'d1-adapter-test.mjs'),contents:out.outputFiles[0].text}],modulesRoot:cwd,d1Databases:{MODEL:'model'}}]});t.after(()=>mf.dispose());
 const db=await mf.getD1Database('MODEL','driver');
 for(const sql of readFileSync(join(cwd,'world63-national-life-d1-candidate.sql'),'utf8').replace(/^--.*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean))await db.prepare(sql).run();
 const call=async(path,body)=>{const r=await mf.dispatchFetch('https://test.invalid'+path,body?{method:'POST',body}:undefined),s=await r.text();assert.equal(r.status,200,s);return JSON.parse(s)};
 const value=Uint8Array.from({length:1100000},(_,i)=>i%251),initial=await call('/write',value);assert.ok(initial.etag);
 let actual=await call('/read');assert.equal(actual.size,value.length);assert.equal(actual.etag,initial.etag);
 const {createHash}=await import('node:crypto');assert.equal(actual.sha,createHash('sha256').update(value).digest('hex'));
 const a=new Uint8Array(400001).fill(8),b=new Uint8Array(500001).fill(3);
 const both=await Promise.all([call('/write?etag='+initial.etag,a),call('/write?etag='+initial.etag,b)]);assert.equal(both.filter(Boolean).length,1);
 actual=await call('/read');assert.equal(actual.size,both[0]?a.length:b.length);assert.equal(await call('/write?etag='+initial.etag,value),null);
 assert.equal((await db.prepare('SELECT count(*) n FROM life_model_objects').first()).n,1);
 const dir=process.env.NATIONAL_LIFE_BUILD;
 if(dir){const owner=readFileSync(join(dir,'national-life-official-owner.mjs'),'utf8'),model=readFileSync(join(dir,'national-life.mjs'),'utf8');
 const disabled=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{name:'owner',compatibilityDate:'2025-04-01',modulesRoot:dir,
 modules:[{type:'ESModule',path:join(dir,'national-life-official-owner.mjs'),contents:owner},{type:'ESModule',path:join(dir,'national-life.mjs'),contents:model}]}]});t.after(()=>disabled.dispose());
 for(const [path,status,method]of [['/api/world63/national-life-summary',503,'GET'],['/api/world63/national-life-summary?person=1',404,'GET'],['/api/world63/national-life-summary',404,'POST'],['/api/world63/national-life-family',404,'GET']]){const r=await disabled.dispatchFetch('https://owner.invalid'+path,{method});assert.equal(r.status,status);}
 }
});

