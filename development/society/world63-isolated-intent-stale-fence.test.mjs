import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {isolatedSimulationIntent,blocksOtherSimulationMotion} from './world63-isolated-simulation-intent.mjs';
const root=new URL('./',import.meta.url);
const intentDDL=readFileSync(new URL('world63-isolated-simulation-intent.sql',root),'utf8');
const identityDDL=readFileSync(new URL('world63-exclusive-isolated-motion.sql',root),'utf8');
const grantDDL=readFileSync(new URL('world63-isolated-login.sql',root),'utf8');
const busDDL=readFileSync(new URL('world63-bus-motion.sql',root),'utf8').split('-- Capture only')[0];
const U='fixture-uid',C='fixture-cid',D='qa-isolated-fixture',S='1'.repeat(64),S2='2'.repeat(64),S3='3'.repeat(64),R1='00000000-0000-0000-0000-000000000001',R2='00000000-0000-0000-0000-000000000002',R3='00000000-0000-0000-0000-000000000003',W='00000000-0000-0000-0000-000000000004';
const epoch1='national-initial-world.formal.v1:1000',epoch2='national-initial-world.formal.v2:2000';
const cmd={action:'hold',direction:'none',footSeq:0};
function fixture(t,cid=C,generation=1){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec(`PRAGMA foreign_keys=ON;CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INT,body TEXT);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INT,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE sessions(user_id TEXT,token_hash TEXT PRIMARY KEY,expires_at TEXT);
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INT,version INT,world_ms INT);
 CREATE TABLE isolated_bootstrap_marker(singleton INTEGER PRIMARY KEY,scope TEXT);
 CREATE TABLE shop_admins(uid TEXT);`);
 sql.exec(identityDDL);sql.exec(grantDDL);sql.exec(busDDL);sql.exec(intentDDL);
 const run=(q,...a)=>sql.prepare(q).run(...a),row=(q,...a)=>sql.prepare(q).get(...a);
 const db={prepare(q){const p=sql.prepare(q);return {bind:(...args)=>({first:async()=>p.get(...args)??null})}}};
 const env={WORLD63_ISOLATED_INTENT_ROLLOUT:'private-command-v1',WORLD63_PRIVATE_SIM_DB:db,WORLD63_ISOLATED_SCENE_DOMAIN:D};
 const makeScope=(epoch,revision,run,cid=C,generation=1,session=S)=>({domain:D,uid:U,cid,generation,epoch,revision,session,run});
 let code=0;
 const grant=(session,cid=C,generation=1)=>{
  const now=Date.now(),issued=now-2000;
  run('INSERT INTO sessions VALUES(?,?,?)',U,session,new Date(now+600000).toISOString());
  run(`INSERT INTO isolated_login_grants
    (code_hash,domain,uid,cid,generation,issued_ms,expires_ms,consumed_ms,session_hash,session_expires_ms)
    VALUES(?,?,?,?,?,?,?,?,?,?)`,(++code).toString(16).padStart(64,'0'),D,U,cid,generation,issued,now+60000,now-1000,session,now+600000);
 };
 const foot=(epoch,revision,receipt,cid=C,generation=1)=>run('INSERT INTO world63_bus_motion(uid,cid,generation,world_epoch,topology,revision,seq,receipt,world_ms,motion_ms,x,y,lease) VALUES(?,?,?,?,?,?,0,?,1000,1000,5,5,NULL)',U,cid,generation,epoch,'fixture-topology',revision,receipt);
 run('INSERT INTO users VALUES(?)',U);run('INSERT INTO society_world VALUES(1,1,?)',JSON.stringify({format:2}));
 run('INSERT INTO society_entities VALUES(?,?,?,?)','people',U,1,JSON.stringify({cid,generation}));
 run('INSERT INTO isolated_motion_identity VALUES(1,?,?,?,?)',D,U,cid,generation);run('INSERT INTO isolated_bootstrap_marker VALUES(1,?)','simulation:'+D);
 run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','','national-initial-world.formal.v1','initial-national-world',0,1,1000);
 grant(S);grant(S2);foot(epoch1,1,'foot-v1');
 return {db,env,box:isolatedSimulationIntent(db,env),run,row,makeScope,grant,foot};
}
test('superseded canonical epoch cannot block current motion or reserve an old run; same-role active session remains exclusive',async t=>{
 const f=fixture(t),old=f.makeScope(epoch1,1,R1),fresh=f.makeScope(epoch2,1,R2);
 assert.ok(await f.box.open(old,cmd));
 assert.equal(await blocksOtherSimulationMotion(f.env),true);
 assert.equal(await f.box.open(f.makeScope(epoch1,1,R2,C,1,S2),cmd),null,'second valid session cannot steal current run');
 assert.ok(await f.box.claimWriter(old,W));
 const fence=f.box.fence(old,1,'hold',W);
 assert.equal(f.row('SELECT 1 AS ok WHERE 1'+fence.sql,...fence.args)?.ok,1);
 // A new authoritative epoch has been installed by the isolated test owner;
 // intentionally keep the old historic cursor row and still-valid old session.
 f.run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','','national-initial-world.formal.v2','initial-national-world',0,2,2000);
 f.run('UPDATE society_world SET version=2 WHERE singleton=1');
 f.foot(epoch2,1,'foot-v2');
 assert.equal(await f.box.read(old),null);
 assert.equal(f.row('SELECT 1 AS ok WHERE 1'+fence.sql,...fence.args),undefined);
 assert.equal(await blocksOtherSimulationMotion(f.env),false,'old epoch must not fence current motion');
 assert.equal(await f.box.open({...fresh,session:'9'.repeat(64)},cmd),null,'unverified new role cannot take over');
 assert.ok(await f.box.open(fresh,cmd),'exact current role/foot can acquire superseded run');
 assert.equal(await blocksOtherSimulationMotion(f.env),true);
 assert.equal(await f.box.read(old),null);assert.equal(await f.box.releaseWriter(old,W),null);
 assert.equal(f.row('SELECT run_id FROM isolated_simulation_intent').run_id,R2);
 assert.equal(await f.box.open(f.makeScope(epoch2,1,R3,C,1,S2),cmd),null,'same current epoch session remains exclusive');
});
test('superseded character generation and exact current foot required',async t=>{
 // The isolated identity is immutable. Seed two independent snapshots
 // and carry just the obsolete command into the second fixture.
 const prior=fixture(t),old=prior.makeScope(epoch1,1,R1),cid='fixture-cid-2';
 assert.ok(await prior.box.open(old,cmd));
 const f=fixture(t,cid,2);
 assert.throws(()=>f.run('UPDATE isolated_motion_identity SET generation=1'),/immutable isolated motion identity/);
 const stale=prior.row('SELECT * FROM isolated_simulation_intent WHERE singleton=1');
 const columns=Object.keys(stale);
 f.run(`INSERT INTO isolated_simulation_intent (${columns.join(',')}) VALUES (${columns.map(()=>'?').join(',')})`,...Object.values(stale));
 f.grant(S3,cid,2);f.foot(epoch1,1,'foot-generation2',cid,2);
 const fresh=f.makeScope(epoch1,1,R2,cid,2,S3);
 assert.equal(await f.box.open({...fresh,session:S},cmd),null,'previous role grant stays scoped to that role');
 assert.equal(await f.box.read(old),null);
 assert.equal(await blocksOtherSimulationMotion(f.env),false);
 assert.equal(await f.box.open(fresh,{...cmd,footSeq:1}),null);
 assert.ok(await f.box.open(fresh,cmd));
 assert.equal(f.row('SELECT generation FROM isolated_simulation_intent').generation,2);
 assert.equal(await f.box.open(f.makeScope(epoch1,1,R3,cid,2,S3),cmd),null);
});

