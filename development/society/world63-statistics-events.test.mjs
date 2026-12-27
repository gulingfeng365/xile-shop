import test from 'node:test';
import assert from 'node:assert/strict';
import {statisticsFixture,createSelectedChoiceIndex} from './world63-statistics-fixture.mjs';
import {readStatisticsCohort} from './world63-statistics-cohort.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {readStatisticsEvents, emptyStatisticsEvents, sameStatisticsHead, eventReadLimit, motionReadLimit} from './world63-statistics-events.mjs';

async function fixture(t, options) {
  const f = await statisticsFixture(options);
  t.after(()=>f.sqlite.close());
  const {scope} = await readStatisticsCohort(f.db);
  f.queries.length=0;
  return {...f, scope, read:(period='hour')=>readStatisticsEvents(f.db,scope,period)};
}

const actual = {
  materialized:5, excluded:0, recordedHomes:2, housed:2, appointed:3, checkedIn:1, onDuty:1,
  travelled:2, moving:1, commuted:1, commuting:1, covered:1536, period:'hour'
};

test('verified housing, shifts and distinct walk receipts stay inside admitted ordinals, read-only',async t=>{
  const {read,sqlite,queries}=await fixture(t);
  sqlite.exec('PRAGMA query_only=ON');
  const changes=()=>sqlite.prepare('SELECT total_changes() n').get().n;
  const before=changes();
  assert.deepEqual(await read(),actual);
  assert.deepEqual(await read('day'),{...actual,period:'day',travelled:3});
  assert.equal(changes(),before);
  assert.equal(queries.length,8);
  assert(queries.every(sql=>/^(SELECT |WITH )/.test(sql)));
});

test('move, family change, resignation and end-of-shift supersede old evidence',async t=>{
  const {read,sqlite,scope,event}=await fixture(t);
  sqlite.prepare('UPDATE world63_formal_job_choice_receipts SET shift_end=? WHERE ordinal=1').run(scope.worldMs);
  assert.deepEqual(await read(),{...actual,onDuty:0});
  await event(1,'residence',{district:scope.windows[0][2],homeId:'road-9#701'});
  await event(2,'household',{householdId:'new-family'});
  await event(1,'leave',{assignmentId:'job-1'});
  assert.deepEqual(await read(),{...actual,housed:0,onDuty:0,checkedIn:0,appointed:2});
});

test('off-duty and incapacitation clear presence without cancelling employment',async t=>{
  const {duty,read,event,scope}=await fixture(t);
  await duty(1,'off-duty',scope.worldMs-300);
  assert.deepEqual(await read(),{...actual,checkedIn:0,onDuty:0});
  await duty(1,'on-duty',scope.worldMs-200);
  assert.deepEqual(await read(),actual);
  await event(1,'life-state',{lifeState:'incapacitated'});
  assert.deepEqual(await read(),{...actual,checkedIn:0,onDuty:0});
});

test('a registration or household label cannot substitute for a confirmed bed or shift site',async t=>{
  const {read,sqlite}=await fixture(t);
  sqlite.exec("UPDATE world63_residential_family_assignment_v1 SET members_json=json_set(members_json,'$[0].revision',99) WHERE household_id='house-2'");
  sqlite.exec("UPDATE world63_formal_job_choice_receipts SET site_id='elsewhere' WHERE ordinal=1");
  assert.deepEqual(await read(),{...actual,housed:1,onDuty:0});
  sqlite.exec("INSERT INTO society_entities VALUES('npcs','other',1,(SELECT json_object('cid',cid) FROM society_pop_members WHERE ordinal=1))");
  assert.deepEqual(await read(),{...actual,housed:0,recordedHomes:1,onDuty:0,checkedIn:0,appointed:2,materialized:4,excluded:1});
});

test('a duplicate legacy CID invalidates the same person in registration and walk counts',async t=>{
  const {read,sqlite}=await fixture(t);
  const expected={...actual,materialized:4,excluded:1,housed:1,recordedHomes:1,appointed:2,
    travelled:1,moving:0,commuted:0,commuting:0};
  for(const kind of ['npcs','people']){
    sqlite.prepare("INSERT INTO society_entities VALUES(?,'collision',1,(SELECT json_object('cid',cid) FROM society_pop_members WHERE ordinal=2))").run(kind);
    assert.deepEqual(await read(),expected);
    sqlite.exec("DELETE FROM society_entities WHERE entity_id='collision'");
    assert.deepEqual(await read(),actual);
  }
  sqlite.exec('DROP INDEX society_pop_source_cid_idx');
  assert.deepEqual(await read(),actual);
  sqlite.exec("INSERT INTO society_entities VALUES('npcs','collision',1,(SELECT json_object('cid',cid) FROM society_pop_members WHERE ordinal=2))");
  assert.deepEqual(await read(),expected);
});

