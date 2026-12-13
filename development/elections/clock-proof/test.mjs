// Local test, no network or production data. Node 24, built-in SQLite.
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {electionClock,installShadow,stages} from './bridge.mjs';

const here=dirname(fileURLToPath(import.meta.url));
const dir=mkdtempSync(resolve(here,'.transient-clock-'));
const file=resolve(dir,'fixture.sqlite');
const evidence={scope:'offline single-store SQLite proof; M40 pilot is server-utc and unchanged',
  node:process.version,tests:[],samples:[],phases:[]};
const pass=name=>{evidence.tests.push(name);console.log('PASS '+name);};
const begin=performance.now();
let db,clock;
const id='clock-proof-only';
const voters=['synthetic-alpha','synthetic-beta','synthetic-gamma'];
const seed=Date.parse('2032-02-29T15:58:00.000Z');
const slots=zero=>stages.slice(1).map((_,i)=>zero+50000*(i+1));
const deadlines=slots(seed);

const session={user:{id:'fixture-owner'},tokenHash:'clock-test-token'};
const owner=session.user.id;
const revision=(expectedRevision,rate)=>({expectedRevision,rate,requestId:randomUUID()});
const table=()=>db.prepare('SELECT ordinal,stage,due_ms FROM proof_deadline WHERE election_id=? ORDER BY ordinal').all(id);
const fingerprint=()=>JSON.stringify(table());
const at=async (serverOffset,worldOffset,stage,added)=>{
  db.prepare('UPDATE test_input SET real_ms=?').run(seed+serverOffset);
  const snap=await clock.snapshot();
  assert.equal(snap.worldMs,seed+worldOffset);
  const seen=clock.collect(id);
  assert.equal(seen.stage,stage);
  if(added!==undefined)assert.equal(seen.added,added);
  assert.equal(clock.collect(id).added,0);
  evidence.samples.push({inputServerOffsetMs:serverOffset,observedServerOffsetMs:snap.serverMs-seed,
    observedWorldOffsetMs:snap.worldMs-seed,rate:snap.rate,revision:snap.revision,
    phase:seen.stage,newReceipts:seen.added});
  return snap;
};
const adjust=async(command)=>{
  const prior=await clock.snapshot(),before=fingerprint();
  const applied=await clock.change(session,owner,command);
  assert.equal(applied.rate,command.rate);
  assert.equal(applied.replayed,false);assert.equal(applied.revision,prior.revision+1);
  assert.equal(applied.worldMs,prior.worldMs);assert.equal(applied.serverMs,prior.serverMs);
  assert.equal(fingerprint(),before);
  const again=await clock.change(session,owner,command);
  assert.equal(again.replayed,true);assert.equal(again.worldMs,applied.worldMs);
  assert.equal(again.revision,applied.revision);
  evidence.samples.push({inputServerOffsetMs:prior.serverMs-seed,observedServerOffsetMs:applied.serverMs-seed,
    observedWorldOffsetMs:applied.worldMs-seed,rate:applied.rate,revision:applied.revision,
    phase:clock.collect(id).stage,newReceipts:0,changeFrom:prior.rate});
};

