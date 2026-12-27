import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {statisticsWebFixture,statisticsSession,statisticsPath,statisticsOrigin} from './world63-statistics-fixture.mjs';
import {readStatisticsReport} from './world63-statistics-report.mjs';

process.env.CITY_NATIONAL='1';
const {world63OwnerEntry}=await import('./world63-owner-entry.mjs');
const app=world63OwnerEntry({});
async function web(t,options={}) {
  const f=await statisticsWebFixture(options);
  t.after(()=>f.sqlite.close());
  const get=(suffix='',{env={},session=statisticsSession,html=false,method='GET',headers={}}={})=>
    app.fetch(new Request(statisticsOrigin+statisticsPath+suffix,{
      method,headers:{Cookie:'__Host-xile_session='+session,
        ...(html?{Accept:'text/html'}:{Accept:'application/json','X-Xile-Map-Mode':'national-63'}),...headers}
    }),{...f.env,...env});
  return {...f,get};
}

test('official map route, authenticated document, no public cache and no embedded records',async t=>{
  const {get,queries}=await web(t);
  const panel=readFileSync(new URL('../../site/city2d-formal-population-panel.js',import.meta.url),'utf8');
  assert(panel.includes(statisticsPath));
  assert.equal((await get('',{env:{WORLD63_OWNER_ROLLOUT:null}})).status,404);
  assert.equal((await get('',{session:''})).status,401);
  assert.equal((await get('',{html:true,session:'invalid'})).status,401);
  const html=await get('',{html:true}),body=await html.text();
  assert.equal(html.status,200);
  assert.match(html.headers.get('Content-Type'),/text\/html/);
  assert.match(html.headers.get('Cache-Control'),/private, no-store/);
  assert.match(html.headers.get('Vary'),/Cookie.*Accept/);
  const nonce=body.match(/<script nonce="([a-z0-9]+)">/)[1];
  const csp=html.headers.get('Content-Security-Policy');
  assert(csp.includes("script-src 'nonce-"+nonce+"'"));
  assert(csp.includes("frame-ancestors 'none'"));
  assert(!csp.includes('unsafe-'));
  assert(!body.includes(statisticsSession));
  assert(!body.includes('fixture-economic-player'));
  assert.match(body,/全国统计局/);
  assert.match(body,/data-section="economy"/);
  assert(!(await (await get('',{html:true})).text()).includes(nonce));
  assert(!queries.some(q=>q.includes('society_world')));
});

test('rejects writes, conflicting query strings, arbitrary ranges, untrusted origins and unknown feeds before any SQL',async t=>{
  const {get,queries}=await web(t);
  for(const method of ['POST','PUT','DELETE','HEAD']) {
    const res=await get('&feed=personal-journal',{method});
    assert.equal(res.status,405);
    assert.equal(res.headers.get('Allow'),'GET');
  }
  for(const q of ['&feed=x','&period=hour&period=day','&area=anywhere','&section=__proto__','&period=week',
    '&area=','&population=all','&section=economy&area=YD','&worldMs=1','&ordinal=1','&windows=1','&district=x','&token=1']) {
    assert.equal((await get(q)).status,400,q);
  }
  assert.equal((await get('&area=YD',{html:true})).status,400);
  assert.equal((await get('',{headers:{Origin:'https://elsewhere.invalid'}})).status,403);
  assert.equal((await get('',{headers:{'X-Xile-Map-Mode':''}})).status,403);
  assert.equal(queries.length,0);
});

test('population scopes and geographic rollups are public only to authenticated sessions and expose no identities',async t=>{
  const {get,sqlite,queries}=await web(t,{partitions:1322});
  sqlite.exec('PRAGMA query_only=ON');
  const a=await (await get('',{session:'fixture-reader'})).json();
  assert.equal(a.asOf.local,'2026-07-08 09:00:00');
  assert.equal(a.asOf.lagMs,120000);
  assert.equal(a.cohort.modelPopulation,25000000);
  assert.equal(a.cohort.admitted,600000);
  assert.equal(a.cohort.active,599995);
  assert.equal(a.events.covered,600000);
  assert.equal(a.events.housed,2);
  assert.equal(a.events.onDuty,1);
  assert.equal(a.events.travelled,2);
  assert.equal(a.events.commuted,1);
  assert.equal(a.children.length,12);
  for(const key of ['target','admitted','initialized','reserved','modelPopulation','active'])
    assert.equal(a.children.reduce((n,c)=>n+c[key],0),a.cohort[key]);
  for(const key of ['covered','housed','onDuty','commuted','travelled','commuting','moving'])
    assert.equal(Object.values(a.byArea).reduce((n,c)=>n+c[key],0),a.events[key]);
  assert.equal(a.byArea['YD-BC'].onDuty,1);
  assert.equal(a.byArea['YD-XL'].onDuty,0);
  assert.doesNotMatch(JSON.stringify(a),/fixture-|epochId|ordinal|windows|npc-cid-|registration|hash|assignmentId|grant_|house-|requestId|receiptId|proofId/i);
  const b=await (await get('&period=day&population=index')).json();
  assert.equal(b.events.covered,25000000);
  assert.equal(b.events.housed,3);
  assert.equal(b.events.travelled,4);
  const c=await (await get('&area=YD-BC-01-D01')).json();
  assert.deepEqual(c.trail.map(x=>x.name),['原耽国','北辰州','北辰市','辰门区']);
  assert.equal(c.children.length,0);
  assert.equal(c.events.covered,c.cohort.admitted);
  assert.equal(c.events.housed,2);
  assert(queries.every(q=>/^\s*(SELECT|WITH)\b/i.test(q)));
});

