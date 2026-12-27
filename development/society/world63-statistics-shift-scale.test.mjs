// Opt-in history boundary test. All rows are disposable synthetic evidence.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {statisticsFixture,expiredSelectionsSQL} from './world63-statistics-fixture.mjs';
import {readStatisticsBatch} from './world63-statistics-batches.mjs';
import {createStatisticsCounter} from './world63-statistics-counter.mjs';
import {shiftHistoryLimit} from './world63-statistics-events.mjs';
import {readStatisticsReport} from './world63-statistics-report.mjs';

test('a long selection archive preserves the present shift and rejects the first excess key',
  {skip:process.env.XILE_EVENT_SCALE!=='1',timeout:180000},async t=>{
    const {sqlite,db,queries,scope,job}=await statisticsFixture({choiceIndex:true});
    t.after(()=>sqlite.close());
    const selection={area:'YD',population:'scheduled',period:'hour',section:'population'};
    const clock={worldMs:scope.worldMs,paused:true};
    const count=()=>readStatisticsBatch(db,{...selection,batch:'1'},{clock});
    const reference=await readStatisticsReport(db,selection,{clock});
    assert.equal(reference.events.onDuty,1);
    const start=performance.now();
    const historical=sqlite.prepare(expiredSelectionsSQL(sqlite)).run(shiftHistoryLimit-3);
    assert.equal(historical.changes,shiftHistoryLimit-3);
    const seedMs=performance.now()-start;
    const limited=await readStatisticsReport(db,selection,{clock});
    assert.deepEqual(limited.events.limited,['shifts']);
    assert.equal(limited.events.onDuty,null);
    queries.length=0;
    const enter=performance.now();
    const first=await count();
    const readMs=performance.now()-enter;
    assert.ok(first.ok,first.code);
    const totals=createStatisticsCounter(selection)(first.body,first.tag);
    assert.deepEqual(totals,{...reference,batches:1});
    assert.ok(queries.every(sql=>/^\s*(SELECT|WITH)\b/.test(sql)));
    const history=queries.filter(sql=>sql.includes('json_group_array(entry)'));
    assert.equal(history.length,1);
    const plan=sqlite.prepare('EXPLAIN QUERY PLAN '+history[0]).all(scope.epochId,scope.epochAt,scope.worldVersion,
      scope.worldMs,1,25000000).map(x=>x.detail).join('\n');
    assert.match(plan,/SEARCH j USING COVERING INDEX world63_formal_job_choice_post_selection/);
    assert.doesNotMatch(plan,/SCAN j\b/);
    await job(5,scope.worldMs+20000,scope.worldMs+30000);
    sqlite.exec('PRAGMA query_only=ON');
    const last=await count();
    assert.ok(last.ok,last.code);
    assert.notEqual(first.tag,last.tag);
    assert.equal(last.body.part.events.onDuty,null);
    assert.equal(last.body.part.events.housed,reference.events.housed);
    assert.deepEqual(last.body.part.events.limited,['shifts']);
    t.diagnostic(JSON.stringify({synthetic:true,selections:shiftHistoryLimit,onDuty:first.body.part.events.onDuty,
      seedMs:Math.round(seedMs),readMs:Math.round(readMs),peakRssKiB:process.resourceUsage().maxRSS}));
  });
