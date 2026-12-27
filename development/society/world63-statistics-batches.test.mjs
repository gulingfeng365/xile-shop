import test from 'node:test';
import assert from 'node:assert/strict';
import {readStatisticsReport} from './world63-statistics-report.mjs';
import {readStatisticsBatch,batchSize,maxBatches} from './world63-statistics-batches.mjs';
import {createStatisticsCounter} from './world63-statistics-counter.mjs';
import {readStatisticsCohort} from './world63-statistics-cohort.mjs';
import {eventReadLimit,motionReadLimit,readStatisticsEvents} from './world63-statistics-events.mjs';
import {expiredSelectionsSQL,statisticsWebFixture,statisticsOrigin,statisticsPath,statisticsSession} from './world63-statistics-fixture.mjs';

process.env.CITY_NATIONAL='1';
const {world63OwnerEntry}=await import('./world63-owner-entry.mjs');
const app=world63OwnerEntry({});
const base={section:'population',area:'YD',population:'scheduled',period:'hour'};

async function setup(t,options={}) {
  const f=await statisticsWebFixture(options);
  t.after(()=>f.sqlite.close());
  const get=(query,{match,session=statisticsSession,method='GET',html=false}={})=>app.fetch(
    new Request(statisticsOrigin+statisticsPath+'&'+query,{method,headers:{
      'X-Xile-Map-Mode':'national-63',Accept:html?'text/html':'application/json',
      Cookie:'__Host-xile_session='+session,...(match===undefined?{}:{'If-Match':match})
    }}),f.env);
  const read=(n,q=base,match,db=f.db)=>readStatisticsBatch(db,{...q,batch:String(n)},{clock:f.clock,match});
  return {...f,get,read};
}

test('only an authenticated owner can request server-sized count parts with a valid continuation',async t=>{
  const {get,queries}=await setup(t);
  for(const query of ['batch=0','batch=01','batch=+1','batch=1.0','batch=1&batch=2',
    'batch=192','batch=1&ordinal=1','batch=1&section=economy','batch=2&limit=1','batch=1&cursor=test'])
    assert.equal((await get(query)).status,400,query);
  assert.equal((await get('batch=1',{html:true})).status,400);
  assert.equal((await get('batch=1',{method:'POST'})).status,405);
  assert.equal(queries.length,0);
  assert.equal((await get('batch=1',{session:''})).status,401);
  assert.equal((await get('batch=1',{session:'fixture-reader'})).status,403);
  assert.equal((await get('batch=1',{match:'*'})).status,428);
  assert.equal((await get('batch=2')).status,428);
  const res=await get('batch=1');
  assert.equal(res.status,200);
  assert.match(res.headers.get('Cache-Control'),/private, no-store/);
  const match=res.headers.get('ETag');
  assert.match(match,/^"[0-9a-f]{64}"$/);
  const body=await res.json();
  assert.equal(body.number,1);
  assert.equal(body.total,1);
  assert.equal(body.section,'population-part');
  assert.ok(!('events' in body));
  assert.doesNotMatch(JSON.stringify(body),/windows|ordinal|epochId|actor_id|npc-cid-|fixture-|frontier|house-|requestId|approvalId|hash/i);
  assert.equal((await get('batch=2',{match})).status,400);
  assert.equal((await get('batch=2&population=index',{match})).status,412);
  assert.equal((await get('batch=2&period=day',{match})).status,412);
  assert.equal((await get('batch=2&area=YD-BC',{match})).status,412);
  assert.equal((await get('batch=2',{match,session:'fixture-reader'})).status,403);
});

test('correctly placed terminal IDs, several steps and unmaterialized walkers match the regular report',async t=>{
  const {db,clock,read,scope,sqlite,walk}=await setup(t,{partitions:1322});
  const now=scope.worldMs;
  await walk(25000000,[['walk',now-1500],['walk',now]]);
  await walk(24999999,[['walk',now-3600000],['hold',now]]);
  sqlite.exec('PRAGMA query_only=ON');
  for(const selection of [base,{...base,area:'YD-BC-01-D01',period:'day'}]) {
    const collect=createStatisticsCounter(selection);
    let tag,whole;
    for(let n=1;!whole;n++){
      const part=await read(n,selection,tag);
      assert.equal(part.ok,true,part.code);
      tag=part.tag;
      whole=collect(part.body,tag);
      if(n===1&&selection.area==='YD'){
        assert.equal(part.body.total,5);
        assert.equal(part.body.part.events.covered,batchSize);
        assert.equal(whole,null);
      }
      assert.ok(n<=5);
    }
    assert.deepEqual(whole,{...await readStatisticsReport(db,selection,{clock}),batches:whole.batches});
  }
  const first=await read(1,{...base,population:'index'});
  const last=await read(maxBatches,{...base,population:'index'},first.tag);
  assert.equal(first.body.total,maxBatches);
  assert.equal(last.body.part.events.covered,25000000%batchSize);
  assert.deepEqual([last.body.part.events.moving,last.body.part.events.travelled],[1,1]);
});

