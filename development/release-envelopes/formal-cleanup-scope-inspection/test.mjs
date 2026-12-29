import test from 'node:test';import assert from 'node:assert/strict';import {registerHooks} from 'node:module';import {readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import {DatabaseSync} from 'node:sqlite';import {createHash} from 'node:crypto';
import {composeOriginalCleanupInspection} from './compose.mjs';
process.env.CITY_NATIONAL='1';
const ownerURL=process.env.ENTRY_OWNER_SOURCE?pathToFileURL(process.env.ENTRY_OWNER_SOURCE):new URL('../../society/world63-formal-entry-employer-owner.mjs',import.meta.url),original=readFileSync(ownerURL,'utf8'),p=composeOriginalCleanupInspection(original);
assert.throws(()=>composeOriginalCleanupInspection(original+'\n'),/exact original/);assert.equal(p.writes,0);assert.equal(p.mayMount,false);
registerHooks({load(url,ctx,next){if(url===ownerURL.href)return {format:'module',source:p.source,shortCircuit:true};return next(url,ctx)}});
const {entryEmployerApprovalBytes,createProtectedFormalEntryEmployer,formalEntryEmployerPath}=await import(ownerURL.href);
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),hex=x=>Buffer.from(x).toString('hex');
test('actual original protected owner cleanup signature inspection with expired exact scope, no clock or writes',async()=>{
 const raw=new DatabaseSync(':memory:');try{
 raw.exec("CREATE TABLE world63_formal_entry_actor_decisions(scope_hash TEXT,epoch_id TEXT,epoch_at INT,ordinal INT,cid TEXT,generation INT,post_receipt TEXT);CREATE TABLE world63_formal_job_choice_receipts(epoch_id TEXT,epoch_at INT,ordinal INT,cid TEXT,generation INT,post_receipt TEXT,firm_key TEXT,role_key TEXT,site_id TEXT,outcome TEXT,shift_start INT,shift_end INT,wage_quote INT);");
 const db={prepare:s=>({bind:(...a)=>({first:async()=>raw.prepare(s).get(...a)})})};
 const kp=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),now=Date.now(),payload={domain:'world63-formal-npc-entry-employer-v1',approvalId:'fixture-old',epochId:'national-initial-world.formal.v2',epochAt:1802479753842,issuedRealMs:now-7200000,expiresRealMs:now-3600000,jobs:[{ordinal:46,firmKey:'402',shiftStart:1804741582031,shiftEnd:1804755982031,demandReceiptId:'fixture-demand',budgetMax:12}]};
 const sign=async payload=>{const signature=hex(await crypto.subtle.sign('Ed25519',kp.privateKey,entryEmployerApprovalBytes(payload)));return {payload,signature}};
 const cfg=await sign(payload),scopeHash=sha([Array.from(entryEmployerApprovalBytes(payload)),cfg.signature]),env={XILE_DB:db,WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_NPC_ENTRY_ACTIVE:'owner-cleanup-entry-v1',WORLD63_NPC_ENTRY_SCOPE:JSON.stringify(cfg),WORLD63_NPC_ENTRY_OWNER_KEY:hex(await crypto.subtle.exportKey('raw',kp.publicKey)),XILE_OWNER_UID:'fixture-owner'};
 raw.prepare('INSERT INTO world63_formal_entry_actor_decisions VALUES(?,?,?,?,?,?,?)').run(scopeHash,payload.epochId,payload.epochAt,46,'fixture-cid',1,'fixture-post');
 raw.prepare('INSERT INTO world63_formal_job_choice_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(payload.epochId,payload.epochAt,46,'fixture-cid',1,'fixture-post','402','base:0','district-33-6:1/base-0','candidate-selected',1804741582031,1804755982031,12);
 const api=createProtectedFormalEntryEmployer({authorize:async req=>req.headers.get('X-Test-Actor')});
 const call=async(op,overrides={},actor='fixture-owner')=>{const origin='https://xn--fjqs1p.shop',req=new Request(origin+formalEntryEmployerPath,{method:'POST',headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63','X-Test-Actor':actor},body:JSON.stringify({op})});const r=await api(req,{...env,...overrides});return [r.status,await r.json()]};
 let [status,r]=await call('inspect-close');assert.equal(status,200);assert.deepEqual(r,{ok:true,op:'inspect-close',scopeVerified:true,cohortSize:1,originalSingleBakeryScope:true,originalSourceMatched:true,authorizesClose:false,authorizesPay:false,attendanceConfirmed:false,writes:0});assert.ok(!JSON.stringify(r).includes('fixture-cid')&&!JSON.stringify(r).includes(cfg.signature)&&!JSON.stringify(r).includes(scopeHash));
 assert.equal((await call('inspect-close',{},'other'))[0],403);
 assert.equal((await call('inspect-close',{WORLD63_NPC_ENTRY_ACTIVE:'owner-approved-entry-v1'}))[0],403);
 assert.equal((await call('inspect-close',{WORLD63_NPC_ENTRY_SCOPE:JSON.stringify({...cfg,signature:'0'.repeat(128)})}))[0],403);
 const other=await sign({...payload,jobs:[payload.jobs[0],{...payload.jobs[0],ordinal:47,demandReceiptId:'other'}]});[status,r]=await call('inspect-close',{WORLD63_NPC_ENTRY_SCOPE:JSON.stringify(other)});assert.equal(status,200);assert.equal(r.originalSingleBakeryScope,false);assert.equal(r.originalSourceMatched,false);
 raw.exec("UPDATE world63_formal_entry_actor_decisions SET scope_hash='wrong'");[status,r]=await call('inspect-close');assert.equal(status,200);assert.equal(r.originalSingleBakeryScope,true);assert.equal(r.originalSourceMatched,false);
 assert.equal(raw.prepare('SELECT count(*) n FROM world63_formal_job_choice_receipts').get().n,1);
 assert.equal((await call('inspect'))[0],403);assert.equal((await call('run'))[0],403);
 }finally{raw.close()}
});
