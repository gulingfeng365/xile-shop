// Static input only. No imports from the site, no requests or game execution.
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
const read = path => readFileSync(new URL('../' + path, import.meta.url),'utf8');
const entry = read('development/map-versioning/rebuild/official/entry.mjs');
const {revision} = JSON.parse(read('development/map-versioning/rebuild/rail-map/pin.json'));
const source = read('site/city2d.js');
const paths = [...source.matchAll(/import\('\.\/(city2d-rebuild-game\.js\?[^']+)'\)/g)].map(m=>m[1]);
assert.equal(paths.length,2);
const [first,retry] = paths;
assert.match(first,/^city2d-rebuild-game\.js\?v=[A-Za-z0-9._-]+$/);
assert.equal(retry,first+'&retry=1');
assert.match(revision,/^xl-map-02-[a-f0-9]{24}$/);
assert.ok(entry.includes("const streetRevision='"+revision+"';"));
assert.ok(entry.includes("const streetModule='"+first+"';"));
const suffix = '>; rel=modulepreload; as=script; fetchpriority=low';
assert.ok(entry.includes("const streetHint='</world63-assets/national/'+streetRevision+'/'+streetModule+'"+suffix+"';"));
assert.ok(Buffer.byteLength('</world63-assets/national/'+revision+'/'+first+suffix)<1536);
assert.equal(entry.split("next.set('Link',streetHint)").length,2);
const guards = [
  "const page=url.pathname==='/open-world'&&request.method==='GET'",
  'if(res.status!==200)return res;',
  'if(!await playableAccount(env.XILE_DB,user))return res;',
  'if(updated.status!==200)return updated;',
  "if(url.origin===origin&&pin.revision===streetRevision&&!next.has('Link')&&request.headers.get('Save-Data')?.toLowerCase()!=='on')",
  "next.set('Link',streetHint);",
  'return new Response(updated.body,{headers:next,status:200})'
];
let last=-1;
for (const guard of guards) {
  const at=entry.indexOf(guard,last+1);
  assert.ok(at>last,'missing or out-of-order '+guard);
  last=at;
}
console.log('Exact first URL, distinct retry, bounded single hint and response guard order verified.');
