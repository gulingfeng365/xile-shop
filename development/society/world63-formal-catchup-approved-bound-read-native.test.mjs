import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
import {formalApprovedCatchupBoundBytes,readFormalApprovedCatchupBound} from './world63-formal-catchup-approved-bound-read.mjs';
const EPOCH='national-initial-world.formal.v2',AT=1802479753842,from=1804752000000,to=1804766400000,version=5165,hex=x=>Buffer.from(x).toString('hex'),H=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('native D1 signed manual ceiling and compatible durable deterministic tick read only, rejects missing/expired/tampered/cron',async()=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:'export default {fetch(){return new Response("fixture")}}',d1Databases:{DB:'fixture'}});try{
 const db=await mf.getD1Database('DB'),run=(s,...a)=>db.prepare(s).bind(...a).run(),get=(s,...a)=>db.prepare(s).bind(...a).first();
 await run('CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)');await run('CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id))');
 await run('INSERT INTO society_world VALUES(1,?,?)',version,JSON.stringify({format:2,now:to,tick:Math.floor(to/14400000)}));
 await run("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)",EPOCH,AT);await run("INSERT INTO society_receipts VALUES('synthetic','previous','tick',0,?,?)",version-1,from);
 const n=Date.now(),scope={domain:'formal-world-idle-catchup-v1',approvalId:'synthetic-only',epochId:EPOCH,epochAt:AT,issuedRealMs:n-1000,expiresRealMs:n+10000,throughWorldMs:to,allowScheduled:false};
 const kp=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),key=hex(await crypto.subtle.exportKey('raw',kp.publicKey)),sign=async s=>JSON.stringify({scope:s,signature:hex(await crypto.subtle.sign('Ed25519',kp.privateKey,formalApprovedCatchupBoundBytes(s)))});
 const env={SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_FORMAL_CATCHUP_MODE:'owner-approved-formal-world-catchup-v1',WORLD63_FORMAL_CATCHUP_SCOPE:await sign(scope),WORLD63_FORMAL_CATCHUP_OWNER_KEY:key,XILE_DB:db};
 const verify=()=>readFormalApprovedCatchupBound(env,{now:()=>n});assert.equal((await verify()).receiptConfirmed,false);
 const id='formal-idle-catchup:'+H([EPOCH,AT,version-1,from,to]);await run("INSERT INTO society_receipts VALUES('',?,'tick',0,?,?)",id,version,to);
 const before=(await get('SELECT count(*) n FROM society_receipts')).n,valid=await verify();assert.ok(valid.ok,JSON.stringify(valid));assert.equal(valid.source,'formal-approved-catchup-bound-v1');assert.equal(valid.verifiedSignedScope,true);assert.equal(valid.allowScheduled,false);assert.equal(valid.receiptConfirmed,true);assert.equal(valid.settledThroughWorldMs,to);assert.equal(valid.settledWorldVersion,version);assert.equal(valid.processedWorldMs,to);assert.equal(valid.receipt,id);assert.equal(valid.exactApprovalLink,false);assert.equal(valid.worldClockWrites,0);
 env.WORLD63_FORMAL_CATCHUP_MODE='owner-approved-formal-world-catchup-scheduled-v1';assert.equal((await verify()).ok,false);env.WORLD63_FORMAL_CATCHUP_MODE='owner-approved-formal-world-catchup-v1';
 env.WORLD63_FORMAL_CATCHUP_SCOPE=await sign({...scope,allowScheduled:true});assert.equal((await verify()).ok,false);
 env.WORLD63_FORMAL_CATCHUP_SCOPE=await sign({...scope,expiresRealMs:n});assert.equal((await verify()).ok,false);
 env.WORLD63_FORMAL_CATCHUP_SCOPE=await sign({...scope,throughWorldMs:to-1});assert.equal((await verify()).ok,false);
 const good=await sign(scope),bad=JSON.parse(good);bad.signature='a'.repeat(128);env.WORLD63_FORMAL_CATCHUP_SCOPE=JSON.stringify(bad);assert.equal((await verify()).ok,false);env.WORLD63_FORMAL_CATCHUP_SCOPE=good;
 env.WORLD63_FORMAL_CATCHUP_OWNER_KEY='f'.repeat(64);assert.equal((await verify()).ok,false);env.WORLD63_FORMAL_CATCHUP_OWNER_KEY=key;
 await run("UPDATE society_receipts SET request_id=? WHERE request_id=?",'formal-idle-catchup:'+'a'.repeat(64),id);assert.equal((await verify()).code,'deterministic-catchup-receipt-mismatch');await run("UPDATE society_receipts SET request_id=? WHERE request_id=?",id,'formal-idle-catchup:'+'a'.repeat(64));
 await run("INSERT INTO society_receipts VALUES('synthetic','ambiguous','tick',0,?,?)",version-1,from+1);assert.equal((await verify()).ok,false);await run("DELETE FROM society_receipts WHERE request_id='ambiguous'");
 await run('UPDATE society_world SET body=?',JSON.stringify({format:2,now:to-1,tick:Math.floor((to-1)/14400000)}));assert.equal((await verify()).ok,false);await run('UPDATE society_world SET body=?',JSON.stringify({format:2,now:to,tick:Math.floor(to/14400000)}));
 assert.equal((await verify()).ok,true);assert.equal((await get('SELECT count(*) n FROM society_receipts')).n,before);
 }finally{await mf.dispose()}
});
