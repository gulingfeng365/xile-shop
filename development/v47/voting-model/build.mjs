import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const sha=b=>createHash('sha256').update(b).digest('hex');
const file=x=>new URL(x,import.meta.url),read=x=>readFileSync(file(x),'utf8');
const registry=JSON.parse(read('../registry/manifest.json')),meta=registry.manifest;
assert.equal(registry.pin.manifest,'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e');
assert.equal(sha(JSON.stringify(meta)),registry.pin.manifest);
assert.equal(sha(read('../registry/world-political-registry.js')),registry.artifact);
const generator=read('../../../v40/pop-bench/civ38/pop/index.mjs'),policy=read('../../policy-npc/policy-engine.js'),parts=read('../../npc-politics-25m/results/source-ranges.json');
assert.equal(sha(generator),meta.sourceHash);assert.equal(sha(parts),meta.metadataSha256);
assert.equal(sha(policy),'af71db30b622478639e8c14d2332b6767ead7b285587aa7be2dca7a06d514121');
const slice=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x);assert(x>=0&&y>x);return s.slice(x,y).replaceAll('export ','').trim()};
const starts=JSON.parse(parts).map((r,i)=>{assert.equal(r.first,i*50000);assert.equal(r.ordinal,i);return r.sourceFirstIndex});
assert.equal(starts.length,500);starts.push(meta.sources);
const key=parseInt(sha(meta.schema+'|'+meta.seed).slice(0,8),16);
const text=read('engine.in').replace('/*CIV38*/',()=>[
  slice(generator,'function mix(x)','export function indexOfCid'),
  slice(generator,'function household(i)','function born('),
  'const key='+key+', starts=['+starts.join(',')+'];'
].join('\n')).replace('/*POLICY*/',()=>slice(policy,'export const MODEL','const mix=(a,b)')).replace('/*DIGEST*/',registry.pin.manifest);
assert(!text.includes('function trial')&&!text.includes('politicalNpcCatalog('));
const output=text.replace('/*VERSION*/',sha(text));writeFileSync(file('world-voting-model.js'),output);
const rec={code:sha(output),parser:sha(policy),population:sha(generator),ranges:sha(parts),registry:registry.artifact,registryDigest:registry.pin.manifest,source:sha(text)};
writeFileSync(file('model-pins.json'),JSON.stringify(rec,null,2)+'\n');console.log(rec);