test('an anchor, hold, unconfirmed intent, wrong CID, invalid direction or future record never proves travel',async t=>{
  const {read,sqlite,scope}=await fixture(t);
  sqlite.exec("DELETE FROM world63_npc_bakery_commute_intents WHERE kind='walk'");
  assert.deepEqual(await read(),{...actual,commuted:0,commuting:0});
  sqlite.exec("UPDATE world63_formal_motion_receipts SET source_receipt='direction:north' WHERE subject_key='2' AND kind='walk'");
  sqlite.exec("UPDATE world63_formal_motion_heads SET cid='npc-cid-'||lower(hex(zeroblob(32))) WHERE subject_key='4'");
  const stationary={...actual,commuted:0,commuting:0,travelled:0,moving:0};
  assert.deepEqual(await read(),stationary);
  sqlite.prepare('UPDATE world63_formal_motion_receipts SET world_ms=? WHERE subject_key=?').run(scope.worldMs+1,'3');
  assert.deepEqual(await read('day'),{...stationary,period:'day'});
});

test('omitted sources are null independently of valid zeros, with no migration on read',async t=>{
  const {read,sqlite}=await fixture(t);
  sqlite.exec('DROP TABLE world63_residential_family_assignment_v1; DROP TABLE world63_formal_job_choice_receipts; DROP TABLE world63_npc_bakery_commute_intents');
  assert.deepEqual(await read(),{...actual,housed:null,onDuty:null,commuted:null,commuting:null});
  sqlite.exec('DROP TABLE world63_formal_motion_receipts');
  assert.deepEqual(await read(),{...actual,housed:null,onDuty:null,commuted:null,commuting:null,moving:null,travelled:null});
  sqlite.exec('DROP TABLE society_pop_authority_proofs; PRAGMA query_only=ON');
  assert.deepEqual(await read(),{...emptyStatisticsEvents('hour'),covered:1536});
});

test('an older optional table only disables the affected metrics, without a migration',async t=>{
  const {read,sqlite}=await fixture(t);
  sqlite.exec('ALTER TABLE world63_residential_unit_registration_v1 RENAME COLUMN verified_sleeping_places TO old_beds');
  assert.deepEqual(await read(),{...actual,housed:null});
  sqlite.exec('ALTER TABLE world63_npc_bakery_commute_intents RENAME COLUMN kind TO old_kind');
  assert.deepEqual(await read(),{...actual,housed:null,commuted:null,commuting:null});
  sqlite.exec('ALTER TABLE world63_formal_job_choice_receipts RENAME COLUMN shift_end TO old_end');
  assert.deepEqual(await read(),{...actual,housed:null,onDuty:null,commuted:null,commuting:null});
  sqlite.exec('ALTER TABLE society_pop_members RENAME COLUMN state_hash TO old_state');
  assert.deepEqual(await read(),{...emptyStatisticsEvents('hour'),covered:1536,travelled:2,moving:1});
});

test('large historical ledgers suppress only incomplete online totals; a read-only copy remains exact',async t=>{
  const {read,db,scope,sqlite}=await fixture(t);
  // Fill immutable history with non-selected, expired choices.
  const choices='world63_formal_job_choice_receipts',receipts='world63_formal_motion_receipts';
  const append=(table,n,changes,where)=>{
    const cols=sqlite.prepare('PRAGMA table_info('+table+')').all().map(x=>changes[x.name]??x.name);
    sqlite.prepare('WITH RECURSIVE ids(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM ids WHERE i<?) '+
      'INSERT INTO '+table+' SELECT '+cols.join(',')+' FROM '+table+' CROSS JOIN ids WHERE '+where).run(n);
  };
  append(choices,eventReadLimit-3,{request_id:"'extra-'||i",choice_receipt:"'choice-'||i",
    outcome:"'declined'",choice:"'decline'"},"ordinal=3");
  assert.deepEqual(await read(),actual);
  append(choices,1,{request_id:"'last'",choice_receipt:"'last'",outcome:"'declined'",choice:"'decline'"},"ordinal=1");
  assert.deepEqual(await read(),{...actual,onDuty:null,limited:['shifts']});
  append(receipts,motionReadLimit,{request_id:"'extra-'||i",kind:"'hold'"},"subject_key='4' AND kind='hold'");
  assert.deepEqual(await read(),{...actual,onDuty:null,commuted:null,commuting:null,moving:null,travelled:null,
    limited:['shifts','motion']});
  sqlite.exec('PRAGMA query_only=ON;BEGIN');
  assert.deepEqual(await readStatisticsEvents(db,scope,'hour',{offline:true}),actual);
  sqlite.exec('ROLLBACK;PRAGMA query_only=OFF');
  // The actual post selection index skips the unrelated declined history.
  createSelectedChoiceIndex(sqlite);
  assert.deepEqual(await read(),{...actual,commuted:null,commuting:null,moving:null,travelled:null,limited:['motion']});
});

