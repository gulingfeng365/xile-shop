// Optional scale check, entirely in memory. These are synthetic receipt
// rows in the actual table layouts. No game runtime or player is driven.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {statisticsFixture} from './world63-statistics-fixture.mjs';
import {readStatisticsCohort} from './world63-statistics-cohort.mjs';
import {populationIndexVersion} from './world63-pop-generated-index.mjs';
import {readStatisticsBatch} from './world63-statistics-batches.mjs';
import {createStatisticsCounter} from './world63-statistics-counter.mjs';
import {readStatisticsEvents} from './world63-statistics-events.mjs';

test('dense receipt window over all 600k approved ordinals counts people, not steps',
  {skip:process.env.XILE_EVENT_SCALE!=='1',timeout:240000},async t=>{
    const {sqlite,db,queries}=await statisticsFixture({partitions:1322,reserved:[],sample:false});
    t.after(()=>sqlite.close());
    const {scope}=await readStatisticsCohort(db);
    const {epochId,epochAt,worldVersion,worldMs}=scope;
    const digest=n=>createHash('sha256').update(n).digest('hex');
    sqlite.function('test_cid',{deterministic:true},n=>{
      const ref=[populationIndexVersion,epochId,epochAt,String(n).padStart(8,'0')].join(':');
      return 'npc-cid-'+digest(JSON.stringify(['world63-pop-formal-generated-cid-v1',ref]));
    });
    sqlite.function('test_hash',{deterministic:true},s=>digest(s));
    const start=performance.now();
    sqlite.exec(`PRAGMA temp_store=MEMORY;
      BEGIN;
      CREATE TEMP TABLE actors(n INTEGER PRIMARY KEY, cid TEXT, cohort INTEGER);`);
    sqlite.prepare(`WITH RECURSIVE ranges(n,hi) AS (
      SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]') FROM json_each(?)
      UNION ALL SELECT n+1,hi FROM ranges WHERE n<hi)
      INSERT INTO actors SELECT n,test_cid(n),row_number() OVER(ORDER BY n)%4 FROM ranges`)
      .run(JSON.stringify(scope.windows));
    const total=sqlite.prepare('SELECT count(*) n FROM actors').get().n;
    assert.equal(total,600000);
    const insert=sqlite.prepare(`INSERT INTO world63_formal_motion_receipts
      SELECT ?,?,'generated-npc',n,cid,1,req,seq,kind,?,at_ms,?+1000*(seq+1),?,x0,10,x,10,
      CASE kind WHEN 'walk' THEN 'direction:east' WHEN 'hold' THEN 'direction:hold' ELSE 'origin' END,
      test_hash(req)
      FROM (
       SELECT *,n||'-'||step req,step-1 seq,
        CASE WHEN step=0 THEN 'generated-scene-anchor' WHEN step=1 AND cohort<>0 OR step=2 AND cohort=3 THEN 'walk' ELSE 'hold' END kind,
        ?-CASE WHEN step=0 THEN 3601000 WHEN step=2 THEN 0 WHEN cohort=1 THEN 3600000 ELSE 1500 END at_ms,
        CASE WHEN step=2 AND cohort<>0 THEN 25 ELSE 20 END x0,
        CASE WHEN step=0 OR cohort=0 THEN 20 WHEN step=2 AND cohort=3 THEN 30 ELSE 25 END x
       FROM actors CROSS JOIN (SELECT 0 step UNION ALL SELECT 1 UNION ALL SELECT 2))`);
    const inserted=insert.run(epochId,epochAt,worldVersion,epochAt,digest('topology'),worldMs);
    assert.equal(inserted.changes,1800000);
    sqlite.exec(`INSERT INTO world63_formal_motion_heads
      SELECT epoch_id,epoch_at,subject_kind,subject_key,cid,generation,expected_seq+1,world_version,world_ms,
      real_ms,topology_hash,x,y,request_id FROM world63_formal_motion_receipts WHERE expected_seq=1;
      DROP TABLE actors;
      COMMIT;
      PRAGMA query_only=ON;`);
    queries.length=0;
    const seeded=performance.now(),live=await readStatisticsEvents(db,scope),checked=performance.now();
    assert.deepEqual(live.limited,['motion']);
    assert.deepEqual([live.materialized,live.housed,live.commuted,live.travelled],[0,0,null,null]);
    const hour=await readStatisticsEvents(db,scope,'hour',{offline:true}),mid=performance.now();
    const day=await readStatisticsEvents(db,scope,'day',{offline:true}),end=performance.now();
    assert.deepEqual([hour.travelled,day.travelled,hour.moving,day.moving],[300000,450000,150000,150000]);
    assert.equal(day.commuted,0);
    assert.equal(hour.covered,600000);
    assert.equal(queries.length,12);
    const timed={};
    const clock={worldMs,paused:true};
    for(const reference of [hour,day]){
      const selection={area:'YD',population:'scheduled',period:reference.period};
      const combine=createStatisticsCounter(selection);
      let match,whole;
      const begin=performance.now();
      for(let page=1;page<=5;page++){
        const res=await readStatisticsBatch(db,{...selection,batch:String(page)},{clock,match});
        assert.ok(res.ok,res.code);
        assert.equal(res.body.total,5);
        match=res.tag;
        whole=combine(res.body,match);
        if(page!==5)assert.equal(whole,null);
      }
      timed[reference.period]=Math.round(performance.now()-begin);
      assert.deepEqual(whole.events,reference);
      assert.equal(Object.values(whole.byArea).reduce((v,x)=>v+x.travelled,0),reference.travelled);
    }
    t.diagnostic(JSON.stringify({synthetic:true,batches:5,aggregateMs:timed,heads:total,receipts:inserted.changes,
      seedMs:Math.round(seeded-start),guardedMs:Math.round(checked-seeded),hourMs:Math.round(mid-checked),dayMs:Math.round(end-mid),
      peakRssKiB:process.resourceUsage().maxRSS}));
});
