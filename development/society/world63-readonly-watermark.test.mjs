// CITY_NATIONAL=1 node --test development/society/world63-readonly-watermark.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {world63AuthEntry} from './world63-auth-entry.mjs';

const route='/api/world/world63/society',hr=3600000;
test('authorized processed watermark is separate from the running clock and never advances on GET',async()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox(),actor=await guest(env.db);
 const settledAt=20*hr;
 const seeded=create(settledAt);
 act(seeded,actor.id,{type:'stride',run:false});
 env.db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(seeded));
 let elapsed=4*hr,calls=0;
 env.SOCIETY='enabled';env.WORLD63_DUAL_PHASE='cutover-v1';
 env.WORLD_CLOCK.fetch=()=>{calls++;return Response.json({
  protocol:'world63-dual-phase-v1',worldMs:settledAt+elapsed,
  motionMs:1+Math.max(0,Math.floor(elapsed*2/3)),revision:3,rate:1.5,paused:false
 })};
 const app=world63AuthEntry({},{api:route,ownerCommunications:true,ownerVisualReturn:true});
 const get=withSession=>app.fetch(new Request('https://isolated-readonly.invalid'+route,{
  headers:{'X-Xile-Map-Mode':'national-63',...(withSession?{cookie:'__Host-xile_session='+actor.token}:{})}
 }),env);
 const watermark=()=>{
  const row=env.db.prepare("SELECT version,json_extract(body,'$.now') AS processed FROM society_world WHERE singleton=1").get();
  const count=env.db.prepare('SELECT count(*) AS n FROM society_receipts').get().n;
  return {version:row.version,processed:row.processed,receipts:count};
 };
 try{
  const before=watermark();
  const anonymous=await get(false);
  assert.equal(anonymous.status,401);
  assert.deepEqual(Object.keys(await anonymous.json()),['error']);
  assert.equal(calls,0);
  for(const elapsedMs of [4*hr,7*hr]){
   elapsed=elapsedMs;
   const r=await get(true);assert.equal(r.status,200);
   const {now,worldVersion,trafficClock,readOnly}=await r.json();
   assert.equal(readOnly,true);
   assert.deepEqual([now,worldVersion,trafficClock.worldMs,trafficClock.rate,trafficClock.revision],
    [settledAt,7,settledAt+elapsedMs,1.5,3]);
   assert.deepEqual(watermark(),before);
  }
  elapsed=-1;
  const behind=await get(true);assert.equal(behind.status,503);
  const error=await behind.json();
  assert.deepEqual(Object.keys(error).sort(),['code','error']);
  assert.equal(error.code,'clock-behind-state');
  assert.deepEqual(watermark(),before);
 }finally{env.db.close()}
});
