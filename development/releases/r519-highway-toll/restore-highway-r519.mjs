// Offline reconstruction of exact pinned R519 toll candidate. Pass directory
// containing authorized original eight .mjs modules and output directory.
// Never downloads/deploys, changes bindings or mutates database.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync,mkdirSync,copyFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const sha=x=>createHash('sha256').update(x).digest('hex');
const here=dirname(fileURLToPath(import.meta.url));
const [base,out]=process.argv.slice(2);
assert.ok(base&&out,'Usage: node restore-highway-r519.mjs R519_MODULES OUTPUT_DIRECTORY');
const proof=JSON.parse(readFileSync(join(here,'highway-r519-proof.json'),'utf8'));
const raw=gunzipSync(Buffer.from(readFileSync(join(here,'highway-r519-delta.json.gz.base64'),'utf8').trim(),'base64'));
assert.equal(sha(raw),proof.deltaSha);
const patch=JSON.parse(raw);
const modules=readdirSync(base).filter(f=>f.endsWith('.mjs')).sort();
assert.deepEqual(modules,Object.keys(proof.base).sort());
for(const module of modules)assert.equal(sha(readFileSync(join(base,module))),proof.base[module],module);
let main=readFileSync(join(base,'worker.mjs'),'utf8');
assert.equal(sha(main),patch.source);
let previous=main.length;
for(const d of patch.delta){assert.ok(d.offset+d.length<=previous);main=main.slice(0,d.offset)+d.next+main.slice(d.offset+d.length);previous=d.offset}
assert.equal(sha(main),patch.target);
mkdirSync(out,{recursive:true});
for(const module of modules){
 if(module==='worker.mjs')writeFileSync(join(out,module),main);
 else copyFileSync(join(base,module),join(out,module));
 assert.equal(sha(readFileSync(join(out,module))),proof.after[module],module);
}
console.log(JSON.stringify({moduleCount:modules.length,main:patch.target,delta:sha(raw)}));
