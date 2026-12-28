// Optional full run (Linux, select one available CPU):
// XILE_COHORT_SCALE=1 UV_THREADPOOL_SIZE=1 taskset -c 0 node --max-old-space-size=768 --v8-pool-size=1 development/society/world63-statistics-cohort-scale.test.mjs
// All grants and observations are synthetic. Only the ordinal map, R641
// ranges, receipt schemas, partition model and readers come from the project.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { populationIndexInfo } from './world63-pop-generated-index.mjs';
import { previousWindows, makeNationalQualificationRanges } from './world63-pop-national-600k-ranges.mjs';
import { makeNationalInitializationRanges } from './world63-pop-initial-simulation-control.mjs';
import { createCohortFixture } from './world63-statistics-cohort-fixture.mjs';
import { createIncrementalNationalStatistics, createNationalCohortRollup, readStatisticsCohort } from './world63-statistics-cohort.mjs';

const {districts}=populationIndexInfo();
const existing=makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges());

// Fill only the gaps. Rebasing all lanes to district starts would lose the
// receipt boundaries on 1,322 already planned R641 partitions.
function makeManifest() {
  const ranges=[];
  for (const {district:originDistrict,ordinalFirst,ordinalLast} of districts) {
    let first=ordinalFirst;
    const append=(last,r)=>{
      if (first>last) return;
      ranges.push({originDistrict,firstOrdinal:first,lastOrdinal:last,
        campaignId:r?.campaignId ?? 'scale-review-'+first,
        approvalId:r?.approvalId ?? 'scale-admit-'+first});
      first=last+1;
    };
    for (const r of existing.filter(x=>x.originDistrict===originDistrict)) {
      append(r.firstOrdinal-1);
      append(r.lastOrdinal,r);
    }
    append(ordinalLast);
  }
  return ranges;
}

const windows=makeManifest();
const partitionCount=windows.reduce((n,r)=>n+Math.ceil((r.lastOrdinal-r.firstOrdinal+1)/512),0);
const pageLimit=1536;
const pages=Math.ceil(partitionCount/pageLimit);

test('trusted expansion requires exact district coverage and retains each R641 approval', ()=>{
  assert.equal(districts.length,296);
  assert.equal(existing.length,319);
  assert.equal(windows.length,931);
  assert.equal(partitionCount,49291);
  assert.equal(windows[0].firstOrdinal,1);
  assert.equal(windows.at(-1).lastOrdinal,25000000);
  for (const size of [0,-1,0.5,1537,'1']) assert.throws(()=>createNationalCohortRollup(windows,size),RangeError);
  const pinned=windows.findIndex(x=>x.campaignId===existing.find(r=>r.campaignId)?.campaignId);
  for (const invalid of [
    [],windows.slice(1),windows.slice(0,-1),[windows[0],...windows],
    windows.with(1,{...windows[1],firstOrdinal:windows[1].firstOrdinal+1}),
    windows.with(1,{...windows[1],originDistrict:windows.at(-1).originDistrict}),
    windows.with(1,{...windows[1],approvalId:null}),
    windows.with(pinned,{...windows[pinned],approvalId:'wrong-approval'}),
    [{...windows[0],lastOrdinal:windows[1].lastOrdinal},...windows.slice(2)]
  ]) assert.throws(()=>createNationalCohortRollup(invalid),RangeError);
});

test('a changed world, schema, connection or revocation at the same clock discards the entire run', async t=>{
  const {db,sqlite}=createCohortFixture({windows,partitions:3});
  t.after(()=>sqlite.close());
  for (const change of [
    'UPDATE society_world SET version=version+1',
    "UPDATE society_world SET body=json_set(body,'$.now',json_extract(body,'$.now')+1)",
    'DROP TABLE world63_pop_activity_tick_v1',
    "INSERT INTO world63_pop_simulation_admission_revocation_v1 VALUES('scale-admit-1','revocation',1)",
    null
  ]) {
    sqlite.exec('SAVEPOINT drift');
    const job=createNationalCohortRollup(windows,1);
    const first=job.readNextPage(db);
    await assert.rejects(job.readNextPage(db),/in progress/);
    assert.deepEqual(await first,{page:1,partitions:1,done:false});
    if (change) sqlite.exec(change);
    await assert.rejects(job.readNextPage(change ? db : {...db}),/changed/);
    await assert.rejects(job.readNextPage(db),/closed/);
    sqlite.exec('ROLLBACK TO drift; RELEASE drift');
  }
});

