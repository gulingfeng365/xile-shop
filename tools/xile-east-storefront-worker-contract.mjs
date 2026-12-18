import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [baseline,candidate,recipe]=process.argv.slice(2);
if(!baseline||!candidate||!recipe)throw new Error('usage: node tools/xile-east-storefront-worker-contract.mjs <base> <candidate> <recipe>');
const j=JSON.parse(readFileSync(recipe,'utf8'));
const cfg={"SOCIETY": "enabled", "WORLD63_DUAL_PHASE": "cutover-v1", "WORLD63_OWNER_ROLLOUT": "owner-approved-v1"};
const hash=v=>createHash('sha256').update(v).digest('hex');
const old=(await import(pathToFileURL(baseline).href)).default,newer=(await import(pathToFileURL(candidate).href)).default;
const call=(w,p,method='GET')=>w.fetch(new Request('https://xn--fjqs1p.shop/world63-assets'+p+'?v='+j.moduleTag,{method}),cfg,{});
test('old and new actual Worker route exact byte asset pairs; private headers unchanged',async()=>{
 for(const [p,v] of Object.entries(j.assets)){
  const a=await call(old,p),b=await call(newer,p);
  for(const r of [a,b]){
   assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'private, no-store');
   assert.match(r.headers.get('Content-Type'),/^text\/javascript/);
  }
  assert.equal(hash(await a.text()),v.beforeSha256);assert.equal(hash(await b.text()),v.afterSha256);
 }
});
test('added helper resolves, dependencies unchanged, forbidden method remains forbidden',async()=>{
 const n=j.newAsset.path,v=await call(newer,n),s=await v.text();
 assert.equal((await call(old,n)).status,404);assert.equal(v.status,200);assert.equal(hash(s),j.newAsset.sha256);
 for(const p of j.newAsset.requires){
  assert.ok(s.includes(p.slice(1)+'?v='+j.moduleTag));
  const a=await call(old,p),b=await call(newer,p);assert.equal(a.status,200);assert.equal(b.status,200);
  assert.equal(hash(await a.text()),hash(await b.text()));
 }
 assert.equal((await call(newer,n,'POST')).status,405);
});
