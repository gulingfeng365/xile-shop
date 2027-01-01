// One isolated Worker, a synthetic in-memory D1 and the real source
// dispatcher, session and clock validator. No website or production reads.
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {captureStatistics} from './world63-statistics-history-owner.mjs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import {eventReadLimit,statisticsHeadSQL,readStatisticsEvents} from './world63-statistics-events.mjs';
import {createStatisticsCounter} from './world63-statistics-counter.mjs';
import {copyFixture} from './world63-statistics-d1-fixture.mjs';

process.env.CITY_NATIONAL='1';
const {expiredSelectionsSQL,statisticsWebFixture,statisticsPath,statisticsOrigin,statisticsSession,ownerId}=await import('./world63-statistics-fixture.mjs');

test('packed source router verifies the session and returns all statistics from Workerd and D1', {timeout:180000}, async t=>{
  const {Miniflare,convertV4MiniflareOptions}=await import('miniflare'), {build}=await import('esbuild');
  const {sqlite,clock}=await statisticsWebFixture({partitions:1322,choiceIndex:true});
  t.after(()=>sqlite.close());
  const compile=await build({
    stdin:{contents:`import {world63OwnerEntry} from './world63-owner-entry.mjs';
      import {world63CutoverRouter} from './world63-cutover-router.mjs';
      const app=world63CutoverRouter(world63OwnerEntry({}));
      export default {fetch(req,env) {
        return app.fetch(req,{...env,WORLD_CLOCK:{fetch:async()=>Response.json(${JSON.stringify(clock)})}});
      }};`,resolveDir:fileURLToPath(new URL('.',import.meta.url))},
    bundle:true,write:false,format:'esm',target:'es2022',platform:'browser',minify:true,
    // Query strings are browser-only cache keys, not local filenames.
    plugins:[{name:'map-assets',setup(b){b.onResolve({filter:/\.m?js\?v=/},a=>({path:resolve(a.resolveDir,a.path.split('?')[0])}))}}],
    define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'}
  });
  const script=compile.outputFiles[0].text;
  const options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
    modules:true,script,d1Databases:{XILE_DB:'statistics-integration',XILE_STATISTICS_DB:'statistics-archive'},d1Persist:false,
    bindings:{WORLD63_STATISTICS_ARCHIVE:'enabled-v1',XILE_OWNER_UID:ownerId,WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled'}};
  const mf=new Miniflare(convertV4MiniflareOptions?.(options)??options);
  t.after(()=>mf.dispose());
  const db=await mf.getD1Database('XILE_DB');
  await copyFixture(sqlite,db);
  const archive=await mf.getD1Database('XILE_STATISTICS_DB');
  const ddl=readFileSync(new URL('world63-statistics-history-candidate.sql',import.meta.url),'utf8');
  await archive.prepare(ddl).run();
  const internal={XILE_DB:db,XILE_STATISTICS_DB:archive,WORLD63_STATISTICS_ARCHIVE:'enabled-v1',
    WORLD_CLOCK:{fetch:async()=>Response.json(clock)}};
  assert.equal((await captureStatistics(internal)).changed,3);
  const get=(query='',cookie=statisticsSession,headers={},method='GET')=>mf.dispatchFetch(statisticsOrigin+statisticsPath+query,{
    method, headers:{Cookie:'__Host-xile_session='+cookie,'X-Xile-Map-Mode':'national-63',...headers}
  });
  const head=()=>db.prepare('SELECT version,(SELECT count(*) FROM society_pop_events) events,(SELECT count(*) FROM society_receipts) receipts FROM society_world').first();
  const initial=await head();
  // Exercise the recursive exact-key path and selected-shift partial
  // index in the D1 engine itself, even with a sparse test database.
  const cursor=await db.prepare(statisticsHeadSQL).first();
  const partial=await readStatisticsEvents(db,{...cursor,windows:[[1,16384,'YD-BC-01-D01']]},'hour',{exact:true});
  assert.deepEqual([partial.covered,partial.housed,partial.onDuty,partial.travelled,partial.moving,partial.commuting],
    [16384,3,1,3,2,1]);
  assert.equal((await get('','')).status,401);
  assert.equal((await get('&feed=x')).status,400);
  assert.equal((await get('',statisticsSession,{},'POST')).status,405);
  const doc=await get('',statisticsSession,{Accept:'text/html'});
  const html=await doc.text();
  assert.equal(doc.status,200);
  assert.match(html,/全国统计局/);
  assert.match(html,/data-section="economy"/);
  // esbuild minification must preserve a standalone CSP-nonced client.
  const client=html.match(/<script nonce="\w+">([\s\S]+)<\/script>/)[1];
  assert.doesNotThrow(()=>new Function(client));
  const start=performance.now();
  const a=await (await get()).json();
  t.diagnostic(JSON.stringify({bytes:Buffer.byteLength(script),compressedBytes:gzipSync(script).length,
    requestMs:Math.round(performance.now()-start),status:a.cohort?.status,events:a.events}));
  assert.equal(a.cohort?.admitted,600000);
  assert.equal(a.cohort.active,599995);
  assert.equal(a.history.day[0].covered,600000);
  assert.equal(a.history.day[0].travelled,3);
  assert.deepEqual(a.history.day,a.history.year);
  assert.deepEqual([a.events.housed,a.events.onDuty,a.events.commuted,a.events.travelled],[2,1,1,2]);
  assert.equal(a.byArea['YD-BC'].housed,2);
  const b=await (await get('&population=index&period=day')).json();
  assert.equal(b.events.covered,25000000);
  assert.equal(b.events.housed,3);
  assert.equal(b.events.travelled,4);
  assert.equal((await get('&batch=1','fixture-reader')).status,403);
  const collect=createStatisticsCounter({population:'scheduled',period:'hour',area:'YD'});
  let tag,combined;
  for(let number=1;number<=5;number++) {
    const page=await get('&batch='+number,statisticsSession,tag?{'If-Match':tag}:{});
    assert.equal(page.status,200);
    tag=page.headers.get('ETag');
    combined=collect(await page.json(),tag);
    if(number!==5)assert.equal(combined,null);
  }
  assert.deepEqual(combined,{...a,batches:5});
  assert.equal((await get('&section=economy','fixture-reader')).status,403);
  const {economy:e}=await (await get('&section=economy')).json();
  assert.equal(e.income.total,12);
  assert.equal(e.vehicles.value,.5);
  assert.equal(e.business.value,25);
  assert.equal(e.housing.value,1888/1890);
  assert.equal(e.housing.public.assigned,3);
  await db.prepare(expiredSelectionsSQL(sqlite)).bind(eventReadLimit).run();
  const district='&area=YD-BC-01-D01';
  const capped=await (await get(district)).json();
  assert.deepEqual(capped.events.limited,['shifts']);
  const filtered=await (await get(district+'&batch=1')).json();
  assert.equal(filtered.part.events.onDuty,1);
  assert.equal(filtered.part.events.limited,undefined);
  assert.deepEqual(await head(),initial);
});