async function readAll(db,queries) {
  const manifest=makeManifest();
  const job=createNationalCohortRollup(manifest);
  manifest.length=0; // The caller cannot steer later pages by changing this list.
  const begin=queries.length;
  let seen=0, last;
  for (let page=1;page<=pages;page++) {
    last=await job.readNextPage(db);
    assert.equal(last.page,page);
    assert.equal(last.partitions,Math.min(pageLimit,partitionCount-seen));
    seen+=last.partitions;
    assert.equal(last.done,page===pages);
    if (!last.done) assert.equal('summary' in last,false);
    assert.equal(queries.length-begin,page*3);
  }
  assert.equal(seen,partitionCount);
  assert.equal(last.summary.targetPartitions,partitionCount);
  assert.equal(last.summary.modelPopulation,25000000);
  assert.equal(last.summary.target,25000000);
  assert.doesNotMatch(JSON.stringify(last),/receipt|ordinal|windows|frontier|[a-f0-9]{64}/i);
  await assert.rejects(job.readNextPage(db),/closed/);
  return last;
}

test('sparse receipts and unavailable activity stay sparse across all pages', async t=>{
  const {db,sqlite,queries}=createCohortFixture({windows,partitions:4,admitted:3,initialized:2,reserved:[1],includeTables:3});
  t.after(()=>sqlite.close());
  sqlite.exec('PRAGMA query_only=ON');
  const {summary:s}=await readAll(db,queries);
  assert.equal(s.status,'partial');
  assert.deepEqual([s.reviewed,s.admitted,s.initialized,s.reserved,s.active],[2048,1536,1023,1,null]);
  assert.deepEqual([s.initializationCovered,s.initializedAdults,s.activityCovered,s.activityExcluded,s.activityPending],
    [1024,1023,null,null,null]);
  assert.deepEqual(s.issues,['activity-unavailable']);
  assert.equal(s.activities,null);
});

test('committed activity on one page and pending actors on the next reconcile once', async t=>{
  const {db,sqlite,queries,lanes}=createCohortFixture({windows,partitions:pageLimit+1,ticks:pageLimit,
    reserved:[1],nonAdults:[1,512],materializedAfterInit:[2]});
  t.after(()=>sqlite.close());
  sqlite.exec('PRAGMA query_only=ON');
  const {summary:s}=await readAll(db,queries);
  const initialized=lanes.reduce((total,lane)=>total+lane.count,0)-1;
  const pending=lanes.at(-1).count;
  assert.equal(s.status,'partial');
  assert.equal(s.initializationCovered,initialized+1);
  assert.equal(s.initializedAdults,initialized-1);
  assert.equal(s.activityCovered,initialized-pending);
  assert.equal(s.activityExcluded,1);
  assert.equal(s.activityPending,pending);
  assert.equal(s.active,s.activityCovered-1);
  for (const name of ['initializationCovered','initializedAdults','activityCovered','activityExcluded','activityPending']) {
    assert.equal(s.children.reduce((total,child)=>total+child[name],0),s[name]);
  }
});

// Independent SQL reconciliation of the seeded checkpoint chain. Check
// every ordinal interval, including short district and approval tails.
function checkLedger(sqlite) {
  const rows=sqlite.prepare(`SELECT r.origin_district,r.first_ordinal,r.last_ordinal,r.reviewed_count,
    s.initialized_count,t.active_count FROM world63_pop_compact_identity_review_v1 r
    JOIN world63_pop_simulation_admission_v1 a USING(receipt_id)
    JOIN world63_pop_initial_simulation_partition_v1 s USING(receipt_id)
    JOIN world63_pop_activity_tick_v1 t USING(receipt_id,state_id)
    ORDER BY r.first_ordinal`);
  let district=0, first=1, count=0;
  for (const row of rows.iterate()) {
    const d=districts[district];
    assert.equal(row.origin_district,d.district);
    assert.equal(row.first_ordinal,first);
    assert.ok(row.last_ordinal<=d.ordinalLast);
    assert.equal(row.reviewed_count,row.last_ordinal-first+1);
    assert.equal(row.initialized_count,row.reviewed_count);
    assert.equal(row.active_count,row.reviewed_count);
    if (row.last_ordinal===d.ordinalLast) district++;
    first=row.last_ordinal+1;
    count++;
  }
  assert.equal(district,296);
  assert.equal(count,partitionCount);
  assert.equal(first,25000001);
  return sqlite.prepare(`SELECT j.key,sum(j.value) n FROM world63_pop_activity_tick_v1 t,
    json_each(t.current_activity_json) j GROUP BY j.key ORDER BY j.key`).all().map(r=>r.n);
}

