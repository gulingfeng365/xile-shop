import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {readWorldClockR3} from './read-world-clock-r3.mjs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const start=1797289604017;
const fixture=t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const schema=read('../world63-clock-resume/fixture.sql'),oldResume=read('../world63-clock-resume/resume-operation.sql');
 db.exec(schema);
 db.exec(`DROP VIEW xile_real_instant;
 CREATE TABLE test_real (real_ms INTEGER NOT NULL); INSERT INTO test_real VALUES(${start+1000});
 CREATE VIEW xile_real_instant AS SELECT real_ms FROM test_real;`);
 db.exec(read('../world63-clock-resume/world-clock-resume-v1.sql'));
 const query=sql=>db.prepare(sql).get();
 const time=at=>db.prepare('UPDATE test_real SET real_ms=?').run(at);
 const runOld=()=>db.prepare(oldResume).run(1,start,1802479753842,'fixture-pause-r1','operator','981afa67-88f1-4481-991c-00ac433a49e2');
 const install=()=>db.exec(read('./world-clock-r3.sql'));
 const operate=(revision,op,key)=>db.prepare(read('./operator-transition.sql')).get(revision,'operator',key,op);
 const sample=()=>readWorldClockR3({prepare:sql=>({first:()=>query(sql)})});
 return {db,time,query,runOld,install,operate,sample};
};

test('50 → 3/2 from current live anchor: exact dual phase, existing deadline and confirmed ledger unchanged',async t=>{
 const {db,time,query,runOld,install,operate,sample}=fixture(t);
 assert.equal(runOld().changes,1);
 db.exec(read('../../database/schema.sql'));
 db.exec(read('../../database/migrations/youdan-bank.sql'));
 db.exec(read('../../database/migrations/city2d-society.sql'));
 db.exec(`INSERT INTO users VALUES('fixture-game-uid','fixture-game-uid','','',0,'');
 INSERT INTO bank_accounts VALUES('fixture-game-uid',10,'fixture-card',0,'');`);
 time(start+1020);
 const old=query('SELECT * FROM xile_world_now');
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('fixture-game-uid','legacy-receipt','sale',2,1,old.world_ms-500);
 db.exec('CREATE TABLE preexisting_task (due_world_ms INTEGER NOT NULL)');
 const deadline=old.world_ms+4;
 db.prepare('INSERT INTO preexisting_task VALUES(?)').run(deadline);
 const ledgerBefore=query('SELECT * FROM society_receipts'),balanceBefore=query('SELECT deposit FROM bank_accounts');
 const oldSegments=db.prepare('SELECT * FROM xile_world_segments ORDER BY revision').all();
 install();
 assert.equal((await sample()).rate,50);
 assert.equal(operate(old.revision,'activate','transition-once').anchor_world_twice,old.world_ms*2);
 const anchor=await sample();
 assert.equal(anchor.rate,1.5);assert.equal(anchor.worldMs,old.world_ms);
 assert.equal(anchor.protocol,'world63-dual-phase-v1');
 assert.equal(anchor.motionMs,Math.floor(old.world_ms/50));
 for(const realMs of [0,1,2,3,4,10,123,1_000_001]){
  time(anchor.serverMs+realMs);
  const now=await sample();
  assert.equal(now.worldMs,anchor.worldMs+Math.floor(3*realMs/2));
  assert.equal(now.motionMs,anchor.motionMs+realMs);
  assert.equal(now.worldMs>=deadline,realMs>=3);
 }
 assert.equal(query('SELECT * FROM preexisting_task').due_world_ms,deadline);
 assert.deepEqual(query('SELECT * FROM society_receipts'),ledgerBefore);
 assert.deepEqual(query('SELECT deposit FROM bank_accounts'),balanceBefore);
 assert.deepEqual(db.prepare('SELECT * FROM xile_world_segments ORDER BY revision').all(),oldSegments);
 assert.equal(operate(old.revision,'activate','transition-once'),undefined);
 assert.throws(()=>db.exec("UPDATE xile_world_clock_r3_control SET paused=1"),/append only/);
 assert.throws(()=>db.exec(`INSERT INTO xile_world_pause_v1 VALUES(2,${anchor.serverMs},${old.world_ms},'legacy-rejected')`),/active world clock/);
});

test('already paused stays frozen; later pause preserves half-millisecond credit across resume',async t=>{
 const {time,query,install,operate,sample}=fixture(t);
 const prev=query('SELECT * FROM xile_world_now');
 install();
 const init=operate(prev.revision,'activate','keep-paused');
 assert.equal(init.paused,1);
 const first=await sample();assert.equal(first.worldMs,prev.world_ms);assert.equal(first.rate,0);
 time(start+9000);
 assert.equal((await sample()).worldMs,first.worldMs);
 const resumed=operate(first.revision,'resume','resume-first');
 time(resumed.anchor_server_ms+1);
 const one=await sample();assert.equal(one.worldMs,first.worldMs+1);assert.equal(one.motionMs,first.motionMs+1);
 const held=operate(one.revision,'pause','pause-half');
 assert.equal(held.anchor_world_twice%2,1);
 time(start+99000);
 const frozen=await sample();assert.equal(frozen.worldMs,one.worldMs);assert.equal(frozen.motionMs,one.motionMs);
 const again=operate(frozen.revision,'resume','resume-half');
 assert.equal(again.anchor_world_twice,held.anchor_world_twice);
 time(again.anchor_server_ms+1);
 assert.equal((await sample()).worldMs,one.worldMs+2);
 assert.equal((await sample()).motionMs,one.motionMs+1);
});