test('all 191 live parts cover 25M IDs once, including both ends of every page and all district rollups',async t=>{
  const {walk,scope,sqlite,clock,db,read,queries}=await setup(t,{reserved:[],sample:false});
  const q={...base,population:'index',period:'day'};
  for(let i=0;i<maxBatches;i++){
    await walk(i*batchSize+1,[['walk',scope.worldMs-1000],['walk',scope.worldMs]]);
    await walk(Math.min((i+1)*batchSize,25000000),[['walk',scope.worldMs-3600000],['hold',scope.worldMs]]);
  }
  sqlite.exec('PRAGMA query_only=ON');
  queries.length=0;
  const accept=createStatisticsCounter(q);
  const start=performance.now();
  let tag,report;
  for(let n=1;n<=maxBatches;n++){
    const item=await read(n,q,tag);
    assert.ok(item.ok,item.code);
    assert.equal(item.body.total,191);
    assert.equal(item.body.part.events.travelled,2);
    assert.equal(item.body.part.events.moving,1);
    tag=item.tag;
    report=accept(item.body,tag);
    if(n<maxBatches)assert.equal(report,null);
  }
  const duration=performance.now()-start;
  assert.equal(report.events.travelled,382);
  assert.equal(report.events.covered,25000000);
  assert.equal(report.batches,191);
  assert.ok(queries.every(sql=>!sql.includes('points(lo,hi,area)')));
  assert.ok(queries.every(sql=>/^\s*(SELECT|WITH)\b/.test(sql)));
  const normal=await readStatisticsReport(db,q,{clock});
  assert.deepEqual(report,{...normal,batches:maxBatches});
  t.diagnostic(JSON.stringify({synthetic:true,people:report.events.covered,parts:maxBatches,
    walkers:report.events.travelled,ms:Math.round(duration)}));
});

test('no mix across appends or revocations made at the same world version and tick',async t=>{
  const {read,scope,walk,sqlite,db}=await setup(t);
  const q={...base,population:'index'};
  const one=await read(1,q);
  await walk(25000000,[['walk',scope.worldMs]]);
  assert.equal((await read(2,q,one.tag)).code,'world-changed');
  const live=await read(1,q);
  assert.notEqual(live.tag,one.tag);
  sqlite.exec("INSERT INTO world63_pop_activity_revocation_v1 VALUES('fixture-activity','revocation',1)");
  assert.equal((await read(2,q,live.tag)).code,'world-changed');
  const after=await read(1,q);
  let changed=false;
  const racing={...db,async batch(statements){
    const result=await db.batch(statements);
    if (!changed) {
      changed=true;
      await walk(20000000,[['walk',scope.worldMs]]);
    }
    return result;
  }};
  assert.equal((await read(2,q,after.tag,racing)).code,'world-changed');
  const next=await read(1,q);
  sqlite.exec("UPDATE society_world SET body=json_set(body,'$.tick',13)");
  assert.equal((await read(2,q,next.tag)).code,'world-changed');
});

test('client accepts only matching contiguous complete counts and never exposes partial results',async t=>{
  const {read}=await setup(t);
  const q={...base,population:'index'};
  const a=await read(1,q), b=await read(2,q,a.tag);
  const wrong='"'+'f'.repeat(64)+'"';
  const mutations=[
    r=>r.number=1,r=>r.number=3,r=>r.total--,r=>r.size++,r=>r.period='day',
    r=>r.part.events.travelled=1,r=>r.part.events.covered--,
    r=>r.part.events.moving=1,r=>r.part.events.commuting=1,
    r=>Object.values(r.part.byArea)[0].moving=1,
    r=>r.part.byArea={},r=>r.basis=a.body.basis,r=>r.area='YD-BC'
  ];
  for (const alter of mutations){
    const accept=createStatisticsCounter(q);
    assert.equal(accept(a.body,a.tag),null);
    const forged=structuredClone(b.body);
    alter(forged);
    assert.throws(()=>accept(forged,a.tag),/inconsistent/);
    assert.throws(()=>accept(b.body,a.tag),/inconsistent/);
  }
  const accept=createStatisticsCounter(q);
  assert.equal(accept(a.body,a.tag),null);
  assert.throws(()=>accept(b.body,wrong),/inconsistent/);
  const single=await read(1);
  const once=createStatisticsCounter(base);
  assert.equal(once(single.body,single.tag).batches,1);
  assert.throws(()=>once(single.body,single.tag),/inconsistent/);
});

