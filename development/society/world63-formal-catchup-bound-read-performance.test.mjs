import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';import {performance} from 'node:perf_hooks';
import {formalApprovedCatchupBoundBytes,readFormalApprovedCatchupBound} from './world63-formal-catchup-approved-bound-read.mjs';
// Exact previously shipped #980 CTE, for measurement only.
const baselineSQL=`WITH epoch AS (
 SELECT request_id epochId,world_ms epochAt FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id='national-initial-world.formal.v2' AND version=2
), head AS (
 SELECT w.version worldVersion,json_extract(w.body,'$.now') processedWorldMs,json_extract(w.body,'$.tick') tick,e.epochId,e.epochAt FROM society_world w CROSS JOIN epoch e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2
), candidate AS (
 SELECT r.request_id receipt,r.version settledWorldVersion,r.world_ms settledThroughWorldMs,h.* FROM society_receipts r CROSS JOIN head h
 WHERE r.actor='' AND r.command='tick' AND r.delta=0 AND r.request_id LIKE 'formal-idle-catchup:%' AND length(r.request_id)=84 AND r.version>=3 AND r.version<=h.worldVersion AND r.world_ms>=h.epochAt AND r.world_ms<=h.processedWorldMs AND r.world_ms<=?
 ORDER BY r.version DESC LIMIT 1
)
SELECT c.*,(SELECT count(*) FROM society_receipts p WHERE p.version=c.settledWorldVersion-1) previousReceiptCount,
 (SELECT min(world_ms) FROM society_receipts p WHERE p.version=c.settledWorldVersion-1) previousMinWorldMs,
 (SELECT max(world_ms) FROM society_receipts p WHERE p.version=c.settledWorldVersion-1) previousMaxWorldMs
 FROM candidate c`;