test('economy is on demand, restricted to the existing owner and never includes balances, accounts or company details',async t=>{
  const {get,sqlite}=await web(t);
  sqlite.exec('PRAGMA query_only=ON');
  const reader={session:'fixture-reader'};
  assert.doesNotMatch(await (await get('',{...reader,html:true})).text(),/data-section="economy"/);
  assert.equal((await get('&section=economy',reader)).status,403);
  assert.equal((await get('&section=economy',{env:{XILE_OWNER_UID:''}})).status,403);
  const response=await get('&section=economy');
  assert.equal(response.status,200);
  const a=await response.json();
  assert.equal(a.economy.vehicles.value,.5);
  assert.equal(a.economy.vehicles.npcOwnershipRate,null);
  assert.equal(a.economy.employment.employed,3);
  assert.equal(a.economy.employment.nationalUnemploymentRate,null);
  assert.equal(a.economy.housing.public.assigned,3);
  assert.equal(a.economy.business.value,25);
  assert.equal(a.economy.model.employment.population,25000000);
  assert.equal(a.economy.model.income.value,null);
  assert.doesNotMatch(JSON.stringify(a),/fixture-|npc-cid-|999999|user_id|incomeEncoded|firm_key|ordinal|epochId/);
});

test('paused time is readable, absent sources stay unknown and no report can mix world cursors',async t=>{
  const {get,db,clock,sqlite}=await web(t,{includeTables:1});
  clock.paused=true;clock.rate=0;
  const a=await (await get()).json();
  assert.equal(a.asOf.paused,true);
  assert.equal(a.cohort.admitted,null);
  assert.equal(a.events.housed,null);
  assert.equal((await (await get('&population=index')).json()).events.housed,3);
  const racing={...db,async batch(statements){
    const rows=await db.batch(statements);
    sqlite.exec('UPDATE society_world SET version=version+1');
    return rows;
  }};
  assert.equal((await readStatisticsReport(racing)).code,'world-changed');
  clock.worldMs=1;
  assert.equal((await get()).status,503);
  sqlite.exec('DELETE FROM society_world');
  assert.equal((await get()).status,503);
});

test('a missing, fractional, boolean or mismatched tick cannot certify a report',async t=>{
  const {get,sqlite,db}=await web(t);
  const set=value=>sqlite.prepare("UPDATE society_world SET body=json_set(body,'$.tick',json(?))").run(value);
  for(const v of ['null','1.5','-1','true','"12"']) {
    set(v);
    assert.equal((await get()).status,503);
    assert.equal((await get('&section=economy')).status,503);
  }
  set('12.0');
  assert.equal((await get()).status,200);
  const racing={...db,async batch(statements){
    const rows=await db.batch(statements);
    set('13');
    return rows;
  }};
  assert.equal((await readStatisticsReport(racing)).code,'world-changed');
});

test('a same-clock admission revocation between cohort and event batches cannot leak old totals',async t=>{
  const {db,lanes,sqlite,get}=await web(t);
  let revoked=false;
  const racing={...db,async batch(statements){
    const rows=await db.batch(statements);
    if (!revoked && rows[0].results[0]?.frontier) {
      sqlite.prepare('INSERT INTO world63_pop_simulation_admission_revocation_v1 VALUES(?,?,1)')
        .run(lanes[0].approvalId,'test-revoke');
      revoked=true;
    }
    return rows;
  }};
  const report=await (await get('',{env:{XILE_DB:racing}})).json();
  assert(revoked);
  assert.equal(report.cohort.admitted,1024);
  assert.equal(report.events.covered,1024);
  assert.equal(report.events.onDuty,0);
  assert.equal(report.events.travelled,0);
  assert(report.cohort.issues.includes('admission-revoked'));
  assert(!JSON.stringify(report).includes('frontier'));
});
