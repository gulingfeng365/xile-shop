// Static source-only: node inspect.mjs <exact archive checkout c8fab364...>
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {reviewAssembly} from './review.mjs';
const archive=process.argv[2];assert(archive,'exact original hydrology archive checkout required');
const e=JSON.parse(readFileSync(new URL('./proof.json',import.meta.url),'utf8'));
const git=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const prior='development/map-versioning/rebuild/review/evidence/dormant-typed-river-reach-compiler-v1/';
function original(file,path){const b=readFileSync(new URL(file,import.meta.url));assert.equal(git(b),e.source.pins[path],path);return b}
original('../../../river-reach-compiler.mjs','development/map-versioning/rebuild/river-reach-compiler.mjs');
const profile=JSON.parse(original('../dormant-typed-river-reach-compiler-v1/profile.json',prior+'profile.json'));
const priorProof=JSON.parse(original('../dormant-typed-river-reach-compiler-v1/proof.json',prior+'proof.json')).proof;
const hydrologyBytes=readFileSync(join(archive,'design/world/hydrology.json'));assert.equal(git(hydrologyBytes),e.source.hydrologyGitBlob);
const hydrology=JSON.parse(hydrologyBytes),result=reviewAssembly({hydrology,profile,priorProof});
assert.deepEqual(result,e.proof);
console.log(JSON.stringify(result));
