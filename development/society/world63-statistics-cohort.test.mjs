import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCohortFixture } from './world63-statistics-cohort-fixture.mjs';
import { readStatisticsCohort, readStatisticsCohortPage, readStatisticsCohortTree } from './world63-statistics-cohort.mjs';
import { formalActivityOwnerPlan } from './world63-pop-national-activity-owner-control.mjs';
import { activityNames } from './world63-pop-national-daily-activity.mjs';
import { populationIndexInfo } from './world63-pop-generated-index.mjs';

function setup(t, options) {
  const f=createCohortFixture(options);
  t.after(()=>f.sqlite.close());
  return f;
}
const numbers = x => [x.reviewed, x.admitted, x.initialized, x.reserved, x.active];
const fields = ['initializationCovered','initializedAdults','activityCovered','activityExcluded','activityPending'];
const progress = x => fields.map(name=>x[name]);
const sum = values => values.reduce((n,v)=>n+v,0);

test('R641 full union counts latest committed actors once, never adds registered members or the 25M design baseline', async t=>{
  const {sqlite,db,queries,lanes,scope:head}=setup(t,{partitions:1322,reserved:[1,512,4097,25000000],secondTick:true,historical:true});
  const plan=formalActivityOwnerPlan();
  assert.deepEqual(lanes.map(x=>[x.originDistrict,x.firstOrdinal,x.lastOrdinal]),plan.plan.map(x=>x.slice(1)));
  const rows=sqlite.prepare('SELECT count(*) n FROM world63_pop_activity_tick_v1').get().n;
  assert.equal(rows,2644);
  const changes=sqlite.prepare('SELECT total_changes() n').get().n;
  sqlite.exec('PRAGMA query_only=ON');
  const result=await readStatisticsCohort(db);
  const {summary:s,scope}=result;
  assert.deepEqual(JSON.parse(JSON.stringify(result)),{summary:s});
  assert.equal(s.status,'ok');
  assert.equal(s.targetPartitions,1322);
  assert.equal(s.modelPopulation,25000000);
  assert.equal(s.target,600000);
  assert.deepEqual(numbers(s),[600000,600000,599997,3,599997]);
  assert.deepEqual(progress(s),[600000,599997,599997,0,0]);
  assert.equal(s.activePartitions,1322);
  assert.equal(s.throughMinMs,head.worldMs-3600000);
  assert.equal(s.throughMaxMs,s.throughMinMs);
  assert.deepEqual(Object.keys(s.activities),activityNames);
  assert.equal(sum(Object.values(s.activities)),s.active);
  const grouped=sqlite.prepare('SELECT j.key idx,SUM(j.value) n FROM world63_pop_activity_tick_v1 t, json_each(t.current_activity_json) j WHERE sequence=2 GROUP BY j.key ORDER BY j.key').all();
  assert.deepEqual(Object.values(s.activities),grouped.map(x=>x.n));
  assert.equal(s.children.length,12);
  for(const field of ['modelPopulation','target','reviewed','admitted','initialized','reserved','active','activePartitions']) {
    assert.equal(sum(s.children.map(x=>x[field])),s[field]);
  }
  assert.equal(scope.epochId,head.epochId);
  assert.equal(scope.epochAt,head.epochAt);
  assert.equal(scope.worldVersion,head.worldVersion);
  assert.equal(scope.worldMs,head.worldMs);
  assert.equal(scope.windows.length,319);
  assert.equal(sum(scope.windows.map(([first,last])=>last-first+1)),s.admitted);
  assert.ok(scope.windows.every(([first],i)=>!i || first>scope.windows[i-1][1]));
  assert.doesNotMatch(JSON.stringify(s),/ordinal|receipt|stateHash|[a-f0-9]{64}|npc-cid-|fixture-/i);
  assert.equal(sqlite.prepare('SELECT total_changes() n').get().n,changes);
  assert.equal(queries.length,3);
  assert.ok(queries.every(sql=>/^(SELECT|WITH)\b/.test(sql) && !/society_pop_members\b|society_entities\b/.test(sql)));
  const explain=sqlite.prepare('EXPLAIN QUERY PLAN '+queries.at(-1)).all('[]').map(x=>x.detail).join('\n');
  assert.match(explain,/SEARCH r USING INDEX .*first_ordinal=/);
  assert.match(explain,/SEARCH z USING COVERING INDEX .*activity_tick.*state_id=/);
});

