import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {readFileSync} from 'node:fs';
const f=JSON.parse(readFileSync(new URL('./world63-static-motion-guard-r797-proof.json',import.meta.url),'utf8'));
const hash=s=>createHash('sha256').update(s).digest('hex'),H=c=>c.repeat(64);
const s=readFileSync(new URL('../../development/society/world63-static-motion-reanchor-candidate.mjs',import.meta.url),'utf8').replace(/^import .*?;\n/gm,'').replace(/^export /gm,'');
const api=new Function('blocker','pedestrianRoadPlace',s+'\nreturn {proposeStaticMotionReanchorMigration,describeStaticMotionActivation,createStaticMotionReanchorOwner,staticMotionReanchorAuthority,formalMotionTopologyV2}')( ()=>false,()=>null);
const guard=f.actual.find(x=>x.name.endsWith('guard')),apply=f.actual.find(x=>x.name.endsWith('apply'));
const src=readFileSync(new URL('../../development/society/world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8').replace(/^\s*--.*$/gm,'').replace(/CREATE TRIGGER world63_formal_motion_guard[\s\S]*?(?=CREATE TRIGGER world63_formal_motion_apply)/,guard.sql+';\n');
const offsets=[...src.matchAll(/^CREATE (?:TABLE|TRIGGER|INDEX) /gm)].map(x=>x.index),schema=offsets.map((x,i)=>src.slice(x,offsets[i+1]??src.length).trim());
const ep='national-initial-world.formal.v2',at=1000000000000,world=at+100000,uid='fixture-player',cid='fixture-cid',stat=H('b'),version=3,owner=api.staticMotionReanchorAuthority;
const options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('isolated')}}",d1Databases:{DB:'r797-actual-guard-test'}};
 const tables=['CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,PRIMARY KEY(kind,entity_id))','CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT,generation INTEGER,current_json TEXT)','CREATE TABLE society_pop_events(epoch_id TEXT,epoch_at INTEGER,request_id TEXT,ordinal INTEGER,cid TEXT)','CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT,epoch_id TEXT,epoch_at INTEGER,range_plan_hash TEXT,allocation_hash TEXT)','CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT)','CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT)','CREATE TABLE society_pop_append_tranche_scope(tranche_id TEXT,epoch_id TEXT,epoch_at INTEGER,c38_manifest_id TEXT,old_range_plan_hash TEXT,old_allocation_hash TEXT)','CREATE TABLE society_pop_append_tranche_activations(tranche_id TEXT,approval_id TEXT,epoch_id TEXT,epoch_at INTEGER)','CREATE TABLE society_pop_append_tranche_approvals(approval_id TEXT,tranche_id TEXT)','CREATE TABLE society_pop_append_tranche_shards(tranche_id TEXT,ordinal_first INTEGER,ordinal_last INTEGER,bitmap_blob BLOB)','CREATE TABLE society_pop_append_tranche_revocations(approval_id TEXT)'];
