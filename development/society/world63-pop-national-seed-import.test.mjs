import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {join} from 'node:path';import {tmpdir} from 'node:os';import {gunzipSync} from 'node:zlib';import {pathToFileURL} from 'node:url';
import {importNationalSeed} from './world63-pop-national-seed-import.mjs';
const {Miniflare}=process.env.MINIFLARE_PACKAGE?await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href):await import('miniflare');
const root=process.env.NATIONAL_IMPORT_ARTIFACTS;if(!root)throw Error('prepare import artifacts first');
const payload=JSON.parse(readFileSync(join(root,'manifest.json'),'utf8'));
const page=i=>JSON.parse(gunzipSync(Buffer.from(readFileSync(join(root,'batch-'+String(i).padStart(2,'0')+'.gz.b64'),'utf8'),'base64')));
test('native Miniflare D1 seed import: 19 pages, partial/restart/replay/corrupt/foreign isolation, exact full census activation',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'native-pop-seed-pages-'));let mf,db;
 t.after(async()=>{await mf?.dispose();rmSync(dir,{recursive:true,force:true})});
 const open=async()=>{mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("fixture")}}',d1Databases:{NEW:'isolated-seed-pages'},d1Persist:dir});db=await mf.getD1Database('NEW')};
 await open();const query=qs=>db.batch(qs.map(q=>db.prepare(q.sql).bind(...(q.params??[]).map(String))));
 const call=(mode,items)=>importNationalSeed({query,mode,payload:{...payload,...(items?{items}:{})}});
 const must=r=>{assert.ok(r.ok,JSON.stringify(r));return r};
 assert.equal(must(await call('init')).manifestSHA,payload.manifestSHA);
 assert.equal((await call('final')).reason,'seed-incomplete-or-conflict');
 assert.equal(must(await call('batch',page(0))).checked,16);
 assert.equal(must(await call('batch',page(0))).checked,16);
 const tamper=page(1);tamper[0].summary='{}';assert.equal((await call('batch',tamper)).reason,'batch-content-mismatch');
 for(let i=1;i<19;i++){
  const r=must(await call('batch',page(i)));if(i===7){await mf.dispose();await open();const h=must(await call('status'));assert.equal(h.checked,128);assert.equal(h.ready,0)}
  assert.equal(r.checked,Math.min(296,(i+1)*16));
 }
 const status=must(await call('status'));assert.equal(status.checked,296);assert.equal(status.population,25000000);
 // A silently altered row must not activate; restoring the original exact row
 // is only a local fixture action, not an offered import capability.
 await db.prepare("UPDATE nb_district SET state=json_set(state,'$.revision',1) WHERE idx=12").run();
 assert.equal((await call('final')).reason,'seed-incomplete-or-conflict');
 await db.prepare("UPDATE nb_district SET state=(SELECT state FROM nb_seed_receipt WHERE idx=12) WHERE idx=12").run();
 await db.prepare('CREATE TABLE unrelated(id INTEGER)').run();assert.equal((await call('final')).reason,'not-dedicated-schema');
 await db.prepare('DROP TABLE unrelated').run();
 const done=must(await call('final'));assert.equal(done.ready,1);assert.equal(done.checked,296);assert.equal(done.population,25000000);
 assert.equal(must(await call('final')).alreadyReady,true);assert.equal((await call('batch',page(0))).reason,'already-active-no-seed-write');
 assert.equal((await db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='nb_seed_receipt'").first()).n,0);
 console.log(JSON.stringify({manifestSHA:done.manifestSHA,ready:1,checked:296,population:25000000,formal:false}));
});