const EPOCH='national-initial-world.formal.v2',AT=1802479753842,from=1804752000000,to=1804766400000,version=5165,hex=x=>Buffer.from(x).toString('hex'),H=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('native D1 official receipt table/index, equal prior proof and fewer rows read',{timeout:360000},async()=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE).href),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:'export default {fetch(){return new Response("fixture")}}',d1Databases:{DB:'fixture'}});try{
 const db=await mf.getD1Database('DB'),run=(s,...a)=>db.prepare(s).bind(...a).run(),get=(s,...a)=>db.prepare(s).bind(...a).first();
 await run('CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)');
 await run('CREATE TABLE society_receipts(actor TEXT NOT NULL,request_id TEXT NOT NULL,command TEXT NOT NULL,delta INTEGER NOT NULL,version INTEGER NOT NULL,world_ms INTEGER NOT NULL,PRIMARY KEY(actor,request_id))');
 await run('CREATE INDEX society_bank_history ON society_receipts(actor,version DESC) WHERE delta!=0');
 await run('INSERT INTO society_world VALUES(1,?,?)',version,JSON.stringify({format:2,now:to,tick:Math.floor(to/14400000)}));
 const insert='INSERT INTO society_receipts VALUES(?,?,?,?,?,?)';
 // Same production index shape. Entirely synthetic unrelated receipts make
 // unindexed predecessor scans visible without querying actual gameplay data.
 await run("WITH RECURSIVE seq(n) AS (VALUES(0) UNION ALL SELECT n+1 FROM seq WHERE n<4999) INSERT INTO society_receipts SELECT CASE WHEN n%20 THEN 'fixture-'||(n%17) ELSE '' END,'other-'||n,CASE WHEN n%20 THEN 'simulated' ELSE 'tick' END,CASE WHEN n%7=0 THEN 1 ELSE 0 END,n+3,?+n FROM seq",AT);
 await run("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)",EPOCH,AT);await run("INSERT INTO society_receipts VALUES('synthetic','previous','tick',0,?,?)",version-1,from);
 await run("INSERT INTO society_receipts VALUES('synthetic-other','same-predecessor','npc-wage',1,?,?)",version-1,from);
 const id='formal-idle-catchup:'+H([EPOCH,AT,version-1,from,to]);await run("INSERT INTO society_receipts VALUES('',?,'tick',0,?,?)",id,version,to);
 const n=Date.now(),scope={domain:'formal-world-idle-catchup-v1',approvalId:'synthetic-only',epochId:EPOCH,epochAt:AT,issuedRealMs:n-1000,expiresRealMs:n+60000,throughWorldMs:to,allowScheduled:false};
 const kp=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),key=hex(await crypto.subtle.exportKey('raw',kp.publicKey)),sign=async s=>JSON.stringify({scope:s,signature:hex(await crypto.subtle.sign('Ed25519',kp.privateKey,formalApprovedCatchupBoundBytes(s)))});
 let measured=null,query=null;
 const wrapped={prepare(sql){query=sql;const stmt=db.prepare(sql);let args=[];return {bind(...v){args=v;return this},async first(){const t=performance.now(),r=await stmt.bind(...args).all();measured={row:r.results[0],rowsRead:r.meta.rows_read,elapsedMs:performance.now()-t};return r.results[0]??null}}}};
 const env={SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_FORMAL_CATCHUP_MODE:'owner-approved-formal-world-catchup-v1',WORLD63_FORMAL_CATCHUP_SCOPE:await sign(scope),WORLD63_FORMAL_CATCHUP_OWNER_KEY:key,XILE_DB:wrapped};
 const verify=()=>readFormalApprovedCatchupBound(env,{now:()=>n});
 const base=await db.prepare(baselineSQL).bind(to).all(),valid=await verify();assert.ok(valid.ok,JSON.stringify(valid));assert.deepEqual(measured.row,base.results[0]);assert.equal(valid.receipt,id);assert.equal(valid.exactApprovalLink,false);
 const initial={baseline:base.meta.rows_read,optimized:measured.rowsRead};assert.ok(initial.optimized<initial.baseline,JSON.stringify(initial));
 const basePlan=(await db.prepare('EXPLAIN QUERY PLAN '+baselineSQL).bind(to).all()).results.map(x=>x.detail),newPlan=(await db.prepare('EXPLAIN QUERY PLAN '+query).bind(to).all()).results.map(x=>x.detail);
 // Different timestamp on previous global version must reject even if the row
 // isn't actor='' or zero delta. A newer malformed matching LIKE candidate
 // must fail closed, not silently select an older legitimate receipt.
 await run("INSERT INTO society_receipts VALUES('fixture-ambiguous','previous-other','npc-wage',1,?,?)",version-1,from+1);assert.equal((await verify()).ok,false);assert.deepEqual(measured.row,(await db.prepare(baselineSQL).bind(to).all()).results[0]);await run("DELETE FROM society_receipts WHERE actor='fixture-ambiguous'");
 await run("UPDATE society_world SET version=?",version+1);await run("INSERT INTO society_receipts VALUES('',?,'tick',0,?,?)",'FORMAL-IDLE-CATCHUP:'+'a'.repeat(64),version+1,to);assert.equal((await verify()).ok,false);assert.deepEqual(measured.row,(await db.prepare(baselineSQL).bind(to).all()).results[0]);await run("DELETE FROM society_receipts WHERE request_id=?", 'FORMAL-IDLE-CATCHUP:'+'a'.repeat(64));await run('UPDATE society_world SET version=?',version);
 env.WORLD63_FORMAL_CATCHUP_SCOPE=await sign({...scope,allowScheduled:true});assert.equal((await verify()).ok,false);env.WORLD63_FORMAL_CATCHUP_SCOPE=await sign({...scope,expiresRealMs:n});assert.equal((await verify()).ok,false);env.WORLD63_FORMAL_CATCHUP_SCOPE=await sign(scope);assert.equal((await verify()).ok,true);
 console.log(JSON.stringify({nativeD1:true,syntheticReceipts:5004,actualSchemaIndexShape:true,rowsRead:initial,reductionPct:Math.round((1-initial.optimized/initial.baseline)*100),basePlan,newPlan,identicalRows:true,ambiguousPredecessorDenied:true,newerMalformedCandidateDenied:true,productionWrites:0}));
 }finally{await mf.dispose()}
});