test('full 25M compact ledger over 296 districts, using guarded in-memory SQLite', {
  skip:process.env.XILE_COHORT_SCALE!=='1',timeout:300000
}, async t=>{
  const start=performance.now();
  const {db,sqlite,queries,scope}=createCohortFixture({windows,partitions:partitionCount,historical:true});
  t.after(()=>sqlite.close());
  const seeded=performance.now();
  sqlite.exec('PRAGMA query_only=ON');
  const changes=()=>sqlite.prepare('SELECT total_changes() n').get().n;
  const before=changes();
  const activity=checkLedger(sqlite);
  const readStart=performance.now();
  const {summary:s,worldVersion,worldMs}=await readAll(db,queries);
  const complete=performance.now();
  assert.equal(worldVersion,scope.worldVersion);
  assert.equal(worldMs,scope.worldMs);
  assert.equal(s.throughMaxMs,worldMs-3600000);
  assert.equal(s.throughMinMs,s.throughMaxMs);
  assert.equal(s.status,'ok');
  assert.deepEqual(s.issues,[]);
  assert.equal(s.children.length,12);
  for (const field of ['modelPopulation','target','reviewed','admitted','initialized','initializationCovered',
    'initializedAdults','activityCovered','active']) {
    assert.equal(s[field],25000000);
    assert.equal(s.children.reduce((n,x)=>n+x[field],0),s[field]);
  }
  for (const stage of ['reviewed','admitted','initialized','active']) assert.equal(s[stage+'Partitions'],partitionCount);
  assert.equal(s.reserved,0);
  assert.equal(s.activityExcluded,0);
  assert.equal(s.activityPending,0);
  assert.equal(activity.length,7);
  assert.deepEqual(Object.values(s.activities),activity);
  assert.equal(activity.reduce((n,x)=>n+x,0),s.active);
  // Extra approvals must not expand the default reader or its join windows.
  const standard=await readStatisticsCohort(db);
  assert.equal(standard.summary.target,600000);
  assert.equal(standard.summary.active,600000);
  assert.equal(standard.summary.activePartitions,1322);
  assert.equal(standard.scope.windows.length,319);
  assert.equal(changes(),before);
  assert.ok(queries.every(sql=>/^(SELECT|WITH)\b/.test(sql) && !/society_pop_members\b/.test(sql)));
  const refresh=createIncrementalNationalStatistics(db,windows);
  const first=await refresh();
  assert.deepEqual(first.summary,s);
  const time=performance.now(),warm=await refresh();
  assert.equal(warm.reusedPartitions,partitionCount);
  assert.deepEqual(warm.summary,s);
  t.diagnostic(JSON.stringify({warmMs:Math.round(performance.now()-time),reused:warm.reusedPartitions}));
  const sqliteBytes=sqlite.prepare('SELECT page_size*page_count n FROM pragma_page_size(),pragma_page_count()').get().n;
  t.diagnostic(JSON.stringify({synthetic:true,node:process.version,districts:districts.length,
    approvedRanges:windows.length,partitions:partitionCount,pages,pageLimit,active:s.active,defaultActive:standard.summary.active,
    seedMs:Math.round(seeded-start),checkMs:Math.round(readStart-seeded),rollupMs:Math.round(complete-readStart),
    totalMs:Math.round(performance.now()-start),sqliteBytes,peakRssKiB:process.resourceUsage().maxRSS}));
});

test('25M incremental reader checks the new lane and rebuilds on revocation',async t=>{
  const {db,sqlite,queries,appendTick}=createCohortFixture({windows,partitions:3,ticks:2});
  t.after(()=>sqlite.close());
  const refresh=createIncrementalNationalStatistics(db,windows);
  const initial=await refresh();
  assert.equal(initial.verifiedPartitions,partitionCount);
  const warm=await refresh();
  assert.equal(warm.verifiedPartitions,0);
  assert.deepEqual(warm.summary,initial.summary);
  appendTick(2);
  const changed=await refresh();
  assert.equal(changed.verifiedPartitions,1);
  assert.deepEqual(changed.summary,(await readAll(db,queries)).summary);
  sqlite.exec("INSERT INTO world63_pop_activity_revocation_v1 VALUES('fixture-activity','revocation',1)");
  const revoked=await refresh();
  assert.equal(revoked.verifiedPartitions,partitionCount);
  assert.deepEqual(revoked.summary,(await readAll(db,queries)).summary);
});
