import assert from 'node:assert/strict';
import test from 'node:test';
import {connections} from '../site/city2d-hubs.js';
import {createIsolatedG102StationRead} from '../development/society/rail-supply-station-isolated.mjs';

// No fixture contains stock, prices, customers, seats, or transactions.
const tag='isolated-g102-quote-only';
const registered=connections.find(line=>line.mode==='高铁'&&line.name==='G102');
assert.deepEqual(registered?.path,['喜乐西站','松泽湖站']);
for(const from of registered.path)for(const source of ['null','unavailable']) {
 test(`GET for ${from}: ${source} full snapshot never advertises seats or a quote`,async()=>{
  let queried=0,quoted=0;
  const adapter=createIsolatedG102StationRead({testScope:tag,
   async readSupply(station){queried++;assert.equal(station,from);if(source==='unavailable')throw Error('authority unavailable');return null},
   async checkout(){quoted++;throw Error('read only')}});
  const r=await adapter(new Request('http://127.0.0.1/__rail_qa/g102-supply?'+new URLSearchParams({from})));
  assert.equal(r.status,200);
  assert.equal(r.headers.get('Cache-Control'),'private, no-store');
  assert.deepEqual(await r.json(),{kind:tag,state:'not-on-sale',reason:'schedule-unverified'});
  assert.equal(queried,1);assert.equal(quoted,0);
 });
}