try{
  db=new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON');
  installShadow(db);
  evidence.sqlite=db.prepare('SELECT sqlite_version() AS v').get().v;
  clock=electionClock(db);
  const live=await clock.snapshot();
  assert.equal(live.rate,50);assert.equal(live.offsetMinutes,480);
  const announced=clock.publish({id,voters,deadlines:slots(live.worldMs)});
  assert.ok(announced>=live.worldMs);assert.equal(clock.collect(id).stage,'notice');
  await new Promise(r=>setTimeout(r,25));
  const later=await clock.snapshot();
  const dr=later.serverMs-live.serverMs,dw=later.worldMs-live.worldMs;
  assert.ok(dr>0);assert.equal(dw,50*dr);
  evidence.liveSample={realElapsedMs:dr,worldElapsedMs:dw,observedMultiplier:dw/dr};
  db.close();db=null;
  pass('01 · Native SQLite real clock and G35 snapshot: exact 50×; test publication committed in same step.');

  db=new DatabaseSync(file);
  // No second world clock: only swap the SQL real-instant *input* in the
  // disposable DB. Session expiration continues to use native SQLite UTC.
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE test_input(real_ms INTEGER NOT NULL);
    CREATE VIEW xile_real_instant AS SELECT real_ms FROM test_input;
    CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT);
    INSERT INTO sessions VALUES('clock-test-token','fixture-owner','9999-01-01T00:00:00.000Z');`);
  db.prepare('INSERT INTO test_input VALUES(?)').run(seed);
  installShadow(db);
  clock=electionClock(db);
  assert.throws(()=>clock.publish({id,voters,deadlines:[seed+120000,...deadlines.slice(1)]}));
  assert.throws(()=>clock.publish({id,voters:[],deadlines}));
  assert.equal(db.prepare('SELECT count(*) n FROM civic_elections').get().n,0);
  assert.equal(clock.publish({id,voters,deadlines}),seed);
  const fixed=fingerprint();
  await at(0,0,'notice',1);
  assert.throws(()=>db.prepare("UPDATE proof_deadline SET due_ms=due_ms+1 WHERE stage='early'").run());
  assert.throws(()=>db.prepare("INSERT OR REPLACE INTO proof_deadline VALUES(?,'early',4,?)").run(id,seed+200001));
  assert.throws(()=>db.prepare("UPDATE civic_elections SET closes_at='2099-01-01T01:02:03.000Z'").run());
  assert.throws(()=>clock.cast(id,voters[0],'opt0','too-early'));
  assert.equal(clock.tally(id),null);
  pass('02 · Invalid calendars and missing roster roll back; published schedule immutable; no early ballot or totals.');

  await at(999,49950,'notice',0);
  await at(1000,50000,'registration',1);
  await at(1500,75000,'registration',0);
  const notOwner=await clock.change({user:{id:'other'},tokenHash:session.tokenHash},owner,revision(1,1));
  assert.equal(notOwner.status,403);
  const expired=await clock.change({...session,tokenHash:'unknown'},owner,revision(1,1));
  assert.equal(expired.status,401);
  const change1=revision(1,25);
  await adjust(change1);
  assert.equal((await clock.change(session,owner,revision(1,18))).conflict,'stale_revision');
  assert.equal((await clock.change(session,owner,{...change1,rate:50})).conflict,'request_id_conflict');
  await at(2500,100000,'nomination',1);
  const day1=await at(3300,120000,'nomination',0);
  assert.equal(day1.dayIndex,Math.floor((seed+28800000)/86400000)+1);
  await at(4500,150000,'campaign',1);
  await at(5500,175000,'campaign',0);
  await adjust(revision(2,1));
  assert.equal(fingerprint(),fixed);
  pass('03 · Owner/session/revision and retry guards; 50→25→1 continuous across UTC+8 leap-day midnight.');

  await at(30499,199999,'campaign',0);
  assert.throws(()=>clock.cast(id,voters[0],'opt0','one-ms-early'));
  await at(30500,200000,'early',1);
  clock.cast(id,voters[0],'opt0','first');
  assert.throws(()=>clock.cast(id,voters[0],'opt0','first'));
  assert.throws(()=>clock.cast(id,'outsider','opt0','unknown'));
  assert.throws(()=>clock.cast(id,voters[1],'invalid','invalid'));
  assert.equal(clock.tally(id),null);
  await adjust(revision(3,1000));
  await at(30550,250000,'voting',1);
  await at(30599,299000,'voting',0);
  await adjust(revision(4,1));
  await at(31598,299999,'voting',0);
  clock.cast(id,voters[1],'opt1','second');
  assert.equal(clock.tally(id),null);
  pass('04 · At open−1 ms denied, open accepted, duplicate and foreign actor rejected. 1→1000→1; close−1 ms accepted, totals sealed.');

  db.prepare('UPDATE test_input SET real_ms=?').run(seed+31599);
  // No poll needed to enforce closure at the database gate.
  assert.throws(()=>clock.cast(id,voters[2],'opt1','late'));
  assert.equal(clock.tally(id),null);
  await at(31599,300000,'count',1);
  assert.deepEqual(clock.tally(id),{opt0:1,opt1:1});
  await at(0,300000,'count',0);
  assert.throws(()=>clock.cast(id,voters[2],'opt1','reopened'));
  assert.equal(fingerprint(),fixed);
  pass('05 · At close denied before collection. Published 2 synthetic ballots only after count checkpoint; a backwards source does not reopen.');

  db.close();db=new DatabaseSync(file);db.exec('PRAGMA foreign_keys=ON');clock=electionClock(db);
  await at(0,300000,'count',0);
  await at(231599,500000,'archive',2);
  const done=await at(231599,500000,'archive',0);
  assert.equal(fingerprint(),fixed);
  assert.deepEqual(clock.tally(id),{opt0:1,opt1:1});
  const past=db.prepare(`SELECT d.stage,d.due_ms,c.observed_world_ms,c.observed_server_ms,c.observed_revision
    FROM proof_deadline d JOIN proof_crossing c USING(election_id,stage) ORDER BY d.ordinal`).all();
  assert.equal(past.length,9);
  const expected=[0,1000,2500,4500,30500,30550,31599,81599,131599];
  for(const [i,r] of past.entries()){
    const first=await clock.realBoundary(done,r.due_ms);
    assert.equal(first,seed+expected[i]);
    assert.ok(first<=r.observed_server_ms);
    evidence.phases.push({stage:r.stage,dueWorldOffsetMs:r.due_ms-seed,firstReachedServerOffsetMs:first-seed,
      observedServerOffsetMs:r.observed_server_ms-seed,detectedAtRevision:r.observed_revision});
  }
  await assert.rejects(clock.realBoundary(done,done.worldMs+1));
  assert.equal(db.prepare('SELECT count(*) n FROM xile_world_segments').get().n,5);
  assert.equal(db.prepare('SELECT count(*) n FROM civic_receipts').get().n,2);
  assert.equal(db.prepare('SELECT count(*) n FROM civic_ballots').get().n,2);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  pass('06 · SQLite close/reopen, two missed boundaries collected once, nine retrospective boundary times verified; no future UTC deadline fabricated.');
  evidence.timingsMs={suite:Math.round((performance.now()-begin)*100)/100};
  evidence.syntheticInput={clockSource:'SQL fixture only',startUtc:new Date(seed).toISOString(),
    rates:[50,25,1,1000,1],countedBallots:2,registered:3};
  if(process.argv.includes('--record'))writeFileSync(resolve(here,'evidence.json'),JSON.stringify(evidence,null,2)+'\n');
  console.log(JSON.stringify({observed:evidence.liveSample,groups:evidence.tests.length,elapsedMs:evidence.timingsMs.suite}));
}finally{
  if(db?.isOpen)db.close();
  rmSync(dir,{force:true,recursive:true});
}