test('R643 and R645 reconcile the whole 599,999 + 1 cohort down to every district', async t=>{
  const {db,sqlite}=setup(t,{partitions:1322,reserved:[1],nonAdults:[1,3,512,4097,24995485],historical:true});
  const {summaries}=await readStatisticsCohortTree(db);
  const s=summaries.get('YD');
  assert.deepEqual(s,(await readStatisticsCohort(db)).summary);
  assert.deepEqual(numbers(s),[600000,600000,599999,1,599999]);
  assert.deepEqual(progress(s),[600000,599995,599999,0,0]);
  assert.equal(s.initializedAdults,sqlite.prepare('SELECT SUM(adult_count) n FROM world63_pop_initial_simulation_partition_v1').get().n);
  assert.equal(summaries.size,372);
  for (const record of summaries.values()) {
    assert.equal(record.initializationCovered,record.initialized+record.reserved);
    assert.ok(record.initializedAdults<=record.initialized);
    assert.equal(record.initialized,record.activityCovered+record.activityPending);
    assert.equal(record.activityCovered,record.active+record.activityExcluded);
    if (!record.children.length) continue;
    for (const name of fields) assert.equal(sum(record.children.map(c=>c[name])),record[name]);
  }
});

test('latest activity excludes only newly materialized actors in partitions with verified ticks', async t=>{
  const {db,sqlite}=setup(t,{partitions:4,admitted:3,initialized:2,ticks:1,secondTick:true,
    reserved:[1,4097],nonAdults:[1,2,4097,4100,512],materializedAfterInit:[2,8,512,4100]});
  const {summary:s}=await readStatisticsCohort(db);
  assert.deepEqual(numbers(s),[2048,1536,1022,2,508]);
  // First lane starts with one reserve, then gains three canonical records.
  // Ordinal 4100 belongs to the unticked lane and remains pending.
  assert.deepEqual(sqlite.prepare('SELECT overlay_count FROM world63_pop_activity_tick_v1 ORDER BY sequence').all()
    .map(row=>row.overlay_count),[1,4]);
  assert.deepEqual(progress(s),[1024,1019,511,3,511]);
  assert.deepEqual(progress(s.children.find(c=>c.territoryId==='YD-BC')),progress(s));
  assert.equal(sum(Object.values(s.activities)),508);
  sqlite.exec("INSERT INTO world63_pop_activity_revocation_v1 VALUES('fixture-activity','revoked',1)");
  const {summary:revoked}=await readStatisticsCohort(db);
  assert.deepEqual(revoked.issues,['activity-revoked']);
  assert.equal(revoked.active,0);
  assert.deepEqual(progress(revoked),[1024,1019,0,0,1022]);
});

test('a valid tick can cover every initialized actor with no remaining simulated activity', async t=>{
  const originDistrict='YD-YL-05-D04';
  const windows=[{originDistrict,firstOrdinal:24999999,lastOrdinal:25000000,campaignId:'last',approvalId:'last-admit'}];
  const {db}=setup(t,{windows,reserved:[24999999],nonAdults:[25000000],materializedAfterInit:[25000000]});
  const {summary:s}=await readStatisticsCohortPage(db,windows,originDistrict);
  assert.equal(s.status,'ok');
  assert.deepEqual(numbers(s),[2,2,1,1,0]);
  assert.deepEqual(progress(s),[2,0,1,1,0]);
  assert.deepEqual(Object.values(s.activities),Array(7).fill(0));
});

