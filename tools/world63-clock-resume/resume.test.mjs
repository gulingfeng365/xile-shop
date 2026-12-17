import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {test} from 'node:test';

const schema=readFileSync(new URL('./fixture.sql',import.meta.url),'utf8');
const migration=readFileSync(new URL('./world-clock-resume-v1.sql',import.meta.url),'utf8');
const operation=readFileSync(new URL('./resume-operation.sql',import.meta.url),'utf8');
const key='981afa67-88f1-4481-991c-00ac433a49e2';
const second='981afa67-88f1-4481-991c-00ac433a49e3';
const realPause='rollback-hold-2';
const db=new DatabaseSync(':memory:');
db.exec(schema);
const row=sql=>db.prepare(sql).get();
const clock=()=>row('SELECT * FROM xile_world_now');
const paused=clock();
const args=()=>[paused.revision,paused.server_ms,paused.world_ms,row('SELECT request_key FROM xile_world_pause_v1 WHERE revision=1').request_key,'verified-operator-fixture',key];
const original=()=>db.prepare('SELECT * FROM xile_world_segments WHERE revision=1').get();
const before=original();
const noNewSegments=()=>assert.equal(row('SELECT COUNT(*) AS n FROM xile_world_segments').n,1);
const noNewResumes=()=>assert.equal(row('SELECT COUNT(*) AS n FROM xile_world_resume_v1').n,0);

test('clock schema migration, exact CAS transition, stale/repeat denial and monotonic append-only rollback',()=>{
 assert.equal(paused.paused,1);
 assert.equal(paused.world_ms,1802479753842);
 db.exec('BEGIN IMMEDIATE');
 db.exec(migration);
 db.exec('COMMIT');
 assert.deepEqual(clock(),paused);
 noNewSegments();noNewResumes();
 const expected=args();
 for(const [index,inaccurate] of [[0,2],[1,paused.server_ms+1],[2,paused.world_ms+1],[3,'wrong-pause-id']]){
  const wrong=[...expected];wrong[index]=inaccurate;
  assert.throws(()=>db.prepare(operation).run(...wrong),/Invalid or stale world resume/);
  noNewSegments();noNewResumes();
 }
 const newClock=db.prepare(operation).run(...expected);
 assert.equal(newClock.changes,1);
 const running=clock(),segment=row('SELECT * FROM xile_world_segments WHERE revision=2');
 assert.equal(running.revision,2);assert.equal(running.paused,0);assert.equal(running.rate,50);
 assert.equal(segment.anchor_world_ms,paused.world_ms);
 assert.ok(running.world_ms>=paused.world_ms);
 assert.ok(running.server_ms>=segment.anchor_server_ms);
 assert.equal(running.world_ms-segment.anchor_world_ms,(running.server_ms-segment.anchor_server_ms)*50);
 assert.equal(segment.request_id,key);assert.deepEqual(original(),before);
 assert.equal(row('SELECT COUNT(*) AS n FROM xile_world_pause_v1').n,1);
 assert.throws(()=>db.prepare(operation).run(...expected),/Invalid or stale world resume/);
 assert.equal(row('SELECT COUNT(*) AS n FROM xile_world_resume_v1').n,1);
 assert.equal(row('SELECT COUNT(*) AS n FROM xile_world_segments').n,2);
 // Existing verified pause append is the rollback; never revert to old
 // paused anchor, which may be behind game data already committed.
 db.prepare('INSERT INTO xile_world_pause_v1 SELECT revision,server_ms,world_ms,? FROM xile_world_now WHERE revision=2 AND paused=0').run(realPause);
 const stopped=clock();
 assert.equal(stopped.revision,2);assert.equal(stopped.paused,1);assert.ok(stopped.world_ms>=running.world_ms);
 assert.deepEqual(original(),before);
 assert.equal(row('SELECT COUNT(*) AS n FROM xile_world_pause_v1').n,2);
 assert.throws(()=>db.prepare(operation).run(...expected),/Invalid or stale world resume/);
 assert.equal(db.prepare(operation).run(2,stopped.server_ms,stopped.world_ms,realPause,'verified-operator-fixture',second).changes,1);
 assert.equal(clock().revision,3);assert.ok(clock().world_ms>=stopped.world_ms);
 assert.throws(()=>db.exec("UPDATE xile_world_resume_v1 SET actor_uid='other'"),/append-only/);
 assert.throws(()=>db.exec("UPDATE xile_world_segments SET rate=5"),/append-only/);
 assert.throws(()=>db.exec("DELETE FROM xile_world_pause_v1"),/append-only/);
 db.close()
});
