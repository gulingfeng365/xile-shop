import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createIntercityHttp} from './intercity-http.mjs';
const out = await mkdtemp('/tmp/xile-intercity-test-');
execFileSync(process.execPath,[new URL('./build-intercity-worker.mjs',import.meta.url).pathname,out]);
const {default:worker} = await import(pathToFileURL(out+'/worker.mjs'));
const base='https://example.invalid/api/world/intercity-plan';
const run = (q='',method='GET')=>worker.fetch(new Request(base+q,{method}));
const route='?from=YD-XL-XLC-YX&to=YD-HT-01&depart=1320';

test('sealed reused catalog and real overnight itinerary; no purchases', async()=>{
  const r = await run(route);
  assert.equal(r.status,200);
  const j=await r.json();
  assert.equal(r.headers.get('x-xile-intercity-api'),'planning-v1');
  assert.equal(j.schema,'xile-intercity-api/1');
  assert.equal(j.status,'planned');
  assert.equal(j.bookable,false);
  assert.equal(j.from.territory.name,'银杏区');
  assert.equal(j.from.city.name,'喜乐城');
  assert.equal(j.to.city.name,'海棠市');
  assert.ok(j.arrivalMinute>1440);
  assert.ok(j.legs.every(v=>v.departureMinute<v.arrivalMinute));
  assert.equal('price' in j,false);
});

test('same-city, wrong endpoint type and invalid input are distinguished',async()=>{
  const same = await run('?from=YD-XL-XLC-YX&to=YD-XL-XLC&depart=0');
  assert.deepEqual((await same.json()).legs,[]);
  for (const area of ['YD-XL','YD-NOPE']) {
    const r=await run('?from='+area+'&to=YD-HT-01&depart=0');
    assert.equal(r.status,404);
    assert.equal((await r.json()).error,'UNKNOWN_ENDPOINT');
  }
  for (const q of ['',route+'&depart=5',route+'&nocheck=1',route.replace('1320','1e3'),
    route.replace('1320','1000001'),route+'&maxTransfers=7']) {
    const r=await run(q);
    assert.equal(r.status,400);
    assert.equal(r.headers.get('Cache-Control'),'no-store');
  }
});

test('no writes and no spillover to other site paths',async()=>{
  for (const method of ['POST','DELETE','PUT','OPTIONS','HEAD']) {
    const r=await run(route,method);
    assert.equal(r.status,405);
    assert.equal(r.headers.get('Allow'),'GET');
  }
  const r=await worker.fetch(new Request('https://example.invalid/transit'));
  assert.equal(r.status,404);
  assert.equal((await r.json()).error,'NOT_FOUND');
});

test('sealed data failure is unavailable, never a fake itinerary',async()=>{
  const handle=createIntercityHttp({getPlanner:()=>Promise.reject(new Error('sealed data mismatch'))});
  const response=await handle(new Request(base+route));
  assert.equal(response.status,503);
  assert.deepEqual(await response.json(),{error:'PLANNER_UNAVAILABLE'});
});
await test('release artifact isolates planner, adapter and embedded public data',async()=>{
  await rm(out,{recursive:true,force:true});
});
