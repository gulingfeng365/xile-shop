import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sandbox} from '../society/preview.mjs';
import {readSharedClock} from '../society/authority-read.mjs';

if (!process.argv[2]) throw new Error('Pass the isolated GEO checkout path');
const {getDistrictBoundary} = await import(pathToFileURL(resolve(process.argv[2], 'development/world/space.mjs')).href);
const env=sandbox();
try {
  const sample={worldMs:123,paused:true,rate:50,revision:9};
  env.WORLD_CLOCK.fetch=()=>Response.json(sample);
  assert.throws(()=>getDistrictBoundary('YD-QL-04-D01',{eventId:'r2-raw',clock:sample}),/valid caller/);
  const result=await readSharedClock(env);
  assert.deepEqual(result,{ok:true,clock:{...sample,rate:0}});
  const row=getDistrictBoundary('YD-QL-04-D01',{eventId:'r2-adapted',clock:result.clock});
  assert.equal(row.districtId,'YD-QL-04-D01');
  assert.equal(row.cityId,'YD-QL-04');
  assert.equal(row.worldMs,123);
  env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:123,rate:50});
  assert.equal((await readSharedClock(env)).code,'clock-revision-unavailable');
  console.log('SHARK → GEO Space clock contract passed');
} finally { env.db.close(); }
