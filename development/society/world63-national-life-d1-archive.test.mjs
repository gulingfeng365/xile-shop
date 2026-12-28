import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createD1ModelArchive} from './world63-national-life-d1-archive.mjs';
import {fingerprint} from './world63-national-life-checkpoint.mjs';
const root='a'.repeat(64),ns='archive:'+root,key='national-life-v1/national-initial-world.formal.v2/1/'+root+'/progress';
function native(){
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('world63-national-life-d1-candidate.sql',import.meta.url),'utf8'));
 const bridge={prepare(sql){const st=db.prepare(sql);return{bind(...args){const b=args.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x);return{
 async first(){return st.get(...b)??null},async run(){const r=st.run(...b);return{success:true,meta:{changes:Number(r.changes)}}}
 }}}},withSession(mode){assert.equal(mode,'first-primary');return bridge}};
 return{db,bridge};
}
const payload=n=>Uint8Array.from({length:n},(_,i)=>i%251);
const opts=async(v,onlyIf={etagDoesNotMatch:'*'})=>({onlyIf,customMetadata:{digest:await fingerprint(v)}});
test('original gzip byte stream chunked, exact digest and conditional replace across host restarts',async()=>{
 const {db,bridge}=native(),a=createD1ModelArchive(bridge,{namespace:ns,enabled:()=>true,write:true});
 const raw=payload(810000);const first=await a.put(key,raw,await opts(raw));assert.ok(first?.etag);
 const x=await a.get(key);assert.equal(x.size,raw.length);assert.equal(x.etag,first.etag);assert.equal(x.customMetadata.digest,await fingerprint(raw));
 assert.deepEqual(new Uint8Array(await x.arrayBuffer()),raw);assert.equal(db.prepare('SELECT count(*) n FROM life_model_chunks').get().n,4);
 assert.equal(await a.put(key,raw,await opts(raw)),null);
 const newer=payload(1200000),reopened=createD1ModelArchive(bridge,{namespace:ns,enabled:()=>true,write:true});
 const result=await reopened.put(key,newer,await opts(newer,{etagMatches:first.etag}));assert.ok(result?.etag);
 assert.notEqual(result.etag,first.etag);assert.equal(await a.put(key,raw,await opts(raw,{etagMatches:first.etag})),null);
 assert.deepEqual(new Uint8Array(await x.arrayBuffer()),raw);assert.deepEqual(new Uint8Array(await (await reopened.get(key)).arrayBuffer()),newer);
});
test('two writers on the same stale cursor: one CAS wins, staged objects not visible',async()=>{
 const{db,bridge}=native(),a=createD1ModelArchive(bridge,{namespace:ns,enabled:()=>true,write:true});
 const first=await a.put(key,payload(512),await opts(payload(512))), v1=payload(600000),v2=payload(700000);
 const pair=await Promise.all([a.put(key,v1,await opts(v1,{etagMatches:first.etag})),a.put(key,v2,await opts(v2,{etagMatches:first.etag}))]);
 assert.equal(pair.filter(Boolean).length,1);assert.equal(db.prepare('SELECT count(*) n FROM life_model_objects').get().n,1);
 const visible=new Uint8Array(await (await a.get(key)).arrayBuffer());assert.deepEqual(visible,pair[0]?v1:v2);
});
test('corrupt/missing chunk, forged digest, invalid key, revoked gate, read-only adapter fail closed',async()=>{
 const{db,bridge}=native();let active=true;
 const a=createD1ModelArchive(bridge,{namespace:ns,enabled:()=>active,write:true}),v=payload(300000);
 await a.put(key,v,await opts(v));const old=await a.get(key);
 db.prepare('DELETE FROM life_model_chunks WHERE part=1').run();
 await assert.rejects(old.arrayBuffer(),/chunk-missing/);
 await assert.rejects(a.get('../wallet'),/scope/);
 await assert.rejects(a.put(key,v,{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{digest:'b'.repeat(64)}}),/write-invalid/);
 const reader=createD1ModelArchive(bridge,{namespace:ns,enabled:()=>active});assert.equal(reader.put,undefined);
 active=false;await assert.rejects(reader.get(key),/disabled/);
 assert.equal(createD1ModelArchive(bridge,{namespace:'wallet',enabled:()=>true}),null);
});