test('same epoch clock revision change retires a live writer without permitting a competing current session',async t=>{
 const f=fixture(t),old=f.makeScope(epoch1,1,R1),fresh=f.makeScope(epoch1,2,R2);
 assert.ok(await f.box.open(old,cmd));
 assert.ok(await f.box.claimWriter(old,W));
 const valid=f.box.fence(old,1,'hold',W);
 const allowed=()=>f.row('SELECT 1 AS ok WHERE 1'+valid.sql,...valid.args)?.ok;
 assert.equal(allowed(),1);
 f.run('UPDATE world63_bus_motion SET revision=2 WHERE uid=? AND world_epoch=?',U,epoch1);
 assert.equal(allowed(),undefined);
 assert.equal(await f.box.renewWriter(old,W),null);
 assert.equal(await blocksOtherSimulationMotion(f.env),false);
 assert.equal(await f.box.open(fresh,{...cmd,footSeq:1}),null);
 assert.ok(await f.box.open(fresh,cmd));
 assert.equal(await blocksOtherSimulationMotion(f.env),true);
 assert.equal(await f.box.open({...fresh,run:R3,session:S2},cmd),null);
 assert.equal(await f.box.releaseWriter(old,W),null);
 assert.equal(allowed(),undefined);
});

test('a historical grant for a different role cannot keep an orphaned run exclusive',async t=>{
 const f=fixture(t),fresh=f.makeScope(epoch1,1,R2);
 f.grant(S3,'fixture-other-cid',2);
 assert.ok(await f.box.open({...fresh,run:R1},cmd));
 // Model a retained command referencing a grant whose scope does not match.
 // Preserve the immutable grant itself and the current physical cursor.
 f.run('UPDATE isolated_simulation_intent SET session_hash=? WHERE singleton=1',S3);
 assert.equal(await blocksOtherSimulationMotion(f.env),false);
 assert.equal(await f.box.open({...fresh,session:S3},cmd),null);
 assert.ok(await f.box.open(fresh,cmd));
 assert.equal(await f.box.open({...fresh,run:R3,session:S2},cmd),null);
});
