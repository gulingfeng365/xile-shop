import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createCareerPresenceEvidence,originalPulse,composeCareerPulse} from './compose-world63-g10-formal-career-pulse-evidence.mjs';
const digest=async s=>createHash('sha256').update(s).digest('hex');
const owner='isolated-worker',person={cid:'isolated-cid',generation:3},clockEpoch={id:'national-initial-world.formal.v2',worldMs:1};
const clock=(worldMs,rate=1.5,revision=1)=>({worldMs,paused:false,rate,revision,motionMs:Math.round(worldMs/rate),protocol:'world63-dual-phase-v1'});
const currentPulse=originalPulse.replace('Y(y);let x=','Y(y);if(l&&m){_xlCareerPresenceV1.accumulate(y,o?._careerEvidence,e.now,F);return 0}let x=');
const fire=new Function('l','m','c','o','e','F','Y','_xlCareerPresenceV1','switch("pulse"){'+currentPulse+'}');
const makeDb=()=>{
 const db=new DatabaseSync(':memory:');
 db.exec("CREATE TABLE society_presence(actor TEXT PRIMARY KEY,room TEXT,x INTEGER,y INTEGER,vehicle INTEGER,seen INTEGER);CREATE TABLE society_outfits(actor TEXT PRIMARY KEY,detail TEXT);CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT);");
 db.prepare("INSERT INTO society_entities VALUES('people',?,?)").run(owner,JSON.stringify({work:{}}));
 const row=(seen,x=420)=>({seen,room:'road-fixture:1',x,y:250,vehicle:0});
 const putRow=r=>db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?)').run(owner,r.room,r.x,r.y,r.vehicle,r.seen);
 const putMark=mark=>db.prepare('INSERT OR REPLACE INTO society_outfits VALUES(?,?)').run(owner,JSON.stringify({_careerPresence:mark}));
 const q=(sql,...args)=>({first:async()=>db.prepare(sql).get(...args)??null});
 return {db,row,putRow,putMark,q};
};
test('R849 actual patched pulse branch honors paired SQL observation; repeat and partially written rows do not accrue twice',async()=>{
 const api=createCareerPresenceEvidence(digest),{db,row,putRow,putMark,q}=makeDb();
 try {
  let prev=row(10000),mark=await api.next(owner,person,clockEpoch,null,null,prev,clock(1000000));putRow(prev);putMark(mark);
  const r=row(13000);const next=await api.next(owner,person,clockEpoch,prev,mark,r,clock(1004500));putRow(r);putMark(next);
  const entry=await api.capture(q,owner,()=>13001);
  assert.ok(entry);
  const proof=await api.validateAtPulse(owner,person,clockEpoch,r,next,13002,clock(1004503),entry);
  assert.ok(proof);
  const work={elapsed:2000,last:1000000},calls=[];
  fire(true,work,{}, {_careerEvidence:proof},{now:1004503},100000,()=>calls.push('existing-validation'),api);
  assert.deepEqual(work,{elapsed:6500,last:1004500});assert.equal(calls.length,1);
  fire(true,work,{}, {_careerEvidence:proof},{now:1004503},100000,()=>{},api);
  assert.equal(work.elapsed,6500);
  const partial=row(16000,421);putRow(partial);
  const bad=await api.validateAtPulse(owner,person,clockEpoch,partial,next,16001,clock(1009000),entry);
  assert.equal(bad,null);
  fire(true,work,{}, {_careerEvidence:bad,onlineSince:1000000},{now:1009000},100000,()=>{},api);
  assert.deepEqual(work,{elapsed:6500,last:1004500});
  const fresh=await api.next(owner,person,clockEpoch,partial,next,row(19000,421),clock(1013500));
  assert.equal(fresh.startWorld,1013500);
  assert.equal(await api.validate(owner,{...person,generation:4},clockEpoch,r,next,13002,clock(1004503)),null);
 } finally {db.close()}
});
test('existing nonformal and tram/assignment branches continue unchanged, formal missing evidence never credits',()=>{
 const api=createCareerPresenceEvidence(digest);
 const w={elapsed:2000,last:1000000};
 fire(true,w,{}, {onlineSince:1000000},{now:1004000},100000,()=>{},api);
 assert.deepEqual(w,{elapsed:2000,last:1000000});
 const ns={elapsed:2000,last:1000000};
 fire(false,ns,{}, {onlineSince:1000000},{now:1004000},100000,()=>{},api);
 assert.deepEqual(ns,{elapsed:6000,last:1004000});
 const tr={elapsed:2000,last:1000000};
 fire(true,null,{tram:tr},null,{now:1004000},100000,()=>{},api);
 assert.deepEqual(tr,{elapsed:6000,last:1004000});
});
test('current source boundary: formal proof cannot be synthesized by copied object or future timing',async()=>{
 const api=createCareerPresenceEvidence(digest);const r={room:'road-fixture:1',x:1,y:1,vehicle:0,seen:10000};
 const raw=await api.next(owner,person,clockEpoch,null,null,r,clock(1000000));
 const proof=await api.validate(owner,person,clockEpoch,r,raw,10001,clock(1000001));
 assert.ok(proof);
 const w={elapsed:2000,last:999000};
 fire(true,w,{}, {_careerEvidence:{...proof}},{now:1000001},100000,()=>{},api);
 assert.deepEqual(w,{elapsed:2000,last:999000});
 assert.equal(await api.validate(owner,person,clockEpoch,r,raw,9999,clock(1000001)),null);
 assert.equal(await api.validate(owner,person,clockEpoch,r,raw,10001,clock(999999)),null);
});

// R849 read-only actual packed source recertification, 2026-12-29 UTC+08.
// Active Worker version 5161de9f-60cb-450c-877a-824e7574474f, 100%.
// Current integration 0abfc853401852de72573c7d3e76a9830b92e421.
// Cloudflare GET content/v2: 43 modules, exact main SHA below. Applied existing
// replaceCareerPulseAnchors unchanged; all 267 compressed public assets byte
// equal; owner-control original SHA 326a50b37df5eb2a5bf64999a736ef9082a934cabb60e19477a50d97b292265e.
// No production write, no deployment. Synthetic SQLite below uses actual SQL
// pairing and inserted pulse branch, not the complete formal Worker HTTP owner
// lifecycle, formal payroll/attendance validation or official-browser evidence.
export const r849CareerPin=Object.freeze({
 before:'cb5f0e05b3c118ff7eaba2ad2575c23f12d4b9d448a08f70b1728a38e6e19518',
 after:'7cd927352393474b6f4de5e4f6a6835c2405ade29e053e6c37bf28b3f22f5429',
});
test('optional exact packed R849 composition (provide independently authorized local source)',{skip:!process.env.XILE_R849_CAREER_WORKER},()=>{
 const host=readFileSync(process.env.XILE_R849_CAREER_WORKER,'utf8');
 const candidate=composeCareerPulse(host,r849CareerPin.before);
 assert.equal(candidate.after,r849CareerPin.after);
});
