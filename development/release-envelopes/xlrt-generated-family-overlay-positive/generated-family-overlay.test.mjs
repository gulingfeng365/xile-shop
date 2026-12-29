import test from 'node:test';
import assert from 'node:assert/strict';
import {npcRoadFixture} from './world63-family-mobility-npc-road-fixture.mjs';
import {verifiedFamilyCabin} from './world63-family-mobility-driving.mjs';
import {familyNpcRoadSchema} from './world63-family-mobility-npc-road-schema.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {createGeneratedFamilyOverlay,generatedFamilyOverlayAuthority as authority} from './generated-family-overlay.mjs';
async function run(t,s){
 const {db}=s;
 const originalOwnerPins=familyNpcRoadSchema.map(v=>[v.match(/^CREATE (?:TABLE|INDEX|TRIGGER) (\w+)/)?.[1],v.trim()]);
 let calls=0;
 const verifyOriginalInstallation=async db=>{const x=(await db.prepare("SELECT name,sql FROM sqlite_schema WHERE name IN ("+originalOwnerPins.map(()=>'?').join(',')+")").bind(...originalOwnerPins.map(x=>x[0])).all()).results;return x.length===originalOwnerPins.length&&originalOwnerPins.every(([k,v])=>x.some(r=>r.name===k&&r.sql.trim()===v))};
 const getScope=async()=>{const p=await s.pin();return {epochId:p.epochId,epochAt:p.epochAt,worldVersion:p.worldVersion,worldMs:p.worldMs,topologyHash:p.topologyHash}};
 const env={...s.env,WORLD63_REALTIME_GENERATED_FAMILY_OVERLAY:'owner-reviewed-generated-family-overlay-v1'};
 const make=(extra={})=>createGeneratedFamilyOverlay({
  readOriginalContext:async(e,q)=>{const p=await s.pin(),v=await readFormalSceneTopology(e,p,formalMotionContextAuthority);return {...p,...v,verified:true,db,fence:{sql:'1',bind:[]}}},
  verifyOriginalInstallation,
  verifyOriginalBody:async(ctx,{row,car,detail})=>{calls++;return !!verifiedFamilyCabin(ctx,{...car,familyTrip:detail.trip},{cid:row.cid,generation:row.generation},detail.trip.motion,row.liveSeq)},
  ...extra});
 const subjects=async()=>{const x=await db.prepare("SELECT p.ordinal,p.cid,p.generation,h.last_request receiptId,h.seq FROM society_npc_economic_principals p JOIN world63_formal_motion_heads h ON h.cid=p.cid AND h.generation=p.generation").first();return [x]};
 const req=async()=>({scope:await getScope(),subjects:await subjects()});
 const read=make(); const before=await read(env,await req(),authority);assert.equal(before.verified,true,JSON.stringify(before));assert.equal(before.rows.length,0);assert.equal(before.unknownCount,1);
 const plan=await s.plan();await s.approve(plan); const planned=await read(env,await req(),authority);assert.equal(planned.rows.length,0);
 const start=await s.go(-1);assert.equal(start.seq,0);
 const q=await req(), v=await read(env,q,authority);assert.equal(v.verified,true,JSON.stringify(v));assert.equal(v.rows.length,1,JSON.stringify(v));assert.equal(v.rows[0].state,'carrier-owned');assert.equal(v.complete,false);assert.equal(v.displayAuthority,false);assert.equal(v.authorizesMovement,false);assert.equal(v.unknownCount,0);assert.equal(calls,1);
 assert.equal((await read(env,{...q,subjects:q.subjects.map(x=>({...x,cid:'wrong-role'}))},authority)).rows.length,0);
 assert.equal((await read(env,{...q,subjects:q.subjects.map(x=>({...x,generation:x.generation+1}))},authority)).rows.length,0);
 assert.equal((await read(env,{...q,subjects:q.subjects.map(x=>({...x,receiptId:'wrong'}))},authority)).rows.length,0);
 assert.equal((await read(env,{...q,scope:{...q.scope,topologyHash:'a'.repeat(64)}},authority)).verified,false);
 assert.equal((await read({...env,WORLD63_REALTIME_GENERATED_FAMILY_OVERLAY:''},q,authority)).verified,false);
 assert.equal((await read(env,q,Symbol())).verified,false);
 await new Promise(r=>setTimeout(r,150));assert.equal((await s.go(0)).seq,1);
 const v2=await read(env,await req(),authority);assert.equal(v2.rows.length,1,JSON.stringify(v2));assert.notEqual(v2.rows[0].sourceReceipt,v.rows[0].sourceReceipt);
 const stale=await make({wall:()=>Date.now()+2100})(env,await req(),authority);assert.equal(stale.rows.length,0);assert.equal(stale.unknownCount,1);
 assert.equal((await make({verifyOriginalInstallation:async()=>false})(env,await req(),authority)).verified,false);
 assert.equal((await make({verifyOriginalBody:async()=>false})(env,await req(),authority)).rows.length,0);
 await new Promise(r=>setTimeout(r,150));
 const raced=await make({verifyOriginalBody:async()=>{assert.equal((await s.go(1)).seq,2);return true}})(env,await req(),authority);assert.equal(raced.verified,false);assert.equal(raced.reason,'changed-or-expired');
 t.diagnostic(JSON.stringify({positiveOriginalDeparture:1,positiveOriginalAdvance:1,plannedUnknown:true,scopeAndFenceNegatives:9,display:false,writes:0}));
}
test('original generated road owner positive exclusion, never creates absence or pedestrian authority',async t=>run(t,await npcRoadFixture(t)));
if(process.env.MINIFLARE_MODULE)test('actual Workerd D1 original generated road owner positive exclusion',async t=>{
 const {Miniflare}=await import(process.env.MINIFLARE_MODULE);
 const {npcFixture}=await import('./world63-family-mobility-npc-fixture.mjs');
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',d1Persist:false,d1Databases:{DB:'road-overlay'}});t.after(()=>mf.dispose());
 const f=await npcFixture(t,{install:false}),db=await mf.getD1Database('DB');await initializeFamilyD1(db,f.e);await f.migrate(db);await run(t,await npcRoadFixture(t,f,db));
});