test('append rollback to 50 without changing current anchor; existing route adapter keeps WORLD and calendar',async t=>{
 const {db,time,query,runOld,install,operate,sample}=fixture(t);
 const {createWorldClockR3Get}=await import('./world-clock-r3-endpoint.mjs');
 assert.equal(runOld().changes,1);install();time(start+1002);
 const from=query('SELECT * FROM xile_world_now');
 const switched=operate(from.revision,'activate','r3-start');
 time(switched.anchor_server_ms+3);
 const before=await sample();
 const rollback=operate(before.revision,'restore-50','confirmed-rollback');
 const current=await sample();
 assert.equal(current.worldMs,before.worldMs);assert.equal(current.motionMs,before.motionMs);
 assert.equal(current.rate,50);assert.equal(current.revision,before.revision+1);
 time(rollback.anchor_server_ms+2);
 assert.equal((await sample()).worldMs,before.worldMs+100);assert.equal((await sample()).motionMs,before.motionMs+2);
 const next=operate(current.revision,'set-1.5','confirmed-switch-again');
 assert.equal((await sample()).rate,1.5);
 const env={WORLD:{prepare:sql=>({first:()=>query(sql)})},GAME_CALENDAR_ERA:'fixture-2025-05-01'};
 const handler=createWorldClockR3Get({calendarForSnapshot(snapshot,bound){
  assert.equal(bound,env);assert.equal(snapshot.revision,next.revision);
  const displayInstantMs=Date.UTC(2025,4,1);return {revision:bound.GAME_CALENDAR_ERA,displayInstantMs,
   localIso:new Date(displayInstantMs+28800000).toISOString().slice(0,-1)+'+08:00'};
 }});
 const fire=(method='GET',bindings=env)=>handler({request:new Request('https://fixture.invalid/api/world/clock',{method}),env:bindings});
 const res=await fire();assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');
 const body=await res.json();
 assert.equal(body.rate,1.5);assert.equal(body.motionMs,current.motionMs+2);
 assert.equal(body.calendar.localIso,'2025-05-01T08:00:00.000+08:00');
 assert.equal((await fire('POST')).status,405);
 assert.equal((await fire('GET',{...env,WORLD:null})).status,503);
 assert.equal(db.prepare('SELECT count(*) n FROM xile_world_segments').get().n,2);
});

test('exact active GET: old packet before activation, dual phase after, D1 midnight checkpoint and transit sibling intact',
 {skip:!process.env.WORLD63_EXACT_CLOCK_WORKER},async t=>{
 const {db,time,query,runOld,install,operate}=fixture(t);
 const {pathToFileURL}=await import('node:url');
 const {default:app}=await import(pathToFileURL(process.env.WORLD63_EXACT_CLOCK_WORKER));
 assert.equal(runOld().changes,1);install();
 const startPacket=query('SELECT * FROM xile_world_now');
 const era={version:1,revision:'official-era-fixture',anchorWorldMs:startPacket.world_ms,anchorDisplayMs:Date.UTC(2025,4,1)-28800000};
 const env={WORLD:{prepare(sql){const s=db.prepare(sql);return {first:()=>s.get(),bind:(...args)=>({run:()=>({meta:s.run(...args)})})}}},
  GAME_CALENDAR_ERA:JSON.stringify(era)};
 const req=(path='/api/world/clock',method='GET')=>app.fetch(new Request('https://fixture.invalid'+path,{method}),env);
 const old=await(await req()).json();
 assert.equal(old.rate,50);assert.equal(old.protocol,undefined);
 assert.equal(old.calendar.localIso,'2025-05-01T00:00:00.000+08:00');
 const switched=operate(old.revision,'activate','r3-active');
 const migrated=await(await req()).json();
 assert.equal(migrated.rate,1.5);assert.equal(migrated.worldMs,old.worldMs);assert.deepEqual(migrated.calendar,old.calendar);
 const endOfDay=(Math.floor((migrated.worldMs+28800000)/86400000)+1)*86400000-28800000;
 time(switched.anchor_server_ms+Math.ceil((endOfDay-migrated.worldMs)*2/3));
 const midnight=await(await req()).json();
 assert.ok(midnight.worldMs>=endOfDay);
 assert.equal(query('SELECT day_index FROM xile_world_clock_r3_floor').day_index,Math.floor((midnight.worldMs+28800000)/86400000));
 time(switched.anchor_server_ms+1);
 const held=await(await req()).json();
 assert.equal(held.worldMs,midnight.worldMs);assert.equal(held.motionMs,midnight.motionMs);
 assert.equal((await req('/api/world/clock','POST')).status,405);
 const transit=await req('/transit');
 assert.equal(transit.status,302);assert.equal(transit.headers.get('Location'),'/map');
 const headers=(await req()).headers;
 assert.equal(headers.get('Cache-Control'),'no-store');assert.equal(headers.get('X-Content-Type-Options'),'nosniff');
});