test('exact motion points ignore other widths and guard the maximum per-SQL subject count',async t=>{
  const {sqlite,queries,db}=await setup(t);
  const {scope}=await readStatisticsCohort(db);
  const windows=[[1,9,scope.windows[0][2]]];
  const active={...scope,windows};
  queries.length=0;
  const direct=await readStatisticsEvents(db,active,'hour',{exact:true});
  assert.equal(direct.travelled,2);
  const plan=sqlite.prepare('EXPLAIN QUERY PLAN '+queries.at(-1))
    .all(active.epochId,active.epochAt,active.worldVersion,active.worldMs,active.worldMs-3600000,JSON.stringify(windows))
    .map(x=>x.detail).join('\n');
  assert.match(plan,/SEARCH h USING INDEX .*subject_key=\?/);
  assert.doesNotMatch(plan,/SCAN [hr]\b/);
  const huge={...active,windows:[[1,16385,windows[0][2]]]};
  const n=queries.length;
  assert.equal((await readStatisticsEvents(db,huge,'hour',{exact:true})).covered,null);
  assert.equal(queries.length,n);
});

test('dense histories split only between people and an oversized single person prevents a total',async t=>{
  const {read,db,clock,sqlite,queries}=await setup(t);
  const normal=await readStatisticsReport(db,base,{clock});
  const table='world63_formal_motion_receipts';
  const fields=sqlite.prepare('PRAGMA table_info('+table+')').all().map(x=>
    x.name==='request_id'?"'hold-'||subject_key||'-'||i":x.name);
  const fill=sqlite.prepare(`WITH RECURSIVE ids(i) AS (
      SELECT CAST(? AS INTEGER) UNION ALL SELECT i+1 FROM ids WHERE i<?)
      INSERT INTO ${table} SELECT ${fields.join(',')} FROM ${table} CROSS JOIN ids
      WHERE request_id=? AND kind='hold'`);
  for(const key of ['motion-4-2','motion-5-1']){
    assert.equal(fill.run(1,motionReadLimit/2,key).changes,motionReadLimit/2);
  }
  const overflow=await readStatisticsReport(db,base,{clock});
  assert.equal(overflow.events.travelled,null);
  assert.deepEqual(overflow.events.limited,['motion']);
  queries.length=0;
  const a=await read(1);
  assert.ok(a.ok,a.code);
  assert.ok(queries.filter(sql=>sql.includes('points(lo,hi,area)')).length>1);
  assert.deepEqual(createStatisticsCounter(base)(a.body,a.tag),{...normal,batches:1});
  fill.run(motionReadLimit/2+1,motionReadLimit,'motion-4-2');
  sqlite.exec('PRAGMA query_only=ON');
  queries.length=0;
  assert.deepEqual(await read(1),{ok:false,code:'too-dense'});
  assert.ok(queries.filter(sql=>sql.includes('points(lo,hi,area)')).length<=24);
});

test('an owner part isolates current shifts from long histories without exposing selection keys',async t=>{
  for(const choiceIndex of [true,false]){
    const {read,db,clock,queries,sqlite}=await setup(t,{choiceIndex});
    const expected=await readStatisticsReport(db,base,{clock});
    sqlite.prepare(expiredSelectionsSQL(sqlite)).run(eventReadLimit);
    const standard=await readStatisticsReport(db,base,{clock});
    assert.deepEqual(standard.events.limited,['shifts']);
    assert.equal(standard.events.onDuty,null);
    queries.length=0;
    const a=await read(1);
    assert.ok(a.ok,a.code);
    assert.equal(queries.filter(sql=>sql.includes('json_group_array(entry)')).length,1);
    assert.deepEqual(createStatisticsCounter(base)(a.body,a.tag),{...expected,batches:1});
    assert.doesNotMatch(JSON.stringify(a.body),/shiftKeys|old-job-|entries|old-choice-|rowid|ordinal/);
    const unavailable={...db,prepare(sql){
      if(sql.includes('json_group_array(entry)'))throw Error('optional history read failed');
      return db.prepare(sql);
    }};
    const fallback=await read(1,base,undefined,unavailable);
    assert.deepEqual(fallback.body.part.events,standard.events);
    // If nothing is in shift, an empty complete set gives a verified 0.
    sqlite.exec("UPDATE world63_formal_job_choice_receipts SET shift_end=shift_start+1000 WHERE request_id='j1'");
    const finished=await read(1);
    assert.equal(finished.body.part.events.onDuty,0);
    // A corrupt or overfull active schedule cannot yield a partial total.
    sqlite.exec("UPDATE world63_formal_job_choice_receipts SET shift_end=epoch_at+86400000 WHERE request_id LIKE 'old-job-%' OR request_id='j1'");
    const limited=await read(1);
    assert.equal(limited.body.part.events.onDuty,null);
    assert.deepEqual(limited.body.part.events.limited,['shifts']);
    assert.equal(limited.body.part.events.travelled,2);
  }
});