test('administrative hierarchy follows the existing directory, including XL and XL2', async t=>{
  const {db}=setup(t,{partitions:4,reserved:[1]});
  const {summary:s}=await readStatisticsCohort(db);
  const {summary:state}=await readStatisticsCohort(db,'YD-BC');
  const {summary:city}=await readStatisticsCohort(db,'YD-BC-01');
  const {summary:district,scope}=await readStatisticsCohort(db,'YD-BC-01-D01');
  for (const [parent,child] of [[s,state],[state,city],[city,district]]) {
    const {children,...totals}=child;
    assert.deepEqual(totals,parent.children.find(x=>x.territoryId===child.territoryId));
    assert.equal(sum(parent.children.map(x=>x.target)),parent.target);
    assert.equal(sum(parent.children.map(x=>x.modelPopulation)),parent.modelPopulation);
  }
  assert.equal(district.children.length,0);
  assert.deepEqual(scope.windows,[[1,512,'YD-BC-01-D01'],[4097,5632,'YD-BC-01-D01']]);
  assert.equal((await readStatisticsCohort(db,'YD-XL')).summary.children.some(c=>c.territoryId.startsWith('YD-XL2-')),false);
  await assert.rejects(readStatisticsCohort(db,'YD-BC%'),/unknown territory/);
});

test('different stages, zero receipts, missing schemas and unreadable authority are distinct', async t=>{
  const {db,sqlite}=setup(t,{partitions:4,admitted:3,initialized:2,ticks:1,reserved:[1]});
  const detailed=await readStatisticsCohort(db);
  assert.deepEqual(numbers(detailed.summary),[2048,1536,1023,1,511]);
  assert.deepEqual(progress(detailed.summary),[1024,1023,511,0,512]);
  assert.equal(detailed.summary.status,'partial');
  assert.deepEqual(detailed.scope.windows,[[1,512,'YD-BC-01-D01'],[4097,5120,'YD-BC-01-D01']]);
  const empty=await readStatisticsCohort(db,'YD-XL');
  assert.deepEqual(numbers(empty.summary),[0,0,0,0,0]);
  assert.deepEqual(progress(empty.summary),[0,0,0,0,0]);
  assert.equal(empty.summary.activities,null);
  assert.equal(empty.summary.throughMinMs,null);
  assert.deepEqual(empty.scope.windows,[]);
  sqlite.exec('DROP TABLE world63_pop_activity_tick_v1');
  const noActivity=await readStatisticsCohort(db);
  assert.deepEqual(numbers(noActivity.summary),[2048,1536,1023,1,null]);
  assert.deepEqual(progress(noActivity.summary),[1024,1023,null,null,null]);
  assert.deepEqual(noActivity.summary.issues,['activity-unavailable']);
  sqlite.exec('DROP TABLE world63_pop_initial_simulation_partition_v1');
  const noState=await readStatisticsCohort(db);
  assert.deepEqual(numbers(noState.summary),[2048,1536,null,null,null]);
  assert.deepEqual(progress(noState.summary),[null,null,null,null,null]);
  sqlite.exec('DROP TABLE world63_pop_initial_simulation_approval_v1; DROP TABLE world63_pop_simulation_admission_v1');
  const noAdmission=await readStatisticsCohort(db);
  assert.deepEqual(numbers(noAdmission.summary),[2048,null,null,null,null]);
  assert.equal(noAdmission.scope,null);
  const missing=await readStatisticsCohort(null);
  assert.equal(missing.summary.status,'unavailable');
  assert.deepEqual(numbers(missing.summary),[null,null,null,null,null]);
  assert.deepEqual(progress(missing.summary),[null,null,null,null,null]);
  assert.equal(missing.summary.target,600000);
  assert.equal(missing.summary.modelPopulation,25000000);
  assert.equal(missing.scope,null);
});

test('no ticks means pending, corrupt ticks keep only proven coverage and cannot imply a gap', async t=>{
  const empty=setup(t,{partitions:2,ticks:0,reserved:[1],nonAdults:[2,3]});
  const read=async db=>(await readStatisticsCohort(db,'YD-BC-01-D01')).summary;
  assert.deepEqual(progress(await read(empty.db)),[1024,1021,0,0,1023]);
  const {db,sqlite,lanes}=setup(t,{partitions:2,reserved:[1],nonAdults:[2,3],materializedAfterInit:[2,4099]});
  sqlite.exec('DROP TRIGGER world63_pop_activity_tick_no_update_v1');
  sqlite.prepare("UPDATE world63_pop_activity_tick_v1 SET tick_hash=? WHERE receipt_id=?").run('0'.repeat(64),lanes[1].receiptId);
  const mixed=await read(db);
  assert.deepEqual(mixed.issues,['activity-invalid']);
  assert.equal(mixed.active,510);
  assert.deepEqual(progress(mixed),[1024,1021,511,1,null]);
});

