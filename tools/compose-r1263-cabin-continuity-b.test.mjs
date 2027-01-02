// Exact R1263 source only. No game, browser, network, DOM or formal writes.
import fs from'node:fs';import assert from'node:assert/strict';import{spawnSync}from'node:child_process';import{gunzipSync}from'node:zlib';import{createHash}from'node:crypto';
import{stageR1263BForInspection,prepareR1263B}from'./compose-r1263-cabin-continuity-b.mjs';
const entry=fs.readFileSync(process.argv[2],'utf8'),sha=x=>createHash('sha256').update(x).digest('hex');assert.equal(sha(entry),'966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d');
const q=await stageR1263BForInspection(entry),packed=q.modules.get('world63-map296-entry.mjs');assert.equal(sha(packed),'4eaffb039693a449d839c40f55dfbdfdf21a47a212f274a932b163dc091e3b25');
const unpack=e=>new Map([...e.matchAll(/"(\/[^"\n]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].flatMap(m=>{try{return[[m[1],gunzipSync(Buffer.from(m[2],'base64')).toString()]]}catch{return[]}})),a=unpack(entry),b=unpack(packed);assert.equal(a.size,186);assert.equal(b.size,186);const changed=[...b].filter(([n,v])=>a.get(n)!==v).map(([n])=>n).sort();assert.deepEqual(changed,['/city2d-rebuild-vehicle-resume.js','/city2d.js']);
for(const x of [packed,...changed.map(k=>b.get(k))]){const r=spawnSync(process.execPath,['--input-type=module','--check'],{input:x});assert.equal(r.status,0,r.stderr.toString());}
const edges=[...b].flatMap(([n,v])=>[...v.matchAll(/city2d-rebuild-vehicle-resume\.js[^'"\s]*/g)].map(x=>[n,x[0]]));assert.deepEqual(edges,[['/city2d.js','city2d-rebuild-vehicle-resume.js?v=unsigned-cabin-passive-e46f4d78eca6']]);
assert.equal(q.proof.candidateFrame,null);assert.equal(q.proof.candidateRosterSHA,null);assert.equal(q.proof.mayDeploy,false);
await assert.rejects(stageR1263BForInspection(entry+'x'));await assert.rejects(prepareR1263B({originalModules:q.modules,observed:{mainModule:'worker.js'}}));console.log('R1263 exact source rebase B, 3 syntax, 186 resources/2 changed, prior cache and new sole resume edge, no QA or deployment.');