test('an empty verified sample reports zero rather than drawing from modeled schedules',async t=>{
  const {read}=await fixture(t,{reserved:[],sample:false});
  assert.deepEqual(await read(),{...Object.fromEntries(Object.keys(actual).map(k=>[k,0])),covered:1536,period:'hour'});
});

test('invalid, overlapping and cross-district scopes, stale heads and unknown windows fail closed',async t=>{
  const {read,db,sqlite,scope,queries}=await fixture(t);
  const d=scope.windows[0][2];
  for(const windows of [null,[null],[],[[1,3,d],[3,5,d]],[[1,2,'YD']],[[1,25000000,d]],[[1.5,3,d]]]){
    assert.deepEqual(await readStatisticsEvents(db,{...scope,windows}),emptyStatisticsEvents('hour'));
  }
  assert.deepEqual(await read('__proto__'),emptyStatisticsEvents('__proto__'));
  assert.equal(queries.length,0);
  assert.equal(sameStatisticsHead(scope,{...scope,epochAt:0}),false);
  sqlite.exec('UPDATE society_world SET version=version+1');
  assert.deepEqual(await read(),emptyStatisticsEvents('hour'));
});

test('full approved set and the entire frozen index use range searches and the same query count',async t=>{
  const {read,db,scope,queries,sqlite}=await fixture(t,{partitions:1322});
  assert.deepEqual(await read(),{...actual,covered:600000});
  const windows=populationIndexInfo().districts.map(d=>[d.ordinalFirst,d.ordinalLast,d.district]);
  assert.equal(windows.length,296);
  assert.deepEqual(await readStatisticsEvents(db,{...scope,windows}),{...actual,covered:25000000,
    materialized:6,housed:3,recordedHomes:3,travelled:3,moving:2});
  assert.equal(queries.length,8);
  const plan=queries.slice(-2).flatMap(sql=>sqlite.prepare('EXPLAIN QUERY PLAN '+sql)
    .all(scope.epochId,scope.epochAt,scope.worldVersion,scope.worldMs,scope.worldMs-3600000,JSON.stringify(windows))
    .map(q=>q.detail)).join('\n');
  assert.match(plan,/SEARCH m USING .*ordinal>\? AND ordinal<\?/);
  assert.match(plan,/SEARCH h USING .*subject_key>\? AND subject_key<\?/);
  assert.equal(plan.match(/SEARCH c USING INDEX society_pop_source_cid_idx \(<expr>=\?\)/g)?.length,2);
  assert.match(plan,/SEARCH r USING .*subject_kind=\? AND subject_key=\?/);
  assert.doesNotMatch(plan,/SCAN (m|r|h)\b/);
});

test('TEXT motion keys are range checked at every change in decimal width up to 25 million',async t=>{
  const {db,walk,scope}=await fixture(t,{reserved:[],sample:false});
  const ordinals=[1,9,10,99,100,999,1000,9999,10000,99999,100000,999999,1000000,9999999,10000000,25000000];
  for(const n of ordinals)await walk(n,[['walk',scope.worldMs]]);
  const windows=populationIndexInfo().districts.map(d=>[d.ordinalFirst,d.ordinalLast,d.district]);
  const all=await readStatisticsEvents(db,{...scope,windows});
  assert.equal(all.moving,ordinals.length);
  assert.equal(all.travelled,ordinals.length);
  const end=await readStatisticsEvents(db,{...scope,windows:[[24999999,25000000,windows.at(-1)[2]]]});
  assert.equal(end.travelled,1);
  const start=await readStatisticsEvents(db,{...scope,windows:[[9,10,windows[0][2]],[99,100,windows[0][2]]]});
  assert.equal(start.travelled,4);
});
