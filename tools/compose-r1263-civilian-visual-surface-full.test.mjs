import{readFileSync}from'node:fs';import{gunzipSync}from'node:zlib';import{spawnSync}from'node:child_process';import{createHash}from'node:crypto';import assert from'node:assert/strict';
import{prepareSurfaceOwners,expectedSurfaceProof}from'./compose-r1263-civilian-visual-surface-full.mjs';
const [entryPath,workerPath]=process.argv.slice(2),entry=readFileSync(entryPath,'utf8'),worker=readFileSync(workerPath,'utf8'),H=x=>createHash('sha256').update(x).digest('hex'),r=await prepareSurfaceOwners(entry,worker),p=expectedSurfaceProof;
assert.equal(H(r.entry),p.candidate.changed.find(x=>x.name==='world63-map296-entry.mjs').sha);assert.equal(H(r.worker),p.candidate.changed.find(x=>x.name==='worker.js').sha);
assert.deepEqual(r.leaves,p.leaves);assert.deepEqual(r.edgeProof,p.edges);assert.ok(r.allOrdersSame&&r.exactPackedInverse);
function asset(owner,n){const k=JSON.stringify('/'+n)+':"',i=owner.indexOf(k)+k.length;return gunzipSync(Buffer.from(owner.slice(i,owner.indexOf('"',i)),'base64')).toString()}
const check=[r.entry,r.worker,...r.allNames.map(n=>asset(r.entry,n)),asset(r.worker,'city2d-world-calendar.js')];for(const s of check){const q=spawnSync(process.execPath,['--input-type=module','--check'],{input:s,encoding:'utf8'});assert.equal(q.status,0,q.stderr)}
await assert.rejects(()=>prepareSurfaceOwners(entry+' ',worker),/exact source owner original/);
console.log(JSON.stringify({actualEntry:H(r.entry),actualWorker:H(r.worker),fullSyntax:check.length,allThreeParentOrdersSame:true,exactInverse:true,tamperedOwnerRejected:true,sourceOnly:true,officialAcceptance:false}));