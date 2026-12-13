// Merge reports produced by npc-v2-shard-bench.mjs without double-counting.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const scalar=['processed','registered','yes','no','abstain'];
const scope='local synthetic 16-axis receipt benchmark; not production or Cloudflare capacity';
const topology={population:25_000_000,shardSize:50_000,shards:500};
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const eq=(a,b,message)=>assert.deepEqual(a,b,message);
const sums=xs=>Object.fromEntries(scalar.map(key=>[key,xs.reduce((a,x)=>a+x[key],0)]));
export function mergeReports(reports,{requireComplete=false}={}){
 const parts=new Map();
 assert(Array.isArray(reports)&&reports.length>=1&&reports.length<=500,'invalid report count');
 for(const r of reports){
  assert(r.scope===scope&&r.activeAxes===16&&r.noOutputIndividualVotes===true,'wrong benchmark scope');
  eq(r.topology,topology,'wrong topology');
  const {start,count,shardFirst,shardLast}=r.chunk??{};
  assert(Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(count)&&count>=1&&start+count<=500,'wrong chunk range');
  eq([shardFirst,shardLast],[start,start+count-1],'wrong chunk boundaries');
  assert(Array.isArray(r.shards)&&r.shards.length===count,'wrong number of shard records');
  for(const [i,x] of r.shards.entries()){
   assert(x.part===start+i&&!parts.has(x.part),'duplicate or unordered ordinal');
   assert(typeof x.evidenceHash==='string'&&/^[a-f0-9]{64}$/.test(x.evidenceHash),'invalid receipt evidence hash');
   assert(scalar.every(k=>Number.isSafeInteger(x[k])&&x[k]>=0&&x[k]<=50000),'invalid aggregate');
   assert(x.processed===50000&&x.registered<=x.processed&&x.registered===x.yes+x.no+x.abstain,'invalid turnout reconciliation');
   parts.set(x.part,x);
  }
  eq(r.counts,sums(r.shards),'chunk aggregate mismatch');
  eq(r.chunkDigest,hash(r.shards.map(x=>[x.part,x.evidenceHash])),'chunk digest mismatch');
 }
 const covered=[...parts.keys()].sort((a,b)=>a-b),complete=covered.length===500;
 if(requireComplete)assert(complete,'missing one or more of 500 shards');
 const ordered=covered.map(i=>parts.get(i));
 return {scope,topology,activeAxes:16,complete,verifiedParts:covered.length,counts:sums(ordered),
  orderedShardDigest:hash(ordered.map(x=>[x.part,x.evidenceHash])),noOutputIndividualVotes:true};
}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]){
 const args=process.argv.slice(2),requireComplete=args[0]==='--complete';
 const files=requireComplete?args.slice(1):args;
 process.stdout.write(JSON.stringify(mergeReports(files.map(f=>JSON.parse(readFileSync(f,'utf8'))),{requireComplete}))+'\n');
}

