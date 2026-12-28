import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const src={provider:read('../src/regional-ordinary-accounted-subset.mjs'),tables:["CREATE TABLE society_entities(\n kind TEXT NOT NULL, entity_id TEXT NOT NULL, revision INTEGER NOT NULL,\n body TEXT NOT NULL CHECK(json_valid(body)), PRIMARY KEY(kind,entity_id)\n)","CREATE TABLE society_presence(\n actor TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,\n alias TEXT NOT NULL UNIQUE, room TEXT NOT NULL, x INTEGER NOT NULL, y INTEGER NOT NULL,\n vehicle INTEGER NOT NULL, seen INTEGER NOT NULL\n)","CREATE TABLE society_receipts(\n actor TEXT NOT NULL, request_id TEXT NOT NULL, command TEXT NOT NULL,\n delta INTEGER NOT NULL, version INTEGER NOT NULL, world_ms INTEGER NOT NULL,\n PRIMARY KEY(actor,request_id)\n)","CREATE TABLE society_world(\n singleton INTEGER PRIMARY KEY CHECK(singleton=1),\n version INTEGER NOT NULL, body TEXT NOT NULL\n)","CREATE TABLE world63_formal_motion_heads(\n epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,subject_kind TEXT NOT NULL CHECK(subject_kind IN ('player','generated-npc')),subject_key TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),seq INTEGER NOT NULL CHECK(seq>=0),world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,real_ms INTEGER NOT NULL,topology_hash TEXT NOT NULL CHECK(length(topology_hash)=64),x INTEGER NOT NULL,y INTEGER NOT NULL,last_request TEXT NOT NULL,\n PRIMARY KEY(epoch_id,epoch_at,subject_kind,subject_key),UNIQUE(epoch_id,epoch_at,cid)\n)","CREATE TABLE world63_formal_motion_receipts(\n epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,subject_kind TEXT NOT NULL CHECK(subject_kind IN ('player','generated-npc')),subject_key TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),request_id TEXT NOT NULL,expected_seq INTEGER NOT NULL CHECK(expected_seq>=-1),kind TEXT NOT NULL CHECK(kind IN ('approved-test-anchor','verified-arrival-anchor','generated-scene-anchor','walk','hold')),world_version INTEGER NOT NULL CHECK(world_version>0),world_ms INTEGER NOT NULL,real_ms INTEGER NOT NULL,topology_hash TEXT NOT NULL CHECK(length(topology_hash)=64),x0 INTEGER NOT NULL,y0 INTEGER NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,source_receipt TEXT NOT NULL,payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),\n PRIMARY KEY(epoch_id,epoch_at,subject_kind,subject_key,request_id)\n)"],busTables:(()=>{const d=read('../../society/world63-bus-motion.sql');return ['world63_bus_motion','world63_bus_vehicle_frames'].map(n=>{const a=d.indexOf('CREATE TABLE IF NOT EXISTS '+n),b=d.indexOf(';',a);return d.slice(a,b+1)})})()};
const regionalReadinessAuthority=Symbol('private actual owner');
const provider=new Function('regionalReadinessAuthority',src.provider.replace(/^import .*?;\s*/gm,'').replace(/\bexport\s+(?=(?:async\s+)?(?:function|const|class))/g,'')+'\nreturn {createOrdinaryAccountedReader,ordinaryAccountedSQL};')(regionalReadinessAuthority);
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=OFF;CREATE TABLE users(id TEXT PRIMARY KEY)');
for(const q of src.tables)db.exec(q);
db.exec('CREATE INDEX society_nearby ON society_presence(room,x,y,seen)');
const prep=(sql,a=[])=>({first:async()=>db.prepare(sql).get(...a)??null,all:async()=>({results:db.prepare(sql).all(...a)}),_sql:sql,_a:a});
const d1={prepare(sql){return {...prep(sql),bind(...a){return prep(sql,a)}}},batch:async rows=>{db.exec('BEGIN');try{const out=rows.map(q=>({results:db.prepare(q._sql).all(...q._a)}));db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}};
const epochId='national-initial-world.formal.v2',epochAt=1001,worldVersion=5,worldMs=2200,topologyHash='c'.repeat(64),scope={epochId,epochAt,worldVersion,worldMs,topologyHash,city:0,clockRevision:1},now=Date.now(),rect=[0,0,840,720];
const env={XILE_DB:d1},sha=x=>createHash('sha256').update(x).digest('hex');
db.prepare('INSERT INTO society_world VALUES(?,?,?)').run(1,worldVersion,JSON.stringify({format:2,now:worldMs}));db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);
function actor(i,x,y,{head=true,receipt=true,vehicle=0,headX=x,seen=now-10,real=now-50}={}){
 const uid='fixture-user-'+i,cid='fixture-cid-'+i;db.prepare('INSERT INTO users VALUES(?)').run(uid);db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,1,JSON.stringify({cid,generation:1}));db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run(uid,'alias-'+i,'street',x,y,vehicle,seen);
 if(head){db.prepare('INSERT INTO world63_formal_motion_heads VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epochId,epochAt,'player',uid,cid,1,1,worldVersion,worldMs,real,topologyHash,headX,y,'receipt-'+i);if(receipt)db.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epochId,epochAt,'player',uid,cid,1,'receipt-'+i,0,'hold',worldVersion,worldMs,real,topologyHash,headX,y,headX,y,'fixture',sha(uid))}
 return uid
}
const owner=actor(0,100,100),ordinary=actor(1,120,120,{head:false}),wrong=actor(2,140,140,{headX:130}),vehicle=actor(3,150,150,{vehicle:1}),missing=actor(4,160,160,{receipt:false}),old=actor(5,170,170,{real:now-5000}),far=actor(6,100000,100000);
for(let i=0;i<1000;i++)actor(100+i,200000+i*10,300000,{head:false});
let flip=false,contextCalls=0;
const readMotionContext=async()=>{contextCalls++;return {uid:owner,actorCid:'fixture-cid-0',actorGeneration:1,epochId,epochAt,worldVersion,processedMs:worldMs,topologyHash,topologyRevision:'fixture',clockRunning:!(flip&&contextCalls%2===0),map:{at:()=>({})},resolveCity:()=>0}};
const reader=provider.createOrdinaryAccountedReader({readMotionContext,legalPoint:async()=>true,wall:()=>now});
const q={scope,rect,observerUid:owner},checks=[],test=async(n,f)=>{try{await f();checks.push({n,pass:true})}catch(e){checks.push({n,pass:false,error:e.message})}};
const changes=()=>db.prepare('SELECT total_changes() n').get().n;
await test('actual ordinary presence only exact original formal receipt counts, visible freshness distinct, no raw identity',async()=>{
 const before=changes(),r=await reader.inspect(env,q,regionalReadinessAuthority);assert.ok(r);assert.equal(r.presenceCount,6);assert.equal(r.accountedFormalCount,2);assert.equal(r.unaccountedPresenceCount,4);assert.equal(r.freshFormalVisibleCount,1);assert.equal(r.busFootOwner,'schema-absent');assert.equal(r.busFootCount,null);assert.equal(r.complete,false);assert.equal(r.displayAuthority,false);assert.ok(!JSON.stringify(r).includes('fixture-user'));assert.equal(changes(),before)
});
await test('no authority for caller, changed context and role death stop accounting',async()=>{
 assert.equal(await reader.inspect(env,q,Symbol('other')),null);contextCalls=0;flip=true;assert.equal(await reader.inspect(env,q,regionalReadinessAuthority),null);flip=false;
 db.prepare("UPDATE society_entities SET body=json_set(body,'$.deceased',1) WHERE entity_id=?").run(owner);const r=await reader.inspect(env,q,regionalReadinessAuthority);assert.equal(r.accountedFormalCount,1);assert.equal(r.freshFormalVisibleCount,0);db.prepare("UPDATE society_entities SET body=json_remove(body,'$.deceased') WHERE entity_id=?").run(owner);
});
await test('actual old bus owner schema alone does not grant linked receipt',async()=>{
 for(const sql of src.busTables)db.exec(sql);
 db.prepare('INSERT INTO world63_bus_motion VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(owner,'fixture-cid-0',1,epochId+':'+epochAt,'bus-topology',1,2,'actual-fixture-bus-receipt',worldMs,100,100,100,null);
 const r=await reader.inspect(env,q,regionalReadinessAuthority);assert.equal(r.busFootCount,1);assert.equal(r.busFootLinkedCount,null);assert.equal(r.complete,false)
});
await test('only exact private original bus link proof can account for separate cursor, not coordinates alone',async()=>{
 const invalid=provider.createOrdinaryAccountedReader({readMotionContext,legalPoint:async()=>true,wall:()=>now,verifyBusFootOwner:async()=>({verified:true,uid:owner})});
 assert.equal((await invalid.inspect(env,q,regionalReadinessAuthority)).busFootLinkedCount,0);
 const fixture=provider.createOrdinaryAccountedReader({readMotionContext,legalPoint:async()=>true,wall:()=>now,verifyBusFootOwner:async(e,{body,formalReceiptId})=>({source:'verified-bus-foot-formal-link-v1',verified:true,sameTransactionalDatabase:true,db:d1,uid:body.uid,cid:body.cid,generation:body.generation,receipt:body.receipt,revision:body.revision,seq:body.seq,x:body.x,y:body.y,formalReceiptId,expiresRealMs:now+1000})});
 const r=await fixture.inspect(env,q,regionalReadinessAuthority);assert.equal(r.busFootLinkedCount,1);assert.equal(r.complete,false);assert.equal(r.rightsAuthority,false)
});
await test('bounded dense or malformed source refuses, not fake zero',async()=>{
 for(let i=0;i<130;i++)actor(2000+i,250,250,{head:false});
 assert.equal(await reader.inspect(env,q,regionalReadinessAuthority),null)
});
const plan=db.prepare('EXPLAIN QUERY PLAN '+provider.ordinaryAccountedSQL).all(epochId,epochAt,-14,854,-14,734,now-18000,now);
console.log(JSON.stringify({checks,passed:checks.filter(q=>q.pass).length,nativeSQLite:true,actualOriginalPresenceAndFormalSchema:true,syntheticBusLinkVerifier:true,originalCandidateBusTables:true,complete:false,queryPlan:plan.map(x=>x.detail),productionWrites:0}));if(checks.some(q=>!q.pass))process.exitCode=1;db.close();