test('Exact production R797 guard: append bitmap, atomic directional proof, stale rejection, zero-displacement reanchor and immutable rollback',{timeout:120000},async t=>{
 const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);t.after(()=>mf.dispose());const db=await mf.getD1Database('DB'),env={XILE_DB:db},run=(q,...a)=>db.prepare(q).bind(...a).run(),first=(q,...a)=>db.prepare(q).bind(...a).first(),count=async()=> (await first('SELECT count(*) n FROM world63_formal_motion_receipts')).n;
 await db.batch([...tables,...schema].map(x=>db.prepare(x)));
 const g=(await first("SELECT sql FROM sqlite_schema WHERE name='world63_formal_motion_guard'")).sql,a=(await first("SELECT sql FROM sqlite_schema WHERE name='world63_formal_motion_apply'")).sql;
 assert.equal(hash(g),guard.sha);assert.equal(hash(a),apply.sha);
 await run('INSERT INTO society_world VALUES(1,?,?)',version,JSON.stringify({format:2,now:world}));await run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',ep,'initial-national-world',0,2,at);
 await run('INSERT INTO users VALUES(?)',uid);await run('INSERT INTO society_entities VALUES(?,?,?)','people',uid,JSON.stringify({cid,generation:1}));
 await run('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?,?,?)','fixture-manifest',ep,at,H('c'),H('d'));
 await run('INSERT INTO society_pop_generated_ranges VALUES(?,?,?)',ep,at,'[[1,1]]');
 await run('INSERT INTO society_pop_append_tranche_scope VALUES(?,?,?,?,?,?)','t',ep,at,'fixture-manifest',H('c'),H('d'));
 await run('INSERT INTO society_pop_append_tranche_activations VALUES(?,?,?,?)','t','a',ep,at);
 await run('INSERT INTO society_pop_append_tranche_approvals VALUES(?,?)','a','t');
 await run("INSERT INTO society_pop_append_tranche_shards VALUES('t',2,9,X'55')"); // bits 0,2,4,6
 const topo=await api.formalMotionTopologyV2({staticMapRevision:stat,epochId:ep,epochAt:at}),legacy=topo.legacyTopologyHash,newHash=topo.topologyHash;
 const insert="INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)";
 const go=({key=uid,kind='player',C=cid,id,seq=-1,op='verified-arrival-anchor',p=[100,100],to=p,source='fixture',real=Date.now(),h=legacy})=>run(insert,ep,at,kind,key,C,1,id,seq,op,version,world,real,h,...p,...to,source,H('a'));
 const npc=(ordinal,tag,h=legacy)=>go({kind:'generated-npc',key:String(ordinal),C:'fixture-npc-'+ordinal,id:tag,op:'generated-scene-anchor',h});
 await go({id:'player-anchor',real:Date.now()-10000});await npc(1,'canonical');await npc(2,'append-positive-before');
 let n=await count();await assert.rejects(npc(3,'append-bit-off-before'));assert.equal(await count(),n);
 const head=()=>first("SELECT * FROM world63_formal_motion_heads WHERE subject_kind='player' AND subject_key=?",uid);
 async function direction(tag,h=legacy){
  let z=await head(),p=[z.x,z.y],r=Math.max(Date.now()-1000,z.real_ms+1),st=r-900,ft=r-100;
  const source='direction-intent-v1:east:'+st+':'+ft+':800:10';
  await go({id:'direction-atomic-hold:'+tag,seq:z.seq,op:'hold',p,source,real:r,h});z=await head();n=await count();
  await assert.rejects(go({id:'wrong-atomic-'+tag,seq:z.seq,op:'walk',p,to:[p[0]+9,p[1]],source,real:r,h}));assert.equal(await count(),n);
  await go({id:'proper-atomic-'+tag,seq:z.seq,op:'walk',p,to:[p[0]+8,p[1]],source,real:r,h});
  const a=await head();assert.equal(a.x,p[0]+8);assert.equal(a.real_ms,r);
 }
 await direction('before');
 const migration=await api.proposeStaticMotionReanchorMigration(g,a,{verifiedGuardSHA256:guard.sha,verifiedApplySHA256:apply.sha});
 assert.equal(hash(JSON.stringify(migration.statements)),f.expected.ddlSHA);assert.equal(hash(JSON.stringify(migration.rollbackBeforeActivationOnly)),f.expected.inverseSHA);
 assert.equal(migration.statements.length,13);assert.equal(migration.rollbackBeforeActivationOnly.length,9);
 await db.batch(migration.statements.map(x=>db.prepare(x)));
 assert.equal(hash((await first("SELECT sql FROM sqlite_schema WHERE name='world63_formal_motion_guard'")).sql),f.expected.guardSHA);
 assert.equal(hash((await first("SELECT sql FROM sqlite_schema WHERE name='world63_formal_motion_apply'")).sql),f.expected.applySHA);
 await npc(4,'append-positive-prepared');n=await count();await assert.rejects(npc(5,'append-bit-off-prepared'));assert.equal(await count(),n);
 await direction('prepared');
 // Before-marker precise inverse remains possible without removing history.
 await db.batch(migration.rollbackBeforeActivationOnly.map(x=>db.prepare(x)));
 assert.equal(hash((await first("SELECT sql FROM sqlite_schema WHERE name='world63_formal_motion_guard'")).sql),guard.sha);
 assert.equal(hash((await first("SELECT sql FROM sqlite_schema WHERE name='world63_formal_motion_apply'")).sql),apply.sha);
 await db.batch(migration.statements.map(x=>db.prepare(x)));
 const map={at:()=>({network:{}})},context=()=>({source:'formal-motion-context-v2',uid,actorCid:cid,actorGeneration:1,epochId:ep,epochAt:at,worldVersion:version,processedMs:world,worldMs:world,nowMs:Date.now(),clockRunning:true,staticMapRevision:stat,topologyHash:newHash,map});
 const activate=await api.describeStaticMotionActivation(env,context(),{revision:1,priorTopologyHash:legacy,verifiedReleaseProof:H('e')},owner);assert.ok(activate);
 await run(activate.sql,...activate.bind);
 let prior=await head(),preCount=await count(),p=[prior.x,prior.y];
 await assert.rejects(go({id:'old-worker-hold-rejected',seq:prior.seq,op:'hold',p,real:Math.max(Date.now(),prior.real_ms+1),h:legacy}));
 await assert.rejects(go({id:'fake-new-marker',seq:prior.seq,op:'hold',p,real:Math.max(Date.now(),prior.real_ms+1),source:'static-reanchor-v2:fake-new-marker',h:newHash}));
 assert.equal(await count(),preCount);assert.deepEqual(await head(),prior);
 const runner=api.createStaticMotionReanchorOwner({enabled:true,staticMapRevision:stat,readCurrentContext:async()=>context()});
 // The legitimate owner must wait until the server real timestamp is later
 // than the last recorded hold/walk. No clock or stored position mutation.
 if(Date.now()<=prior.real_ms)await new Promise(r=>setTimeout(r,prior.real_ms-Date.now()+4));
 const r=await runner.reanchor(env,uid,{expectedSeq:prior.seq,requestId:'approved-reanchor'},owner);assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.actualPositionChanged,false);assert.equal(await count(),preCount+1);const after=await head();assert.equal(after.x,prior.x);assert.equal(after.y,prior.y);assert.equal(after.topology_hash,newHash);assert.equal(after.seq,prior.seq+1);
 const replay=await runner.reanchor(env,uid,{expectedSeq:prior.seq,requestId:'approved-reanchor'},owner);assert.equal(replay.ok,true,JSON.stringify(replay));assert.equal(replay.replayed,true);assert.equal(await count(),preCount+1);
 // Active new topology retains actual append and atomic direction fences.
 await npc(6,'append-positive-current',newHash);n=await count();await assert.rejects(npc(7,'append-bit-off-current',newHash));assert.equal(await count(),n);
 await run('INSERT INTO society_pop_append_tranche_revocations VALUES(?)','a');n=await count();await assert.rejects(npc(8,'revoked-append-current',newHash));assert.equal(await count(),n);
 await direction('current',newHash);
 const preserved=await first("SELECT count(*) n FROM world63_formal_motion_receipts WHERE subject_kind='generated-npc' AND topology_hash=?",legacy);assert.equal(preserved.n,3);
 assert.equal((await first("SELECT count(*) n FROM world63_formal_motion_static_reanchor_intent_v1")).n,1);
 t.diagnostic(JSON.stringify({actualProductionGuard:guard.sha,ddlSHA:f.expected.ddlSHA,inverseSHA:f.expected.inverseSHA,newGuard:f.expected.guardSHA,newApply:f.expected.applySHA,ordinaryPreserved:true,appendBitmapAndRevocation:true,directionAtomic:true,reanchorOnce:true,staleRejected:true,productionWrites:0}));
});

