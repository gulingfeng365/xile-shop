import {SourceTextModule,SyntheticModule} from 'node:vm';
import fs from 'node:fs';
import posix from 'node:path/posix';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const files=JSON.parse(fs.readFileSync(0,'utf8'));
const here=new URL('./',import.meta.url);
const read=n=>fs.readFileSync(new URL(n,here));
const hash=b=>createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(read('manifest.json'));
const base=read('r141.worker.mjs'),buffer=read('r141-rail31f3163.candidate.mjs');
assert.equal(hash(base),manifest.baseline.sha256);
assert.equal(hash(buffer),manifest.candidate.sha256);
assert.equal(manifest.baseline.sha256,'2f0df43efbbd84efcba1dae475db4677b5cfd9330b1649e338bfc7ae78e4b9af');
assert.equal(manifest.candidate.source,'31f316386cc834a0fe6352cd0f367b819a1ad9f9');
const src=buffer.toString('utf8'), at=src.indexOf('{"/open-world.html":"H4sI');
const tail=src.indexOf(',UM=Ga(Ha(qu));export{UM as default};',at);
const pack=JSON.parse(src.slice(at,tail));
const asset=n=>gunzipSync(Buffer.from(pack[n],'base64')).toString('utf8');
for(const [n,d] of Object.entries(manifest.changedAssets))
 assert.equal(hash(Buffer.from(asset(n))),d.candidateSha256,n);
for(const n of ['/city2d.js','/city2d-transit.js','/city2d-rail-resume.js','/city2d-online.js','/city2d-terminal.js','/city2d-g102-cabin.js'])
 new SourceTextModule(asset(n),{identifier:'file:///compiled-r141-validation'+n});
new SourceTextModule(base.toString('utf8'),{identifier:'file:///compiled-r141-validation/baseline.mjs'});
const cm=new SourceTextModule(src,{identifier:'file:///compiled-r141-validation/candidate.mjs'});
await cm.link(id=>{throw Error('packed Worker dependency not self-contained: '+id)});
globalThis.fetch=async()=>{throw Error("a live network fetch is disabled in isolated Worker validation")};
await cm.evaluate();
const deployedApp=cm.namespace.default;
assert.equal(typeof deployedApp.fetch,'function');
const root='file:///xile-source/';
const cache=new Map();
const normalize=u=>new URL(u,root).pathname.slice('/xile-source/'.length);
const asSynthetic=(content,id)=>{const keys=Object.keys(content);return new SyntheticModule(keys,function(){for(const k of keys)this.setExport(k,content[k]);},{identifier:id})};
const wrapped=asSynthetic({world63OwnerEntry:()=>deployedApp},'file:///compiled-r141-validation/entry-wrapper.mjs');
function exactRead(path,options){
 const k=path instanceof URL?normalize(path.href):posix.normalize(String(path)).replace(/^\/xile-source\//,'');
 const n=k.startsWith('site/')?'/'+k.slice(5):null;
 const raw=n&&Object.hasOwn(pack,n)?asset(n):files[k];
 if(typeof raw!=='string')throw Error('missing pinned fixture '+k);
 return options==='utf8'||options?.encoding==='utf8'?raw:Buffer.from(raw);
}
const proof={
 old:" const oldPosition=pos();",
 oldWithHall:" const oldPosition=pos();\n assert.equal(arrived.ordinaryIndoorReturn?.room,oldPosition.room,'original R141 station-hall GET recovers the old position before new ACK');",
 ack:" assert.deepEqual({...pos()},sample);",
 ackWithHall:" assert.deepEqual({...pos()},sample);\n const confirmedHall=await get(refresh);\n assert.equal(confirmedHall.ordinaryIndoorReturn?.room,sample.room,'R141 station projection acknowledges the actual new station');",
 close:"\n db.close()\n",
 closeWithAssets:"\n const reqAsset=path=>app.fetch(new Request('https://example.invalid'+path,{headers:{\n  Accept:'text/html',Cookie:'__Host-xile_session='+refresh\n }}),env);\n const page=await reqAsset('/open-world');\n assert.equal(page.status,200);\n assert.match(await page.text(),/city2d\\.js\\?v=w63owner2-r141-rail31f3163/);\n const actual=await reqAsset('/world63-assets/city2d.js?v=w63owner2-r141-rail31f3163');\n assert.equal(actual.status,200);\n assert.match(actual.headers.get('cache-control'),/no-store/);\n const js=await actual.text();\n assert.match(js,/restoreRailPlacement/);\n assert.match(js,/restoreOrdinaryIndoorHall/);\n assert.match(js,/resolveSafeDestination/);\n db.close()\n"
};
function module(k){
 if(cache.has(k))return cache.get(k);
 let source=files[k];
 if(typeof source!=='string')throw Error('archive module missing '+k);
 if(k==='site/city2d-rail-resume.js')source=asset('/city2d-rail-resume.js');
 if(k==='development/society/world63-rail-resume.test.mjs')
  for(const [a,b] of [[proof.old,proof.oldWithHall],[proof.ack,proof.ackWithHall],[proof.close,proof.closeWithAssets]]){
   assert.equal(source.split(a).length,2,'pinned rail test anchor moved');
   source=source.replace(a,b);
  }
 const m=new SourceTextModule(source,{identifier:new URL(k,root).href,initializeImportMeta(v){v.url=new URL(k,root).href}});
 cache.set(k,m);return m;
}
const resolver=async(s,r)=>{
 if(s==='./world63-owner-entry.mjs'&&/world63-.*rail.*test\.mjs$/.test(r.identifier))return wrapped;
 if(s.startsWith('node:')){
  if(!cache.has(s))cache.set(s,(async()=>{
   const imported=await import(s);
   return asSynthetic(s==='node:fs'?{...imported,readFileSync:exactRead}:imported,s);
  })());
  return cache.get(s);
 }
 return module(normalize(new URL(s,r.identifier).href));
};
test('full R141 worker and changed packaged assets parse and retain release-pinned runtime and 7 touched assets',()=>{
 assert.deepEqual(Object.keys(manifest.changedAssets).sort(),['/city2d-g102-cabin.js','/city2d-online.js','/city2d-rail-resume.js','/city2d-terminal.js','/city2d-transit.js','/city2d.js','/open-world.html'].sort());
 assert.ok(manifest.exactWholeWorkerReversal);
 assert.equal(manifest.backendHunks.length,3);
});
for(const k of ['tools/city2d-rail-arrival-resume.test.mjs','development/society/world63-rail-resume.test.mjs','development/society/world63-legacy-rail-arrival.test.mjs']){
 const m=module(k);
 if(m.status==='unlinked')await m.link(resolver);
 if(m.status==='linked')await m.evaluate();
}
console.log('Isolated assembled R141 Worker:',manifest.candidate.sha256,'with fully pinned R141 base:',manifest.baseline.sha256);
