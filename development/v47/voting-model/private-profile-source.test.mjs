import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {compilePinnedC38PrivateSource,loadPinnedC38PrivateSource,C38_MANIFEST} from './private-profile-source.mjs';

const path=process.env.XILE_C38_WORKER??new URL('../../../site/_worker.js',import.meta.url);
const worker=readFileSync(path,'utf8');
const epoch=1767225600000,later=1810000000000;
const stack=await loadPinnedC38PrivateSource(path);
const prefix='// Build integrity only. No official roll, eligibility, ballot, database or signing capability.\n';
const suffix='  return [read,status];\n})();\n';
const i=worker.indexOf(prefix), j=worker.indexOf(suffix,i)+suffix.length;
const reference=new Function(worker.slice(i,j)+'\nreturn {politicalNpcCatalog,politicalRegistryStatus};')();
test('pinned signed public catalogue has bit-for-bit C38 public profile fields and private slot basis',async()=>{
 assert.equal((await reference.politicalRegistryStatus()).digest,C38_MANIFEST);
 assert.equal(stack.pins.total,25_000_000);assert.equal(stack.pins.officialVoting,false);
 assert.equal(stack.pins.liveState,false);
 for(const worldMs of [epoch,later]){
  for(const ordinal of [1,2,499,500,501,49_999,50_000,50_001,12_500_000,24_999_999,25_000_000]){
   const p=await reference.politicalNpcCatalog(ordinal,worldMs), r=stack.read(ordinal,worldMs);
   for(const k of Object.keys(p.profile))assert.equal(r.profile[k],p.profile[k],k);
   assert.equal(r.profile.adult,p.profile.age>=18);
   assert.equal(r.profile.sourceIndex,Number(r.uid.slice(2))-1);
   assert.equal(r.profile.sourceSlot,r.profile.sourceIndex-r.profile.householdIndex);
   assert.equal(r.profile.censusTier,'political');
   assert.ok(Number.isSafeInteger(r.profile.incomeBaseline)&&r.profile.incomeBaseline>=0);
  }
 }
});
test('strictly no access to private fields from public closure and no fake live data',async()=>{
 const p=await reference.politicalNpcCatalog(1,epoch);
 assert.deepEqual(Object.keys(p.profile).sort(),['age','birthMs','cid','district','education','occupation','priority','role','station']);
 const q=stack.read(1,epoch).profile;
 for(const k of ['actualSalary','liveParty','registeredVoter','liveAlive','currentHome','privateEvents','officialVote','turnoutHistory','bankBalance'])assert.equal(k in q,false);
 assert.throws(()=>stack.read(1),/worldMs/);
 await assert.rejects(compilePinnedC38PrivateSource({workerSource:worker.replace('const signature=','const changedSignature=')}),/registry-wrapper-sha-mismatch/);
 await assert.rejects(compilePinnedC38PrivateSource({workerSource:worker.replace('const income=Math.round','const income=Math.floor')}),/registry-wrapper-sha-mismatch/);
});
test('streaming exactly reproduces indexed lookups across checkpoint, shard and final edges',()=>{
 for(const [first,count] of [[498,6],[49_998,6],[99_999,5],[24_999_995,6]]){
  const rows=[...stack.range(first,count,later)];
  assert.equal(rows.length,count);
  for(const [k,row] of rows.entries())assert.deepEqual(row,stack.read(first+k,later));
 }
 assert.throws(()=>stack.range(25_000_000,2,later),/last ordinal/);
 assert.throws(()=>stack.range(1,50_001,later),/count/);
 assert.throws(()=>stack.range(1,1,0),/worldMs/);
});
test('bounded 50,000 baseline profiles remain unique and reproducible across a full shard',t=>{
 const start=performance.now();
 let prior=-1,n=0,adults=0;
 for(const row of stack.range(150_001,50_000,later)){
  assert.equal(row.ordinal,150_001+n++);
  assert.ok(row.profile.sourceIndex>prior);
  prior=row.profile.sourceIndex;
  adults+=Number(row.profile.adult);
 }
 assert.equal(n,50_000);assert.ok(adults>25_000&&adults<50_000);
 t.diagnostic('isolated 50,000-profile baseline scan, '+Math.round(performance.now()-start)+'ms; this does not measure production storage, event, or scheduler cost');
});
