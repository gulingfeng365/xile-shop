// Pure exact source and packed proof. No alternate runtime, network, DOM, game or writes.
import assert from'node:assert/strict';import fs from'node:fs';import{createHash}from'node:crypto';import{gunzipSync}from'node:zlib';import{spawnSync}from'node:child_process';
import{prepareR1262CabinContinuity,pins}from'./compose-r1262-cabin-continuity.mjs';
const dir=process.argv[2];if(!dir)throw Error('verified actual R1262 artifact directory required');const s=n=>fs.readFileSync(dir+'/'+n,'utf8'),sha=x=>createHash('sha256').update(x).digest('hex');
const entry=s('narrow-ui-combinedNarrowUi-world63-map296-entry.mjs'),roster=JSON.parse(s('r1260-narrow-ui-full-assembly-v1.json')).variants.find(q=>q.id==='combinedNarrowUi').completeCandidateRoster;
const registeredSource=s('stage-r1260-registered-cabin-observation-v2.mjs'),input={entry,roster,registeredSource,observedVersionId:pins.versionId,observedMainModule:pins.mainModule};
const o=prepareR1262CabinContinuity(input);assert.equal(sha(o.packed),pins.candidateEntry);assert.equal(sha(JSON.stringify(o.roster)+'\n'),pins.candidateRoster);
const unpack=e=>new Map([...e.matchAll(/"(\/[^"\n]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].flatMap(m=>{try{return[[m[1],gunzipSync(Buffer.from(m[2],'base64')).toString()]]}catch{return[]}}));
const a=unpack(entry),b=unpack(o.packed);assert.equal(a.size,186);assert.equal(b.size,186);const changed=[...b].filter(([n,v])=>a.get(n)!==v).map(([n])=>n).sort();assert.deepEqual(changed,['/city2d-rebuild-vehicle-resume.js','/city2d.js']);const edges=[...b].flatMap(([n,v])=>[...v.matchAll(/city2d-rebuild-vehicle-resume\.js[^'"\s]*/g)].map(x=>[n,x[0]]));assert.deepEqual(edges,[['/city2d.js','city2d-rebuild-vehicle-resume.js?v=unsigned-cabin-passive-e46f4d78eca6']]);
for(const x of [o.city,o.resume,o.packed])assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:x}).status,0);
assert.ok(o.city.includes('A historical unsigned cabin is local observation, not a world position.')&&o.city.includes('当前正式角色可以继续操作。'));assert.ok(!o.city.includes('dialog.showModal();draw();return dialog;'));
assert.equal(o.roster.filter((q,i)=>q.sha!==roster[i].sha).length,1);assert.ok(o.evidence.formalPoseAuthorityAdded===false&&o.evidence.officialAcceptance===false);
for(const bad of [{...input,entry:entry+'x'},{...input,observedMainModule:'worker.js'},{...input,observedVersionId:'stale'},{...input,registeredSource:registeredSource+'x'}])assert.throws(()=>prepareR1262CabinContinuity(bad));
console.log('R1262 exact local cabin observation 2 packed leaves/1 module/72 roster, 186 resources, 3 syntax, same original cache; source only, no gameplay.');
