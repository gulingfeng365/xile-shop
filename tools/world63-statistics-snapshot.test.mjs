import test from 'node:test';
import assert from 'node:assert/strict';
import {backup} from 'node:sqlite';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {statisticsArchive,exportStatistics} from './world63-statistics-snapshot.mjs';

const {statisticsWebFixture}=await import('../development/society/world63-statistics-fixture.mjs');
const {readStatisticsReport}=await import('../development/society/world63-statistics-report.mjs');

test('all offline views are read-only, disjoint and equal to authenticated report aggregates',async t=>{
  const {sqlite,db,clock}=await statisticsWebFixture({partitions:1322,initialized:1100,ticks:846});
  t.after(()=>sqlite.close());
  await assert.rejects(statisticsArchive(sqlite),/只读/);
  sqlite.exec('PRAGMA query_only=ON;BEGIN');
  const {reports,economy}=await statisticsArchive(sqlite,{synthetic:true,clock});
  sqlite.exec('ROLLBACK');
  assert.equal(Object.keys(reports).length,372);
  assert.equal(economy.economy.income.recipients,1);
  assert.equal(economy.economy.income.total,12);
  assert.equal(economy.economy.housing.value,1888/1890);
  for (const p of Object.values(reports)) {
    const {children,cohort}=p;
    if(children.length)for(const k of ['target','modelPopulation','admitted','initialized','active'])
      assert.equal(children.reduce((n,c)=>n+c[k],0),cohort[k]);
    for (const population of ['scheduled','index']) for(const period of ['hour','day']){
      const {events,byArea}=p.variants[population][period];
      assert.equal(events.covered,population==='index'?cohort.modelPopulation:cohort.admitted);
      for(const k of ['housed','onDuty','travelled','commuted','commuting','moving']){
        if(children.length)assert.equal(children.reduce((n,c)=>n+byArea[c.territoryId][k],0),events[k]);
        for(const c of children)
          assert.equal(byArea[c.territoryId][k],reports[c.territoryId].variants[population][period].events[k]);
      }
      assert(events.commuted<=events.travelled);
    }
  }
  for(const [area,population,period] of [['YD','scheduled','hour'],['YD-BC','index','day'],['YD-BC-01-D01','scheduled','day']]) {
    const {variants,...base}=reports[area];
    assert.deepEqual({...base,population,period,...variants[population][period]},
      await readStatisticsReport(db,{area,population,period},{clock}));
  }
});

test('hour and day stay disjoint by person across the approved cohort and every 25M page boundary',async t=>{
  const {pageSize}=await import('../development/society/world63-statistics-events-offline.mjs');
  const {sqlite,db,clock,scope,walk}=await statisticsWebFixture({partitions:3,sample:false,reserved:[]});
  t.after(()=>sqlite.close());
  const n=1536, now=scope.worldMs;
  // A traveler on either side of each complementary page. One has only a
  // walk on the excluded lower hour boundary, one has two recent steps.
  let pairs=0;
  for(let last=n+pageSize;last<25000000;last+=pageSize){
    await walk(last,[['walk',now-3600000]]);
    await walk(last+1,[['walk',now-1000],['walk',now]]);
    pairs++;
  }
  await walk(1,[['walk',now-2000],['hold',now]]);
  await walk(25000000,[['walk',now]]);
  sqlite.exec('PRAGMA query_only=ON;BEGIN');
  const {reports}=await statisticsArchive(sqlite,{clock});
  const {scheduled,index}=reports.YD.variants;
  assert.deepEqual([scheduled.day.events.covered,scheduled.day.events.travelled,scheduled.hour.events.moving],[n,1,0]);
  assert.deepEqual([index.hour.events.covered,index.hour.events.travelled,index.day.events.travelled,index.day.events.moving],
    [25000000,pairs+2,2*pairs+2,pairs+1]);
  sqlite.exec('ROLLBACK');
  for(const period of ['hour','day']){
    const live=await readStatisticsReport(db,{period,population:'index'},{clock});
    assert.deepEqual(live.events,index[period].events);
    assert.deepEqual(live.byArea,index[period].byArea);
  }
});

test('local snapshot export neither changes its source nor overwrites a report nor includes private fields',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'statistics-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const {sqlite}=await statisticsWebFixture();
  t.after(()=>sqlite.close());
  const db=join(dir,'source.sqlite'), out=join(dir,'statistics.html');
  await backup(sqlite,db);
  const digest=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
  const before=digest(db);
  const result=await exportStatistics('--snapshot',db,out);
  assert.equal(result.synthetic,false);
  assert.equal(result.areas,372);
  assert.equal(digest(db),before);
  const html=readFileSync(out,'utf8');
  assert.match(html,/全国统计局 · 离线快照/);
  assert.doesNotMatch(html,/fixture-|house-1|statistics-fixture|npc-cid-|proof-payment|999999|npc-economy:|manifestId|token_hash/);
  const expected=digest(out);
  await assert.rejects(exportStatistics('--snapshot',db,out),{code:'EEXIST'});
  assert.equal(digest(out),expected);
});
