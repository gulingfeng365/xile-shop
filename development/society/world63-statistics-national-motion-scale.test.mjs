// Opt in with XILE_NATIONAL_MOTION_SCALE=1. This intentionally heavy
// acceptance test materializes a separate synthetic, read-only data set per
// origin district. It does not simulate a country in one live D1 database.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {hash} from 'node:crypto';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {populationIndexInfo,populationIndexVersion} from './world63-pop-generated-index.mjs';
import {statisticsFixture} from './world63-statistics-fixture.mjs';
import {batchSize,readStatisticsBatch} from './world63-statistics-batches.mjs';
import {createStatisticsCounter} from './world63-statistics-counter.mjs';

async function districtRun({district,ordinalFirst,ordinalLast,population}) {
  const {sqlite,db,scope}=await statisticsFixture({partitions:0,sample:false,reserved:[]});
  const {epochId,epochAt,worldMs,worldVersion}=scope;
  try {
    const topology=hash('sha256','isolated-statistics-map');
    sqlite.function('test_cid',{deterministic:true},n=>{
      const ref=[populationIndexVersion,epochId,epochAt,String(n).padStart(8,'0')].join(':');
      return 'npc-cid-'+hash('sha256',JSON.stringify(['world63-pop-formal-generated-cid-v1',ref]));
    });
    sqlite.function('test_digest',{deterministic:true},key=>hash('sha256',key));
    sqlite.exec('BEGIN');
    // Every ordinal has one anchor and one committed step. Half the heads
    // are timestamped exactly at the save point, half one second earlier.
    const insertHeads=sqlite.prepare(`WITH RECURSIVE ids(n) AS (
      SELECT CAST(? AS INTEGER) UNION ALL SELECT n+1 FROM ids WHERE n<?)
      INSERT INTO world63_formal_motion_heads
      SELECT ?,?,'generated-npc',n,test_cid(n),1,1,?,?-1000*(n%2),?, ?,25,10,'walk-'||n FROM ids`);
    // Keep native SQLite callbacks in small statements. V8 can release
    // their temporary strings between calls even in the largest district.
    let heads=0,receipts=0;
    const block=16384;
    for(let lo=ordinalFirst;lo<=ordinalLast;lo+=block){
      heads+=insertHeads.run(lo,Math.min(ordinalLast,lo+block-1),epochId,epochAt,worldVersion,worldMs,
        epochAt+1000,topology).changes;
    }
    assert.equal(heads,population);
    const first=sqlite.prepare('SELECT subject_key k FROM world63_formal_motion_heads WHERE rowid=1').get();
    assert.equal(first.k,String(ordinalFirst));
    const insertReceipts=sqlite.prepare(`INSERT INTO world63_formal_motion_receipts
      SELECT epoch_id,epoch_at,subject_kind,subject_key,cid,generation,
       CASE step WHEN 0 THEN 'anchor-'||subject_key ELSE last_request END,step-1,
       CASE step WHEN 0 THEN 'generated-scene-anchor' ELSE 'walk' END,
       world_version,world_ms-1000*(1-step),real_ms-1000*(1-step),topology_hash,
       20,10,20+5*step,10,CASE step WHEN 0 THEN 'origin' ELSE 'direction:east' END,
       test_digest(subject_key||'-'||step)
      FROM world63_formal_motion_heads h CROSS JOIN (SELECT 0 step UNION ALL SELECT 1)
      WHERE h.rowid BETWEEN ? AND ?`);
    for(let lo=1;lo<=population;lo+=block)receipts+=insertReceipts.run(lo,lo+block-1).changes;
    assert.equal(receipts,2*population);
    sqlite.exec('COMMIT;PRAGMA query_only=ON');
    const cursor=sqlite.prepare('SELECT total_changes() n').get().n;
    const start=performance.now();
    const q={section:'population',area:district,population:'index',period:'hour'};
    const merge=createStatisticsCounter(q);
    let match,report;
    const parts=Math.ceil(population/batchSize);
    for(let number=1;number<=parts;number++){
      const res=await readStatisticsBatch(db,{...q,batch:String(number)},{match,clock:{worldMs,paused:true}});
      assert.ok(res.ok,district+' batch '+number+' '+res.code);
      assert.equal(res.body.total,parts);
      assert.equal(res.body.part.events.travelled,res.body.part.events.covered);
      match=res.tag;
      report=merge(res.body,match);
      if(number<parts)assert.equal(report,null);
    }
    const e=report.events;
    assert.equal(e.covered,population);
    assert.equal(e.travelled,population);
    assert.equal(e.moving,Math.floor(ordinalLast/2)-Math.floor((ordinalFirst-1)/2));
    assert.equal(e.commuted,0);
    assert.equal(e.limited,undefined);
    assert.equal(sqlite.prepare('SELECT total_changes() n').get().n,cursor);
    return {district,parts,receipts,covered:e.covered,travelled:e.travelled,moving:e.moving,
      readMs:Math.round(performance.now()-start)};
  } finally {sqlite.close()}
}

if(!isMainThread) {
  for(const d of workerData)parentPort.postMessage(await districtRun(d));
} else test('all 25M walkers and 50M synthetic receipts through the owner count, isolated per district',
  {skip:process.env.XILE_NATIONAL_MOTION_SCALE!=='1',timeout:7200000},async t=>{
    const start=performance.now();
    const {districts}=populationIndexInfo();
    const seen=new Set(),workers=[];
    const totals={covered:0,travelled:0,moving:0,receipts:0,parts:0};
    const tasks=Array.from({length:3},()=>({n:0,jobs:[]}));
    let end=0,checkpoint=2000000;
    for(const d of districts){
      assert.equal(d.ordinalFirst,end+1);
      assert.equal(d.ordinalLast-d.ordinalFirst+1,d.population);
      end=d.ordinalLast;
    }
    assert.equal(end,25000000);
    for(const {district,ordinalFirst,ordinalLast,population} of districts.slice().sort((a,b)=>b.population-a.population)){
      const task=tasks.reduce((a,b)=>a.n<=b.n?a:b);
      task.jobs.push({district,ordinalFirst,ordinalLast,population});
      task.n+=population;
    }
    t.after(async()=>Promise.all(workers.map(w=>w.terminate())));
    await Promise.all(tasks.map(({jobs})=>new Promise((resolve,reject)=>{
      const worker=new Worker(new URL(import.meta.url),{workerData:jobs});
      workers.push(worker);
      worker.on('message',row=>{
        if(seen.has(row.district))return reject(Error('duplicate district'));
        seen.add(row.district);
        for(const k of Object.keys(totals))totals[k]+=row[k];
        if(totals.covered>=checkpoint){
          console.log('verified',totals.covered,'IDs in',seen.size,'districts');
          checkpoint+=2000000;
        }
      });
      worker.once('error',reject);
      worker.once('exit',code=>code?reject(Error('motion worker exited '+code)):resolve());
    })));
    assert.equal(seen.size,296);
    assert.equal(totals.covered,25000000);
    assert.equal(totals.travelled,25000000);
    assert.equal(totals.moving,12500000);
    assert.equal(totals.receipts,50000000);
    t.diagnostic(JSON.stringify({synthetic:true,isolatedDistricts:seen.size,...totals,
      elapsedMs:Math.round(performance.now()-start),peakRssKiB:process.resourceUsage().maxRSS}));
  });
