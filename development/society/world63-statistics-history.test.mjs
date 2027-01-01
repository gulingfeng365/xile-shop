import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {adapter} from './world63-statistics-cohort-fixture.mjs';
import {statisticsWebFixture} from './world63-statistics-fixture.mjs';
import {captureStatistics} from './world63-statistics-history-owner.mjs';
import {readStatisticsHistory,withStatisticsHistory,projectObservation} from './world63-statistics-history.mjs';
import {readStatisticsReport} from './world63-statistics-report.mjs';

function archive(t){
  const file=new DatabaseSync(':memory:');
  t.after(()=>file.close());
  file.exec(readFileSync(new URL('world63-statistics-history-candidate.sql',import.meta.url),'utf8'));
  return {file,env:{WORLD63_STATISTICS_ARCHIVE:'enabled-v1',XILE_STATISTICS_DB:adapter(file)}};
}
test('game calendar buckets use the latest verified stock, preserve missing dates and reject stale replacements',async t=>{
  const {file,env:extra}=archive(t);
  const f=await statisticsWebFixture();
  t.after(()=>f.sqlite.close());
  const env={...f.env,...extra};
  const get=async()=>withStatisticsHistory(env,await readStatisticsReport(f.db,{},f));
  const initial=await get();
  const first=await captureStatistics(env);
  assert.equal(first.changed,3);
  assert.equal((await captureStatistics(env)).changed,0);
  const old=await get();
  assert.equal(old.history.day[0].travelled,3);
  assert.deepEqual(old.history.day,old.history.month);
  for(const days of [1,3,35,370]){
    f.clock.worldMs=f.scope.worldMs+days*86400000+120000;
    f.clock.calendar.displayInstantMs=Date.UTC(2026,6,8+days,1,2);
    f.clock.calendar.localIso=new Date(f.clock.calendar.displayInstantMs+28800000).toISOString().slice(0,19)+'.000+08:00';
    f.sqlite.prepare("UPDATE society_world SET version=version+1,body=json_set(body,'$.now',?)").run(f.clock.worldMs-120000);
    await captureStatistics(env);
  }
  const live=await get();
  assert.deepEqual(Object.values(live.history).map(x=>x.length),[5,3,2]);
  assert.equal(live.history.year.at(-1).onDuty,0);
  assert.equal(live.history.year.at(-1).travelled,0);
  assert.deepEqual((await withStatisticsHistory(env,initial)).history.day,old.history.day);
  assert.deepEqual((await readStatisticsHistory(extra.XILE_STATISTICS_DB,
    {...live.asOf,elapsedMs:1},'scheduled')).day,[]);
  assert.equal(file.prepare('SELECT count(*) n FROM world63_statistics_history_v1').get().n,10);
  assert.doesNotMatch(JSON.stringify(live.history),/ordinal|actor|cid|fixture|requestId/);
  assert.throws(()=>projectObservation({...old.history.day[0],commuted:500000}));
});

test('explicit opt-in, independent database, all-or-nothing writes and read-only game',async t=>{
  const {file,env:extra}=archive(t),f=await statisticsWebFixture({partitions:1322});
  t.after(()=>f.sqlite.close());
  const env={...f.env,...extra};
  f.sqlite.exec('PRAGMA query_only=ON');
  await assert.rejects(captureStatistics(f.env),/unconfigured/);
  await assert.rejects(captureStatistics({...env,XILE_STATISTICS_DB:f.db}),/unconfigured/);
  file.exec("CREATE TRIGGER reject_year BEFORE INSERT ON world63_statistics_history_v1 WHEN NEW.grain='year' BEGIN SELECT RAISE(ABORT,'no year'); END");
  await assert.rejects(captureStatistics(env),/no year/);
  assert.equal(file.prepare('SELECT count(*) n FROM world63_statistics_history_v1').get().n,0);
  file.exec('DROP TRIGGER reject_year');
  await captureStatistics(env);
  const r=await withStatisticsHistory(env,await readStatisticsReport(f.db,{},f));
  assert.equal(r.history.day[0].covered,600000);
  const other={...r,area:'YD-BC',history:undefined};
  assert.equal(await withStatisticsHistory(env,other),other);
  file.exec("UPDATE world63_statistics_history_v1 SET observation='{}'");
  assert.equal((await withStatisticsHistory(env,r)).history,null);
});
