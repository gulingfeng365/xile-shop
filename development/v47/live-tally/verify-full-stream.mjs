import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mergeReports} from './npc-v2-shard-bench-merge.mjs';
const j=p=>JSON.parse(readFileSync(p,'utf8'));
const reports=Array.from({length:8},(_,i)=>j('full-stream/'+i+'.json'));
const result=mergeReports(reports,{requireComplete:true});
const original=j('npc-v2-shard-bench.synthetic-result.json');
assert.equal(result.verifiedParts,500);
assert.equal(result.orderedShardDigest,original.orderedShardDigest);
for(const [field,value] of Object.entries(result.counts))assert.equal(value,original.counts[field],field);
assert.throws(()=>mergeReports([...reports,reports[0]],{requireComplete:true}),/duplicate/);
assert.throws(()=>mergeReports(reports.slice(1),{requireComplete:true}),/missing/);
const forged=structuredClone(reports[0]);
forged.shards[0].yes++;
assert.throws(()=>mergeReports([forged,...reports.slice(1)],{requireComplete:true}),/invalid turnout/);
const all=reports.flatMap(r=>r.shards).sort((a,b)=>a.part-b.part);
const samples=j('full-stream/boundary-replay.json');
for(const r of samples) for(const x of r.shards){
 for(const k of ['part','processed','registered','yes','no','abstain','evidenceHash'])assert.equal(x[k],all[x.part][k],k);
}
const sorted=all.map(r=>r.elapsedMs).sort((a,b)=>a-b);
const peakRssKiB=Math.max(...reports.map(r=>r.peakRssKiB));
const elapsedSeconds=Number(readFileSync('full-stream/elapsed-seconds.txt','utf8'));
const summedCpuSeconds=+(all.reduce((a,b)=>a+b.cpuMs,0)/1000).toFixed(3);
console.log(JSON.stringify({...result,parameters:{workerProcesses:8,perProcessOldSpaceLimitMiB:96},elapsedSeconds,
  peakRssKiB,summedCpuSeconds,medianShardMs:sorted[249],p95ShardMs:sorted[474],maxShardMs:sorted[499],
  independentBoundaryReplayParts:samples.flatMap(r=>r.shards.map(x=>x.part)).sort((a,b)=>a-b),
  priorDigestMatch:true,rejectsDuplicateMissingAndMutation:true},null,2));