test('Generated activation/failed-deployment rollback CAS on actual R797 schema rejects same-frame head drift, appends only revision1 then revision2',{timeout:120000},async t=>{
 const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions({...options,d1Databases:{DB:'r797-marker-cas'}}):{...options,d1Databases:{DB:'r797-marker-cas'}});t.after(()=>mf.dispose());const db=await mf.getD1Database('DB'),run=(q,...a)=>db.prepare(q).bind(...a).run(),first=(q,...a)=>db.prepare(q).bind(...a).first(),all=async(q,...a)=>(await db.prepare(q).bind(...a).all()).results;
 await db.batch([...tables,...schema].map(x=>db.prepare(x)));
 await run('INSERT INTO society_world VALUES(1,?,?)',version,JSON.stringify({format:2,now:world}));await run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',ep,'initial-national-world',0,2,at);
 await run('INSERT INTO users VALUES(?)',uid);await run('INSERT INTO society_entities VALUES(?,?,?)','people',uid,JSON.stringify({cid,generation:1}));
 await run('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?,?,?)','fixture-manifest',ep,at,H('c'),H('d'));await run('INSERT INTO society_pop_generated_ranges VALUES(?,?,?)',ep,at,'[[1,1]]');
 const newStatic='39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c',oldStatic='a02a62d0f473275e79e419c174964cffbde1b755cc30ab21e37b527dff2b7b1a';
 const newer=await api.formalMotionTopologyV2({staticMapRevision:newStatic,epochId:ep,epochAt:at}),older=await api.formalMotionTopologyV2({staticMapRevision:oldStatic,epochId:ep,epochAt:at}),legacy=newer.legacyTopologyHash;
 const ins="INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",m1='6618405bdd442d52d2c603ded4608a3f43f6de93c52705c46d3ac812ddd834b0',m2=H('b');
 const r=Date.now()-5000;await run(ins,ep,at,'player',uid,cid,1,'fixture-anchor',-1,'verified-arrival-anchor',version,world,r,legacy,100,100,100,100,'fixture',H('a'));
 await run(ins,ep,at,'generated-npc','1','fixture-npc',1,'fixture-npc-anchor',-1,'generated-scene-anchor',version,world,r,legacy,102,102,102,102,'fixture',H('a'));
 const migration=await api.proposeStaticMotionReanchorMigration(guard.sql,apply.sql,{verifiedGuardSHA256:guard.sha,verifiedApplySHA256:apply.sha});await db.batch(migration.statements.map(x=>db.prepare(x)));
 const {A,B}=JSON.parse(readFileSync(new URL('./world63-static-motion-marker-cas-r797-fixture.json',import.meta.url),'utf8')),bound=[uid,cid,1,'1'],snapshot=()=>first(A.snapshot,...bound);
 const before=await snapshot();assert.equal(before.headCount,2);assert.ok(JSON.parse(before.headRows).every(x=>x.priorMatched===1&&x.originalScopeMatched===1));
 // Head moves legally under legacy while world frame does not change.
 await run(ins,ep,at,'player',uid,cid,1,'fixture-hold',0,'hold',version,world,r+100,legacy,100,100,100,100,'fixture',H('a'));
 const args=(g,stat,target,prior,proof)=>[...bound,stat,target,prior,proof,g.version,g.processedMs,g.epochId,g.epochAt,g.works,g.worksType,g.development,g.developmentType,g.fronts,g.headRows];
 assert.equal((await all(A.markerSql,...args(before,newStatic,newer.topologyHash,legacy,m1))).length,0);
 assert.equal((await first('SELECT count(*) n FROM world63_formal_motion_static_revision_v1')).n,0);
 const fresh=await snapshot();assert.equal(fresh.version,before.version);assert.notEqual(fresh.headRows,before.headRows);
 const inserted=await all(A.markerSql,...args(fresh,newStatic,newer.topologyHash,legacy,m1));assert.deepEqual(inserted,[{revision:1}]);
 assert.equal((await all(A.markerSql,...args(fresh,newStatic,newer.topologyHash,legacy,m1))).length,0);
 // No target deployment or intent occurred. Keep history and change marker
 // chain to old static v2 digest, never drop a marker or enter old v1 mode.
 const rollbackArgs=[...args(fresh,oldStatic,older.topologyHash,newer.topologyHash,m2),newStatic,newer.topologyHash,legacy,m1];
 assert.deepEqual(await all(B.markerSql,...rollbackArgs),[{revision:2}]);
 assert.equal((await all(B.markerSql,...rollbackArgs)).length,0);
 assert.deepEqual(await all('SELECT revision,static_map_revision,topology_hash FROM world63_formal_motion_static_revision_v1 ORDER BY revision'),[{revision:1,static_map_revision:newStatic,topology_hash:newer.topologyHash},{revision:2,static_map_revision:oldStatic,topology_hash:older.topologyHash}]);
 assert.equal((await first('SELECT count(*) n FROM world63_formal_motion_receipts')).n,3);
 assert.equal((await first('SELECT count(*) n FROM world63_formal_motion_static_reanchor_intent_v1')).n,0);
 t.diagnostic('Exact generated CAS: same-frame head drift no write; initial marker once; guarded rollback revision2 once; historical receipts unchanged. productionWrites=0');
});