test('revocations and district drift affect only the relevant authorized receipts', async t=>{
  const {db,sqlite,lanes}=setup(t,{partitions:4});
  const read=async()=>readStatisticsCohort(db,'YD-BC-01-D01');
  assert.equal((await read()).summary.active,2048);
  sqlite.prepare('INSERT INTO world63_pop_simulation_admission_revocation_v1 VALUES(?,?,1)').run(lanes[0].approvalId,'test-revoke');
  const after=await read();
  assert.deepEqual(numbers(after.summary),[2048,1536,1536,0,1536]);
  assert.deepEqual(after.summary.issues,['admission-revoked']);
  assert.deepEqual(after.scope.windows,[[4097,5632,'YD-BC-01-D01']]);
  sqlite.prepare('INSERT INTO world63_pop_compact_review_revocation_v1 VALUES(?,?,1)').run(lanes[1].campaignId,'test-revoke');
  const both=await read();
  assert.deepEqual(numbers(both.summary),[512,0,0,0,0]);
  assert.deepEqual(both.scope.windows,[]);
  sqlite.exec("UPDATE society_pop_append_tranche_shards SET ordinal_first=2 WHERE origin_district='YD-BC-01-D01'");
  assert.deepEqual((await read()).summary.issues,['review-invalid']);
});

test('an invalid latest tick, revoked initialization or source change cannot reuse old data', async t=>{
  const {sqlite,db,scope}=setup(t,{partitions:1,secondTick:true});
  const read=async()=>readStatisticsCohort(db,'YD-BC-01-D01');
  const initial=await read();
  assert.equal(initial.summary.active,512);
  // A copied fixture with damaged totals but conserved sum still fails the immutable digest.
  sqlite.exec(`DROP TRIGGER world63_pop_activity_tick_no_update_v1;
    UPDATE world63_pop_activity_tick_v1 SET current_activity_json='[512,0,0,0,0,0,0]' WHERE sequence=2`);
  const invalid=await read();
  assert.deepEqual(invalid.summary.issues,['activity-invalid']);
  assert.equal(invalid.summary.activePartitions,0);
  assert.equal(invalid.summary.active,null);
  assert.deepEqual(progress(invalid.summary),[512,512,null,null,null]);
  assert.equal(invalid.summary.activities,null);
  sqlite.exec("INSERT INTO world63_pop_initial_simulation_revocation_v1 VALUES('fixture-init','test-init-revoke',1)");
  const revoked=await read();
  assert.deepEqual(revoked.summary.issues,['initialization-revoked']);
  assert.deepEqual(numbers(revoked.summary),[512,512,0,0,0]);
  assert.deepEqual(progress(revoked.summary),[0,0,0,0,0]);
  sqlite.prepare('INSERT INTO world63_c38_allocation_revocations VALUES(?)').run(scope.manifestId);
  const unavailable=await read();
  assert.equal(unavailable.summary.status,'unavailable');
  assert.equal(unavailable.scope,null);
  assert.deepEqual(numbers(unavailable.summary),[null,null,null,null,null]);
  assert.deepEqual(progress(unavailable.summary),[null,null,null,null,null]);
});

test('a revoked tranche, invalid world, wrong epoch or duplicate source cannot yield admitted windows', async t=>{
  const {sqlite,db}=setup(t,{partitions:1});
  for (const sql of [
    'INSERT INTO society_pop_append_tranche_revocations SELECT approval_id,tranche_id FROM society_pop_append_tranche_activations',
    'UPDATE society_world SET version=1',
    'UPDATE society_receipts SET world_ms=world_ms+1',
    'INSERT INTO society_pop_append_tranche_activations SELECT * FROM society_pop_append_tranche_activations'
  ]) {
    sqlite.exec('SAVEPOINT changed;'+sql);
    const {summary,scope}=await readStatisticsCohort(db);
    assert.equal(summary.status,'unavailable');
    assert.deepEqual(summary.issues,['scope-unavailable']);
    assert.equal(scope,null);
    sqlite.exec('ROLLBACK TO changed; RELEASE changed');
  }
});

