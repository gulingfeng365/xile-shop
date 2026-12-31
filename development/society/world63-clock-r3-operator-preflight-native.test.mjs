import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {r3TransitionSql,readR3TransitionPreflight,prepareR3TransitionParams,readR3TransitionConfirmation} from './world63-clock-r3-operator-preflight.mjs';
// Original deployed clock schema; no data or owner identity copied.
const schema=[
 "CREATE TABLE xile_world_pause_v1(\n revision INTEGER PRIMARY KEY REFERENCES xile_world_segments(revision),\n paused_server_ms INTEGER NOT NULL CHECK(paused_server_ms BETWEEN 0 AND 253402271999999),\n paused_world_ms INTEGER NOT NULL CHECK(paused_world_ms BETWEEN 0 AND 253402271999999),\n request_key TEXT NOT NULL UNIQUE\n) STRICT",
 "CREATE TABLE xile_world_segments (\n  revision INTEGER PRIMARY KEY CHECK (revision BETWEEN 1 AND 2147483647),\n  anchor_server_ms INTEGER NOT NULL CHECK (\n    typeof(anchor_server_ms)='integer' AND anchor_server_ms BETWEEN 0 AND 253402271999999),\n  anchor_world_ms INTEGER NOT NULL CHECK (\n    typeof(anchor_world_ms)='integer' AND anchor_world_ms BETWEEN 0 AND 253402271999999),\n  rate INTEGER NOT NULL CHECK (typeof(rate)='integer' AND rate BETWEEN 1 AND 1000),\n  actor_uid TEXT,\n  request_id TEXT NOT NULL UNIQUE,\n  CHECK ((revision=1 AND request_id='origin:50x' AND actor_uid IS NULL\n          AND anchor_world_ms=anchor_server_ms AND rate=50)\n      OR (revision>1 AND actor_uid IS NOT NULL AND length(actor_uid)>0 AND length(request_id)=36))\n)",
 "CREATE TABLE xile_world_floor (\n  singleton INTEGER PRIMARY KEY CHECK (singleton=1),\n  server_ms INTEGER NOT NULL CHECK (typeof(server_ms)='integer' AND server_ms BETWEEN 0 AND 253402271999999),\n  day_index INTEGER NOT NULL CHECK (typeof(day_index)='integer' AND day_index>=0)\n)",
 "CREATE TABLE xile_world_clock_r3_control (\n revision INTEGER PRIMARY KEY,\n actor_uid TEXT NOT NULL CHECK(length(actor_uid)>0),\n request_id TEXT NOT NULL UNIQUE CHECK(length(request_id)>0),\n op TEXT NOT NULL CHECK(op IN ('activate','pause','resume','restore-50','set-1.5')),\n anchor_server_ms INTEGER NOT NULL CHECK(anchor_server_ms>=0),\n anchor_world_twice INTEGER NOT NULL CHECK(anchor_world_twice BETWEEN 0 AND 506804543999998),\n anchor_motion_ms INTEGER NOT NULL CHECK(anchor_motion_ms>=0),\n run_num INTEGER NOT NULL CHECK(run_num IN(3,100)),\n paused INTEGER NOT NULL CHECK(paused IN (0,1)),\n CHECK((op='pause' AND paused=1) OR (op='resume' AND paused=0) OR op IN('activate','restore-50','set-1.5'))\n) STRICT",
 "CREATE TABLE xile_world_clock_r3_floor (\n singleton INTEGER PRIMARY KEY CHECK(singleton=1),\n server_ms INTEGER NOT NULL CHECK(server_ms>=0),\n day_index INTEGER NOT NULL CHECK(day_index>=0)\n) STRICT",
 "CREATE VIEW xile_real_instant AS\nSELECT CAST(strftime('%s','now') AS INTEGER)*1000\n        + CAST(substr(strftime('%f','now'),4,3) AS INTEGER) AS real_ms",
 "CREATE VIEW xile_world_now AS\nWITH head AS (\n  SELECT revision,anchor_server_ms,anchor_world_ms,rate\n  FROM xile_world_segments ORDER BY revision DESC LIMIT 1\n), instant AS (\n  SELECT h.*,COALESCE(p.paused_server_ms,MAX(h.anchor_server_ms,f.server_ms,r.real_ms)) AS server_ms,\n    CASE WHEN p.revision IS NULL THEN 0 ELSE 1 END AS paused,\n    f.day_index AS floor_day_index, f.server_ms AS floor_server_ms\n  FROM head h CROSS JOIN xile_world_floor f CROSS JOIN xile_real_instant r\n  LEFT JOIN xile_world_pause_v1 p ON p.revision=h.revision\n  WHERE f.singleton=1\n), clock AS (\n  SELECT *,anchor_world_ms+(server_ms-anchor_server_ms)*rate AS world_ms FROM instant\n), calendar AS (\n  SELECT *,(world_ms+28800000)/86400000 AS day_index FROM clock\n)\nSELECT *, (day_index+3)/7 AS week_index FROM calendar\nWHERE world_ms BETWEEN 0 AND 253402271999999",
 "CREATE VIEW xile_world_clock_r3_now AS\nWITH head AS (SELECT * FROM xile_world_clock_r3_control ORDER BY revision DESC LIMIT 1),\n sample AS (\n SELECT h.*,CASE h.paused WHEN 1 THEN h.anchor_server_ms ELSE MAX(h.anchor_server_ms,COALESCE(f.server_ms,0),r.real_ms) END AS server_ms,\n COALESCE(f.day_index,0) AS floor_day_index\n FROM head h CROSS JOIN xile_real_instant r LEFT JOIN xile_world_clock_r3_floor f ON f.singleton=1\n), rational AS (\n SELECT revision,paused,server_ms,anchor_server_ms,run_num,floor_day_index,\n  anchor_world_twice+(server_ms-anchor_server_ms)*run_num AS world_twice,\n  anchor_motion_ms+(server_ms-anchor_server_ms) AS motion_ms\n FROM sample\n)\nSELECT 1 AS rational,revision,paused,server_ms,world_twice,world_twice/2 AS world_ms,motion_ms,\n  CASE paused WHEN 1 THEN 0 ELSE run_num END AS rate_num,\n  2 AS rate_den,anchor_server_ms,run_num,\n (world_twice/2+28800000)/86400000 AS day_index,floor_day_index\nFROM rational WHERE world_twice BETWEEN 0 AND 506804543999998\nUNION ALL\nSELECT 0,revision,paused,server_ms,world_ms*2,world_ms,world_ms/50,\n CASE paused WHEN 1 THEN 0 ELSE rate END,1,anchor_server_ms,rate*2,day_index,floor_day_index\nFROM xile_world_now WHERE NOT EXISTS(SELECT 1 FROM head)",
 "CREATE TRIGGER xile_world_clock_r3_fence_legacy_pause BEFORE INSERT ON xile_world_pause_v1\nWHEN EXISTS(SELECT 1 FROM xile_world_clock_r3_control)\nBEGIN SELECT RAISE(ABORT,'Use the active world clock control'); END",
 "CREATE TRIGGER xile_world_clock_r3_fence_legacy_segment BEFORE INSERT ON xile_world_segments\nWHEN EXISTS(SELECT 1 FROM xile_world_clock_r3_control)\nBEGIN SELECT RAISE(ABORT,'Use the active world clock control'); END",
 "CREATE TRIGGER xile_world_clock_r3_guard BEFORE INSERT ON xile_world_clock_r3_control\nBEGIN\n SELECT CASE WHEN NOT EXISTS(\n  SELECT 1 FROM xile_world_clock_r3_now s CROSS JOIN xile_real_instant r\n  WHERE NEW.revision=s.revision+1 AND NEW.anchor_server_ms=MAX(s.server_ms,r.real_ms)\n   AND NEW.anchor_world_twice=s.world_twice AND NEW.anchor_motion_ms=s.motion_ms AND\n   (\n    (s.rational=0 AND NEW.op='activate' AND NEW.paused=s.paused AND NEW.run_num=3\n      AND (s.paused=1 OR (s.rate_num=50 AND s.rate_den=1))) OR\n    (s.rational=1 AND s.paused=0 AND NEW.op='pause' AND NEW.paused=1 AND NEW.run_num=s.run_num) OR\n    (s.rational=1 AND s.paused=1 AND NEW.op='resume' AND NEW.paused=0 AND NEW.run_num=s.run_num) OR\n    (s.rational=1 AND NEW.paused=s.paused AND s.run_num=3 AND NEW.op='restore-50' AND NEW.run_num=100) OR\n    (s.rational=1 AND NEW.paused=s.paused AND s.run_num=100 AND NEW.op='set-1.5' AND NEW.run_num=3)\n   )\n ) THEN RAISE(ABORT,'Stale or invalid clock transition') END;\nEND",
 "CREATE TRIGGER xile_world_clock_r3_guard_floor BEFORE UPDATE ON xile_world_clock_r3_floor\nWHEN NEW.server_ms<OLD.server_ms OR NEW.day_index<OLD.day_index OR\n NOT EXISTS(SELECT 1 FROM xile_world_clock_r3_control p\n  WHERE p.revision=(SELECT MAX(revision) FROM xile_world_clock_r3_control)\n  AND NEW.server_ms>=p.anchor_server_ms AND (p.paused=0 OR NEW.server_ms=p.anchor_server_ms)\n  AND NEW.day_index=((p.anchor_world_twice+(NEW.server_ms-p.anchor_server_ms)*p.run_num)/2+28800000)/86400000)\nBEGIN SELECT RAISE(ABORT,'Invalid world date'); END",
 "CREATE TRIGGER xile_world_clock_r3_keep_floor AFTER INSERT ON xile_world_clock_r3_control\nBEGIN\n INSERT INTO xile_world_clock_r3_floor VALUES(1,NEW.anchor_server_ms,(NEW.anchor_world_twice/2+28800000)/86400000)\n ON CONFLICT(singleton) DO UPDATE SET server_ms=excluded.server_ms,day_index=excluded.day_index;\nEND",
 "CREATE TRIGGER xile_world_clock_r3_no_delete BEFORE DELETE ON xile_world_clock_r3_control\nBEGIN SELECT RAISE(ABORT,'World clock transitions append only'); END",
 "CREATE TRIGGER xile_world_clock_r3_no_floor_delete BEFORE DELETE ON xile_world_clock_r3_floor\nBEGIN SELECT RAISE(ABORT,'World date must be retained'); END",
 "CREATE TRIGGER xile_world_clock_r3_no_update BEFORE UPDATE ON xile_world_clock_r3_control\nBEGIN SELECT RAISE(ABORT,'World clock transitions append only'); END"
];
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
test('exact R3 deployed schema, Workerd D1 pause and resume keep both cumulative phases and append-only history',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:'export default {fetch(){return new Response("fixture")}}',d1Databases:{DB:'fixture'}});
 try{
 const db=await mf.getD1Database('DB'),P=(s,...a)=>db.prepare(s).bind(...a),run=(s,...a)=>P(s,...a).run(),get=(s,...a)=>P(s,...a).first(),head=()=>get('SELECT * FROM xile_world_clock_r3_now'),count=()=>get('SELECT COUNT(*) n FROM xile_world_clock_r3_control');
 await db.batch(schema.map(s=>P(s)));
 const seed=await get('SELECT real_ms-1000 AS origin FROM xile_real_instant');
 await run("INSERT INTO xile_world_segments VALUES(1,?,?,50,NULL,'origin:50x')",seed.origin,seed.origin);
 await run('INSERT INTO xile_world_floor VALUES(1,?,?)',seed.origin,Math.floor((seed.origin+28800000)/86400000));
 await run(`INSERT INTO xile_world_clock_r3_control SELECT s.revision+1,'fixture-owner',?1,'activate',MAX(s.server_ms,r.real_ms),s.world_twice,s.motion_ms,3,s.paused FROM xile_world_clock_r3_now s CROSS JOIN xile_real_instant r`,id(0));
 const base=await head();assert.equal(base.rational,1);assert.equal(base.paused,0);assert.equal(base.run_num,3);assert.equal((await count()).n,1);
 const args={action:'pause',expectedRevision:base.revision,expectedRunNum:3,actorUid:'fixture-owner',requestId:id(1)};
 const pre=await readR3TransitionPreflight(db,args);assert.equal(pre.ok,true);assert.equal(pre.confirmationRequired,true);assert.equal(pre.writes,0);assert.equal((await count()).n,1);
 assert.throws(()=>prepareR3TransitionParams({...args,expectedRunNum:1}),/invalid/);
 assert.equal((await readR3TransitionPreflight(db,{...args,expectedRevision:999})).code,'stale-expectation');
 // Wrong direct anchor must be rejected by the original guard.
 await assert.rejects(run(`INSERT INTO xile_world_clock_r3_control SELECT revision+1,'fixture-owner',?1,'pause',server_ms,world_twice+2,motion_ms,run_num,1 FROM xile_world_clock_r3_now`,id(91)));
 assert.equal((await count()).n,1);
 for(const bad of [{actorUid:' '},{actorUid:undefined},{requestId:'bad'},{expectedRevision:0},{expectedRevision:Number.MAX_SAFE_INTEGER}]){
  assert.throws(()=>prepareR3TransitionParams({...args,...bad}));
  assert.equal((await readR3TransitionConfirmation(db,{...args,...bad})).code,'invalid-expectation');
 }
 const prepared=prepareR3TransitionParams(args);
 await run(r3TransitionSql,...prepared);
 const paused=await readR3TransitionConfirmation(db,args);assert.equal(paused.ok,true);assert.equal(paused.current,true);assert.equal(paused.paused,1);assert.equal((await count()).n,2);
 assert.ok(paused.receipt.anchor_world_twice>=pre.sample.world_twice);assert.ok(paused.receipt.anchor_motion_ms>=pre.sample.motion_ms);
 await wait(70);const frozen=await head();assert.equal(frozen.world_twice,paused.sample.world_twice);assert.equal(frozen.motion_ms,paused.sample.motion_ms);assert.equal(frozen.server_ms,paused.sample.server_ms);
 assert.equal((await readR3TransitionPreflight(db,args)).code,'stale-expectation');await run(r3TransitionSql,...prepared);assert.equal((await count()).n,2);
 // Original old clock write path is now fenced, and R3 receipt is append-only.
 await assert.rejects(run("INSERT INTO xile_world_pause_v1 VALUES(1,0,0,'legacy-forbidden')"));
 await assert.rejects(run("UPDATE xile_world_clock_r3_control SET run_num=100 WHERE revision=?",base.revision+1));
 await assert.rejects(run('DELETE FROM xile_world_clock_r3_control WHERE revision=?',base.revision+1));
 const resumeArgs={...args,action:'resume',expectedRevision:paused.revision,requestId:id(2)};
 assert.equal((await readR3TransitionPreflight(db,resumeArgs)).ok,true);
 await run(r3TransitionSql,...prepareR3TransitionParams(resumeArgs));
 const resumed=await readR3TransitionConfirmation(db,resumeArgs);assert.equal(resumed.ok,true);assert.equal(resumed.current,true);assert.equal(resumed.paused,0);
 assert.equal(resumed.receipt.anchor_world_twice,paused.receipt.anchor_world_twice);
 assert.equal(resumed.receipt.anchor_motion_ms,paused.receipt.anchor_motion_ms);
 assert.ok(resumed.receipt.anchor_server_ms>paused.receipt.anchor_server_ms);
 await wait(70);const progressing=await head();assert.ok(progressing.motion_ms>resumed.receipt.anchor_motion_ms);assert.equal(progressing.world_twice-resumed.receipt.anchor_world_twice,(progressing.motion_ms-resumed.receipt.anchor_motion_ms)*3);
 for(const original of [args,resumeArgs]){
  const wrong=await readR3TransitionConfirmation(db,{...original,actorUid:'other-fixture-owner'});
  assert.equal(wrong.ok,false);assert.equal(wrong.code,'transition-not-confirmed');
 }
 const mismatch={prepare:sql=>sql.includes('WHERE request_id')?db.prepare(sql):{
  first:async()=>({...resumed.sample,anchor_server_ms:resumed.sample.anchor_server_ms-1})
 }};
 assert.equal((await readR3TransitionConfirmation(mismatch,resumeArgs)).code,'clock-continuity-unconfirmed');
 const old=await readR3TransitionConfirmation(db,args);assert.equal(old.ok,true);assert.equal(old.current,false);assert.equal(old.paused,0);assert.equal((await count()).n,3);
 // Unknown verification or wrong request never authorizes replay.
 assert.equal((await readR3TransitionConfirmation(db,{...resumeArgs,requestId:id(99)})).ok,false);
 t.diagnostic(JSON.stringify({workerdD1:true,exactOriginalR3Schema:true,staleNoWrite:true,wrongAnchorRejected:true,legacyFence:true,frozenBothPhases:true,resumedWithoutGap:true,appendOnly:true,rateUnchanged:1.5,productionWrites:0}));
 }finally{await mf.dispose()}
});
