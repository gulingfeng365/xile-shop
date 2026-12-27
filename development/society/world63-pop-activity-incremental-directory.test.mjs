import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createIncrementalDueDirectory,formalActivityDueDirectoryAuthority as A,incrementalGlobalDueSQL} from './world63-pop-activity-incremental-directory.mjs';
test('actual SQLite bounded keyset event directory skips unresolved, revoked, expired and exhausted jobs',{timeout:120000},async t=>{
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=OFF');t.after(()=>sql.close());
 // Read-only synthetic fixture uses exact candidate table/index shapes only;
 // all real writer trigger behavior is tested in #1021 native D1 suite.
 for(const file of ['world63-pop-activity-incremental-candidate.sql','world63-pop-activity-incremental-directory-candidate.sql']){
  const text=readFileSync(new URL(file,import.meta.url),'utf8').replace(/^\s*--.*$/gm,''),statements=text.match(/^CREATE (?:TABLE|(?:UNIQUE )?INDEX) [\s\S]*?;$/gm)||[];
  for(const s of statements)sql.exec(s);
 }
 sql.exec("CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);CREATE TABLE world63_pop_activity_revocation_v1(activity_approval_id TEXT PRIMARY KEY,revocation_receipt TEXT,revoked_at INTEGER)");
 const now=1800000000000,world=1111111110000,hour=Math.floor(now/3600000),hex=x=>x.toString(16).padStart(64,'0'),jid=x=>'fixture-job-'+String(x).padStart(2,'0');
 sql.prepare('INSERT INTO society_world VALUES(1,?,?)').run(5,JSON.stringify({format:2,now:world}));
 const jobInsert=sql.prepare('INSERT INTO world63_pop_activity_queue_job_v1 VALUES('+Array(13).fill('?').join(',')+')'),slotInsert=sql.prepare('INSERT INTO world63_pop_activity_queue_slot_v1 VALUES('+Array(16).fill('?').join(',')+')'),claimInsert=sql.prepare('INSERT INTO world63_pop_activity_queue_claim_v1 VALUES('+Array(15).fill('?').join(',')+')');
 for(let j=0;j<12;j++){
  jobInsert.run(jid(j),hex(j+1),JSON.stringify({epochId:j===4?'wrong':'epoch',epochAt:world-7200000}),`district-${j}`,'fixture-init',hex(j+20),6,3072,world-7200000,world+7200000,now-1000,j===3?now-1:now+1000000,3);
  for(let k=0;k<6;k++){const x=j*6+k+1,claimed=j===1&&k===0;
   slotInsert.run(jid(j),hex(x),hex(x+1000),'a'.repeat(64),1+x*512,(x+1)*512,2,'b'.repeat(64),world-7200000,5,world-7200000,1,world-7200000,world,claimed?'claimed':'ready',claimed?'c'.repeat(64):null)}
 }
 sql.prepare("INSERT INTO world63_pop_activity_revocation_v1 VALUES(?,?,?)").run(jid(2),'fixture-revoke',now);
 for(let i=0;i<3;i++)claimInsert.run(hex(9000+i),hex(8000),jid(5),hex(31),hex(1031),1,'b'.repeat(64),world-7200000,world,5,world,1,world,now,hour);
 const wrap=(s,args=[])=>({bind(...a){return wrap(s,a)},first:async()=>sql.prepare(s).get(...args)??null,all:async()=>({success:true,results:sql.prepare(s).all(...args)}),_read:()=>({success:true,results:sql.prepare(s).all(...args)})});
 const db={prepare(s){if(!/^\s*SELECT\b/i.test(s))throw Error('directory fixture permits SELECT only');return wrap(s)},async batch(st){return st.map(x=>x._read())}};
 let ver=5,processedMs=world,paused=false,lag=0,flip=false,calls=0;
 const readClock=async()=>({source:'formal-committed-processed-clock-v1',ok:true,readyForActualActivities:!paused&&lag<=300000,paused,epochId:'epoch',epochAt:world-7200000,worldVersion:ver+(flip&&++calls%2===0?1:0),processedWorldMs:processedMs,authoritativeWorldMs:processedMs+lag,clockRevision:1,lagMs:lag,tick:Math.floor(processedMs/14400000),maxActualEventWorldMs:processedMs});
 const reader=createIncrementalDueDirectory({readProcessedClock:readClock,now:()=>now}),env={XILE_DB:db,WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled'},before=sql.prepare('SELECT COUNT(*) n FROM world63_pop_activity_queue_slot_v1').get().n;
 assert.equal((await reader(env,null,Symbol())).ok,false);
 let cursor=null,consumed=0,pages=0,ids=new Set();
 do{const r=await reader(env,cursor,A);assert.ok(r.ok,JSON.stringify(r));assert.ok(r.resultRowsBound<=64&&r.jobLookupsBound<=8&&r.hints.length<=8);consumed+=r.consumed;pages++;r.hints.forEach(h=>ids.add(h.jobId));cursor=r.cursor;if(!r.mayHaveMore)break;assert.ok(pages<6)}while(cursor);
 assert.equal(consumed,71);assert.deepEqual([...ids].sort(),[0,6,7,8,9,10,11].map(jid));assert.equal(before,sql.prepare('SELECT COUNT(*) n FROM world63_pop_activity_queue_slot_v1').get().n);
 const e=sql.prepare('EXPLAIN QUERY PLAN '+incrementalGlobalDueSQL).all(world,-1,'','',64);assert.ok(e.some(x=>x.detail.includes('world63_pop_activity_queue_global_due_v1')&&x.detail.includes('SEARCH')),JSON.stringify(e));
 paused=true;assert.equal((await reader(env,null,A)).ok,false);paused=false;lag=300001;assert.equal((await reader(env,null,A)).ok,false);lag=0;
 flip=true;calls=0;assert.equal((await reader(env,null,A)).code,'directory-clock-changed');flip=false;
 ver=6;processedMs=world+1000;sql.prepare('UPDATE society_world SET version=?,body=?').run(ver,JSON.stringify({format:2,now:processedMs}));const reset=await reader(env,cursor,A);assert.ok(reset.ok&&reset.reset);
 t.diagnostic(JSON.stringify({nativeSQLite:true,syntheticFixture:true,pages,consumed,readyRows:71,hints:[...ids],globalIndex:e,rowsPerReadMax:64,jobLookupsMax:8,productionWrites:0}));
});