test('arbitrary and duplicate windows are rejected, disjoint pages can reach ordinal 25,000,000', async t=>{
  const originDistrict='YD-YL-05-D04';
  const range={originDistrict,firstOrdinal:24999488,lastOrdinal:25000000,campaignId:'next-batch',approvalId:'next-admit'};
  const {db}=setup(t,{partitions:2,windows:[range]});
  const standard=await readStatisticsCohort(db,originDistrict);
  assert.equal(standard.summary.admitted,0);
  const {summary,scope}=await readStatisticsCohortPage(db,[range],originDistrict);
  assert.equal(summary.target,513);
  assert.equal(summary.active,513);
  assert.equal(summary.status,'ok');
  assert.equal(summary.targetPartitions,2);
  assert.deepEqual(scope.windows,[[24999488,25000000,originDistrict]]);
  for (const ranges of [[range,range],[{...range,lastOrdinal:25000001}],[{...range,originDistrict:'YD-BC-01-D01'}],[]]) {
    await assert.rejects(readStatisticsCohortPage(db,ranges),RangeError);
  }
  const large=populationIndexInfo().districts.find(d=>d.population>1000000);
  await assert.rejects(readStatisticsCohortPage(db,[{originDistrict:large.district,firstOrdinal:large.ordinalFirst,lastOrdinal:large.ordinalLast}]),/too large/);
});

test('an incomplete optional schema preserves upstream results, transient storage failure is not retried', async t=>{
  const {sqlite,db}=setup(t,{partitions:1});
  sqlite.exec('DROP TABLE world63_pop_activity_tick_v1; CREATE TABLE world63_pop_activity_tick_v1(state_id TEXT, sequence INTEGER)');
  const status=await readStatisticsCohort(db,'YD-BC-01-D01');
  assert.deepEqual(numbers(status.summary),[512,512,512,0,null]);
  assert.deepEqual(status.summary.issues,['activity-unavailable']);
  let calls=0;
  const other=setup(t,{partitions:0});
  other.db.batch=async()=>{calls++; throw new Error('private storage details')};
  const failed=await readStatisticsCohort(other.db);
  assert.equal(calls,1);
  assert.deepEqual(failed.summary.issues,['source-unavailable']);
  assert.equal(failed.scope,null);
  assert.doesNotMatch(JSON.stringify(failed),/private storage/);
});

test('tampered bitmaps cannot become valid initialization or legal join evidence', async t=>{
  const {sqlite,db}=setup(t,{partitions:1});
  const read=()=>readStatisticsCohort(db,'YD-BC-01-D01');
  sqlite.exec('DROP TRIGGER world63_pop_initial_simulation_partition_no_update_v1; SAVEPOINT changed; UPDATE world63_pop_initial_simulation_partition_v1 SET adult_bitmap=zeroblob(64)');
  const brokenAdults=await read();
  assert.deepEqual(brokenAdults.summary.issues,['initialization-invalid']);
  assert.deepEqual(progress(brokenAdults.summary),[null,null,null,null,null]);
  sqlite.exec('ROLLBACK TO changed; RELEASE changed; UPDATE world63_pop_initial_simulation_partition_v1 SET initialized_bitmap=zeroblob(64)');
  const brokenState=await read();
  assert.deepEqual(brokenState.summary.issues,['initialization-invalid']);
  assert.deepEqual(numbers(brokenState.summary),[512,512,null,null,null]);
  assert.equal(brokenState.scope.windows.length,1);
  sqlite.exec('DROP TRIGGER world63_pop_compact_identity_review_immutable_update_v1; UPDATE world63_pop_compact_identity_review_v1 SET reviewed_bitmap=zeroblob(64)');
  const brokenReview=await read();
  assert.deepEqual(brokenReview.summary.issues,['review-invalid']);
  assert.deepEqual(numbers(brokenReview.summary),[null,null,null,null,null]);
  assert.equal(brokenReview.scope,null);
});
