
import assert from 'node:assert/strict';import test from 'node:test';
import {readFileSync} from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import {stationIdsV3} from './official-national-station-v3.mjs';import {createV3ForecastWarehouse} from './c38-v3-forecast-warehouse.mjs';
test('D1-shaped write receipts enforce wall-clock phase and no result rewrites',async()=>{
 const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./c38-v3-forecast-warehouse.sql',import.meta.url),'utf8'));
 const tool={prepare(sql){
  const st=db.prepare(sql);
  return {bind:(...a)=>({
   first:async()=>st.get(...a),
   all:async()=>({success:true,results:st.all(...a)}),
   run:async()=>{st.run(...a);return {success:true};}
  })};
 }};
 const store=createV3ForecastWarehouse(tool),station=stationIdsV3()[0],at=Date.now(),H='a'.repeat(64);
 const future={id:'ref-00000000-0000-0000-0000-000000000001',planDigest:H,npcManifest:H,closureRoot:H,closesAt:at+50000};
 const r={...future,station,registered:2,completed:1,choices:{yes:1,no:0}};
 await store.putForecast(r);
 assert.equal((await store.readForecast(future,station)).completed,1);
 await store.putForecast(r);
 await assert.rejects(store.putForecast({...r,completed:0}),/conflicting/);
 await assert.rejects(store.putCutoff(future,{cast:1,closureRoot:H}),/phase/);
 const closed={...future,id:'ref-00000000-0000-0000-0000-000000000002',closesAt:at-5};
 await assert.rejects(store.putForecast({...r,...closed}),/phase/);
 await store.putCutoff(closed,{cast:1,closureRoot:H});
 const proof={station,verified:true,planDigest:H,closureRoot:H,at,choices:{yes:1,no:0}};
 await store.publishStation(closed,proof);await store.publishStation(closed,{...proof,at:at+10});
 assert.equal((await store.publishedStations(closed)).length,1);
 await assert.rejects(store.publishStation(closed,{...proof,choices:{yes:0,no:1}}),/changed/);
 assert.throws(()=>db.exec("DELETE FROM xile_c38_v3_cutoff"),/immutable/);
});
