import{readFileSync}from'node:fs';import{gunzipSync}from'node:zlib';import{spawnSync}from'node:child_process';import{createHash}from'node:crypto';import assert from'node:assert/strict';
import{prepareSurfaceOwners}from'./compose-r1263-civilian-visual-surface-full.mjs';
import{stageR1263AreaLabelsEntry,accessEdits,cityEdits}from'./compose-r1263-measured-area-labels.mjs';
import{combineAreaEntry,expectedVisualSurfaceWithAreaLabels}from'./compose-r1263-visual-surface-with-area-labels.mjs';
const [entryPath,workerPath]=process.argv.slice(2),entry=readFileSync(entryPath,'utf8'),worker=readFileSync(workerPath,'utf8'),H=x=>createHash('sha256').update(x).digest('hex'),s=await prepareSurfaceOwners(entry,worker),a=await stageR1263AreaLabelsEntry(entry),c=await combineAreaEntry(entry,s.entry,a.entry,accessEdits,cityEdits),p=expectedVisualSurfaceWithAreaLabels;
assert.equal(H(c.entry),p.candidate.changed.find(x=>x.name==='world63-map296-entry.mjs').sha);assert.equal(H(s.worker),p.candidate.changed.find(x=>x.name==='worker.js').sha);
assert.deepEqual(c.leaves,p.leaves);assert.deepEqual(c.spanProof,p.spanProof);assert.ok(c.bothOrdersSame&&c.exactPackedInverse);
assert.ok(c.spanProof.filter(x=>x.kind==='semantic').every(x=>x.original===x.surface&&x.area===x.combined));assert.equal(c.spanProof.filter(x=>x.kind==='semantic').length,4);
function asset(owner,n){const k=JSON.stringify('/'+n)+':"',i=owner.indexOf(k)+k.length;return gunzipSync(Buffer.from(owner.slice(i,owner.indexOf('"',i)),'base64')).toString()}
const check=[c.entry,s.worker,...c.leaves.map(x=>asset(c.entry,x.name)),asset(s.worker,'city2d-world-calendar.js')];for(const raw of check){const q=spawnSync(process.execPath,['--input-type=module','--check'],{input:raw,encoding:'utf8'});assert.equal(q.status,0,q.stderr)}
await assert.rejects(()=>combineAreaEntry(entry,s.entry,a.entry+' ',accessEdits,cityEdits),/parent only declared original packed slots/);
console.log(JSON.stringify({actualEntry:H(c.entry),actualWorker:H(s.worker),fullSyntax:check.length,exactAreaSemanticSpans:4,sharedCacheSpans:3,bothParentOrdersSame:true,exactInverse:true,tamperedParentRejected:true,sourceOnly:true,officialAcceptance:false}));
