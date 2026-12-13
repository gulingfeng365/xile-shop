import assert from 'node:assert/strict';
const D1_WRITES=50_000_000;
const WORKER_MEMORY_MIB=128, REAL_DAYS=30, GAME_SPEED=50;
const sample={source:'Cloudflare D1 Analytics · 24 h, not a billing statement',start:'2026-12-12T17:15:00Z',end:'2026-12-13T17:15:00Z',wallet:{bytes:434176,read:14912,write:448},elections:{bytes:61440,read:209,write:51},workersRequests:null,workersCpuMs:null,billingPeriod:null,remaining:null,activeBudgetAlerts:1};
const input=[10_000,100_000,1_000_000,5_000_000,10_000_000];
const steady=input.map(population=>{
 const theoretical=population*REAL_DAYS*GAME_SPEED;
 return {population,realDays:REAL_DAYS,simulatedDays:REAL_DAYS*GAME_SPEED,oneRowPerNpcPerGameDay:theoretical,shareOfMonthlyD1Writes:theoretical/D1_WRITES};
});
assert.equal(steady[2].oneRowPerNpcPerGameDay,1_500_000_000);
assert.equal(steady[3].shareOfMonthlyD1Writes,150);
assert.equal(sample.wallet.read+sample.elections.read,15121);
assert.equal(sample.wallet.write+sample.elections.write,499);
assert(267.69>WORKER_MEMORY_MIB&&186.81>WORKER_MEMORY_MIB);
const report={sample,thresholds:{warn:70,limitOptional:80,pauseExperiments:90},publishedQuotaReference:{
  dynamicRequestsPerMonth:10_000_000,cpuMsPerMonth:30_000_000,
  d1RowsReadPerMonth:25_000_000_000,d1RowsWrittenPerMonth:D1_WRITES,
  d1IncludedStorageGB:5,d1PerDatabaseMaxGB:10,workerMemoryMiB:WORKER_MEMORY_MIB,
  doRequestsPerMonth:1_000_000,doGbSecondsPerMonth:400_000,
  queueStandardOpsPerMonth:1_000_000,
  source:[
   'https://developers.cloudflare.com/workers/platform/pricing/',
   'https://developers.cloudflare.com/workers/platform/limits/',
   'https://developers.cloudflare.com/d1/platform/limits/',
   'https://developers.cloudflare.com/durable-objects/platform/pricing/',
   'https://developers.cloudflare.com/queues/platform/pricing/'
  ]},steady,hypothesis:'one write per NPC per game day, no index or metadata overhead; sizing floor only'};
console.log(JSON.stringify(report,null,2));
