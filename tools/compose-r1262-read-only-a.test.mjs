// Same actual original source inspection; no game, page, network or data writes.
import fs from'node:fs';import assert from'node:assert/strict';import{spawnSync}from'node:child_process';import{gunzipSync}from'node:zlib';
import{stageR1262AForInspection,prepareR1262A}from'./compose-r1262-read-only-a.mjs';
const [entryPath,scenePath,statisticsPath]=process.argv.slice(2);if(!entryPath||!scenePath||!statisticsPath)throw Error('exact active R1262 entry, scene readout and statistics files required');
const [entry,scene,statistics]=[entryPath,scenePath,statisticsPath].map(p=>fs.readFileSync(p,'utf8'));const input={entry,scene,statistics};const {modules,proof}=await stageR1262AForInspection(input);
assert.equal(proof.candidateFrame,null);assert.equal(proof.candidateRosterSHA,null);const packed=modules.get('world63-map296-entry.mjs');
const unpack=e=>new Map([...e.matchAll(/"(\/[^"\n]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].flatMap(m=>{try{return[[m[1],gunzipSync(Buffer.from(m[2],'base64')).toString()]]}catch{return[]}}));
const a=unpack(entry),b=unpack(packed);assert.equal(a.size,186);assert.equal(b.size,186);const changed=[...b].filter(([n,v])=>a.get(n)!==v).map(([n])=>n);assert.equal(changed.length,8);let tested=0;
for(const x of [...modules.values(),...changed.map(k=>b.get(k))]){const r=spawnSync(process.execPath,['--input-type=module','--check'],{input:x});assert.equal(r.status,0,r.stderr.toString());tested++}
let refs=0;for(const [k,v]of b)for(const child of changed){const regex=new RegExp("(?:from\\s*|import\\s*\\(\\s*|import\\s*)['\"](?:\\./)?"+child.slice(1).replaceAll('.','\\.')+"(?:\\?[^'\"]*)?['\"]",'g');for(const m of v.matchAll(regex)){assert.ok(m[0].includes('r1262-readonly-scene-route-clock-a-v1'),k+' -> '+child);refs++}}
assert.equal(refs,11);assert.equal(tested,11);assert.equal(proof.mayDeploy,false);
await assert.rejects(stageR1262AForInspection({...input,entry:entry+'x'}));await assert.rejects(stageR1262AForInspection({...input,scene:scene+'x'}));await assert.rejects(prepareR1262A({originalModules:modules,observed:{mainModule:'worker.js'}}));
console.log('ACTUAL A LOCAL SYNTAX',tested,'source modules & leaves; exact actual candidate CF source hashes; 11 real cache refs; no QA or deployment.');
