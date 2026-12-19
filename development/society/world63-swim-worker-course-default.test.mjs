import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {execFileSync} from 'node:child_process';
import {registerHooks} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {composeWorld63SwimWorkerCourse,registerWorld63VerifiedCourseSource,world63SwimWorkerRegistrationPolicy}
 from './world63-swim-worker-course-registration.mjs';

const now=1802479999000,epochAt=now-1000,uid='practice-account-A';
const cookie='synthetic-r139-worker-course-qa',location='https://isolated-r139-worker.invalid/api/world/society';
const archived='afc5a7d085476981b0533808cbe2d21cdc81a632',sourceSha='7c0e8b41ae890fc461981d5c029665f62a5776a4';
const query=(entry,env)=>entry.fetch(new Request(location+'?enable=true&course=lake-practice-switches',
 {headers:{cookie:'__Host-xile_session='+cookie}}),env);

function readFixture(db,log){
 return {prepare(sql){
  log.push(sql.trim());
  assert.match(sql.trim(),/^(select|with)\b/i);
  const statement=db.prepare(sql);
  const bind=(p=[])=>({bind:(...a)=>bind(a),first:async()=>statement.get(...p)??null,
   all:async()=>({results:statement.all(...p)})});
  return bind();
 }};
}
export function registerWorkerSwimDefaultCheck({baseline,current,model,profile,hash,openLedger,storePolicy,makePracticeSessions,practicePolicy,servePractice,html}){
 test('real isolated course still runs; unset approved source leaves exact R139 GET unchanged',async()=>{
  const ledger=openLedger({policy:storePolicy}),db=new DatabaseSync(':memory:');
  let server;
  try{
   const sessions=makePracticeSessions(practicePolicy,{ledger});
   const practiceCookie='practice_role='+sessions.open('A');
   server=await servePractice(html,{sessions});
   const endpoint=new URL(server.url).origin;
   const walk=await fetch(endpoint+'/practice/action',{method:'POST',headers:{cookie:practiceCookie,
    origin:endpoint,'content-type':'application/json'},body:JSON.stringify({action:'start'})});
   assert.equal(walk.status,200);
   const actual=await walk.json();
   assert.equal(actual.state.phase,'active');assert.equal(actual.state.qualification,'unknown');
   let calls=0;
   const notRegistered=()=>{calls++;throw Error('closed path never calls source')};
   const closed=composeWorld63SwimWorkerCourse({policy:world63SwimWorkerRegistrationPolicy,enable:true,
    source:{readRole:notRegistered,commitCompletionAtomically:notRegistered,ledger}});
   assert.equal(registerWorld63VerifiedCourseSource({policy:world63SwimWorkerRegistrationPolicy,approvalRef:'qa-owner-confirmed',
    course:{courseId:'practice-lake',stageId:'lake-practice-switches',issuerId:'isolated-practice-engine',
     lakeId:'qa-lake',venueId:'qa-venue'},operations:ledger}),null);
   assert.equal(closed.enabled,false);assert.equal((await closed.checkOpening()).mayOfferPractice,false);
   assert.equal((await closed.issueVerifiedCompletion('qa-not-a-real-completion')).saved,false);
   const actor={...profile(),cid:'practice-CID-A',generation:1,health:74,vitals:{natural:19}};
   const world=model(now);world.people[uid]=actor;
   db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY);
    CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT);
    CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
    CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
    CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
    CREATE TABLE society_receipts(request_id TEXT PRIMARY KEY,actor TEXT,delta INTEGER,world_ms INTEGER,version INTEGER,command TEXT);
   `);
   db.prepare('INSERT INTO users VALUES (?)').run(uid);
   db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(await hash(cookie),uid,'2099-01-01T00:00:00.000Z');
   db.prepare('INSERT INTO bank_accounts VALUES (?,?,?)').run(uid,42,0);
   db.prepare('INSERT INTO society_world VALUES (1,17,?)').run(JSON.stringify(world));
   db.prepare('INSERT INTO society_receipts VALUES (?,?,?,?,?,?)').run('national-initial-world.formal.v2','',0,epochAt,2,'initial-national-world');
   const sql=[],env={SOCIETY:'enabled',XILE_DB:readFixture(db,sql),
    WORLD_CLOCK:{fetch:async()=>Response.json({worldMs:now,rate:50,paused:false,revision:13})}};
   const options={ownerVisualReturn:true};
   const old=await query(baseline({},options),env);
   const body=await old.text(),headers=[...old.headers],statements=sql.splice(0);
   const latest=await query(current({},{...options,...closed.authOptions}),env);
   assert.equal(old.status,200);assert.equal(latest.status,200);
   assert.equal(await latest.text(),body);assert.deepEqual([...latest.headers],headers);
   assert.deepEqual(sql,statements);assert.equal(calls,0);
   assert.equal(JSON.parse(body).me.sceneCondition.swimTrained,false);
   assert.equal(ledger.read({key:uid,cid:actor.cid,generation:1},{id:'practice-epoch-A',at:1000}).qualificationRevision,0);
  }finally{if(server)await server.close();ledger.close();db.close()}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const dir=process.argv[2];if(!dir)throw Error('provide the exact 7c0 practice worktree');
 assert.equal(execFileSync('git',['-C',dir,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),sourceSha);
 const baseUrl=new URL('./world63-r139-archived-entry-fixture.mjs',import.meta.url).href;
 const baseSource=execFileSync('git',['show',archived+':development/society/world63-auth-entry.mjs'],{encoding:'utf8'});
 const hooks=registerHooks({
  resolve(i,c,next){return i===baseUrl?{url:baseUrl,shortCircuit:true}:next(i,c)},
  load(url,c,next){return url===baseUrl?{source:baseSource,format:'module',shortCircuit:true}:next(url,c)}
 });
 let baseline;try{baseline=(await import(baseUrl)).world63AuthEntry}finally{hooks.deregister()}
 const from=n=>import(pathToFileURL(resolve(dir,'development/society',n)).href);
 const store=await from('world63-swim-practice-revision-sqlite.mjs'),practice=await from('world63-swim-practice.mjs');
 registerWorkerSwimDefaultCheck({baseline,current:(await import('./world63-auth-entry.mjs')).world63AuthEntry,
  model:(await import('./model.mjs')).create,profile:(await import('./player-shape.mjs')).newBlankPlayer,hash:(await import('./worker.mjs')).hash,
  openLedger:store.openIsolatedSwimRevisionSource,storePolicy:store.isolatedSwimRevisionSourcePolicy,
  makePracticeSessions:practice.createWorld63SwimPracticeSessions,practicePolicy:practice.isolatedSwimPracticePolicy,
  servePractice:(await from('world63-swim-practice-server.mjs')).serveWorld63SwimPractice,
  html:await readFile(resolve(dir,'development/society/world63-swim-practice.html'),'utf8')});
}
