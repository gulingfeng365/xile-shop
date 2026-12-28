// Optional, isolated Workerd + D1 check. Install esbuild and miniflare, then
// node --test development/society/world63-statistics-cohort-native.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createCohortFixture } from './world63-statistics-cohort-fixture.mjs';
import { readStatisticsCohort } from './world63-statistics-cohort.mjs';

import { copyFixture } from './world63-statistics-d1-fixture.mjs';

test('Workerd uses the compact D1 receipts and never returns the server join window', {timeout:180000}, async t=>{
  const {Miniflare,convertV4MiniflareOptions}=await import('miniflare'), {build}=await import('esbuild');
  const {sqlite,db:local}=createCohortFixture({partitions:1322,secondTick:true,reserved:[1],nonAdults:[2,512],historical:true});
  t.after(()=>sqlite.close());
  const {outputFiles}=await build({
    stdin:{contents:`import {readStatisticsCohort} from './world63-statistics-cohort.mjs';
      export default {async fetch(_,env) {const {summary}=await readStatisticsCohort(env.DB); return Response.json(summary)}}`,
      resolveDir:fileURLToPath(new URL('.',import.meta.url))},
    bundle:true,minify:true,write:false,platform:'browser',format:'esm'
  });
  const options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
    modules:true,script:outputFiles[0].text,d1Databases:{DB:'synthetic-cohort-statistics'},d1Persist:false};
  const mf=new Miniflare(convertV4MiniflareOptions?.(options) ?? options);
  t.after(()=>mf.dispose());
  const db=await mf.getD1Database('DB');
  await copyFixture(sqlite,db);
  const start=performance.now();
  const res=await mf.dispatchFetch('http://localhost/');
  const data=await res.json();
  t.diagnostic(JSON.stringify({runtimeBytes:outputFiles[0].contents.length,ms:performance.now()-start,status:data.status,issues:data.issues}));
  assert.equal(res.status,200);
  assert.equal(data.active,599999);
  assert.equal(data.initializationCovered,600000);
  assert.equal(data.initializedAdults,599997);
  assert.equal(data.activityCovered,599999);
  assert.equal(data.activityExcluded,0);
  assert.equal(data.activityPending,0);
  assert.deepEqual(data,(await readStatisticsCohort(local)).summary);
  await db.prepare("INSERT INTO world63_pop_activity_revocation_v1 VALUES('fixture-activity','synthetic-revocation',1)").run();
  const revoked=await (await mf.dispatchFetch('http://localhost/')).json();
  assert.ok(revoked.issues.includes('activity-revoked'));
  assert.equal(revoked.active,0);
  assert.equal(revoked.activityCovered,0);
  assert.equal(revoked.activityExcluded,0);
  assert.equal(revoked.activityPending,599999);
  assert.equal(revoked.admitted,600000);
});
