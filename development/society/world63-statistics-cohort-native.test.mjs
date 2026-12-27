// Optional, isolated Workerd + D1 check. Install esbuild and miniflare, then
// node --test development/society/world63-statistics-cohort-native.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createCohortFixture } from './world63-statistics-cohort-fixture.mjs';
import { readStatisticsCohort } from './world63-statistics-cohort.mjs';

// Mirror only the in-memory synthetic fixture. SQLite built each row through
// the original guards. Copy it in dependency order, then restore its guards.
async function copyFixture(from, db) {
  const objects=from.prepare('SELECT type,name,sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY rowid').all();
  const tables=objects.filter(x=>x.type==='table');
  const send=async list=>{
    for (let i=0;i<list.length;i+=32) await db.batch(list.slice(i,i+32));
  };
  await send(tables.map(t=>db.prepare(t.sql)));
  for (const {name} of tables) {
    const rows=from.prepare('SELECT * FROM '+name).all().map(r=>Object.values(r));
    if (!rows.length) continue;
    const width=rows[0].length, step=Math.floor(96/width), statements=[];
    for (let i=0;i<rows.length;i+=step) {
      const chunk=rows.slice(i,i+step);
      const values=chunk.map(()=> '(' + Array(width).fill('?').join(',') + ')');
      statements.push(db.prepare('INSERT INTO '+name+' VALUES '+values.join(',')).bind(...chunk.flat()));
    }
    await send(statements);
  }
  await send(objects.filter(x=>x.type!=='table').map(t=>db.prepare(t.sql)));
}

test('Workerd uses the compact D1 receipts and never returns the server join window', {timeout:180000}, async t=>{
  const {Miniflare,convertV4MiniflareOptions}=await import('miniflare'), {build}=await import('esbuild');
  const {sqlite,db:local}=createCohortFixture({partitions:1322,secondTick:true,reserved:[1],historical:true});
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
  assert.deepEqual(data,(await readStatisticsCohort(local)).summary);
  await db.prepare("INSERT INTO world63_pop_activity_revocation_v1 VALUES('fixture-activity','synthetic-revocation',1)").run();
  const revoked=await (await mf.dispatchFetch('http://localhost/')).json();
  assert.ok(revoked.issues.includes('activity-revoked'));
  assert.equal(revoked.active,0);
  assert.equal(revoked.admitted,600000);
});
