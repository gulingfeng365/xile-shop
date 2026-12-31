import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {readFileSync} from 'node:fs';import {create} from './model.mjs';import {writeState,readState} from './storage.mjs';import {newBlankPlayer} from './player-shape.mjs';import {createFormalWorldCatchupRuntime,formalWorldScheduledCatchupMode,formalCatchupApprovalBytes} from './world63-formal-world-catchup.mjs';import {createFormalCatchupContinuation} from './world63-formal-catchup-continuation.mjs';import {shiftMs as period} from '../../site/city2d-jobs.js';
const E='national-initial-world.formal.v2',epochAt=1802479753842,initial=(Math.floor(epochAt/period)+1)*period+1000,target=initial+period*3+650000,load=p=>readFileSync(new URL(p,import.meta.url),'utf8'),hex=x=>Buffer.from(x).toString('hex');
test('native Workerd D1: bounded signed normal steps, pause/expiry, restart, lost ack, no financial changes',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:'export default {fetch(){return new Response("fixture")}}',d1Databases:{DB:'fixture'}});
 try{
 const db=await mf.getD1Database('DB'),P=(s,...a)=>db.prepare(s).bind(...a),run=(s,...a)=>P(s,...a).run(),get=(s,...a)=>P(s,...a).first();
 const statements=load('../../database/migrations/city2d-society.sql').replace(/^--.*$/gm,'').match(/CREATE [\s\S]*?;(?:\s*END;)?(?=\s*CREATE|\s*$)/g);
 await run('CREATE TABLE users(id TEXT PRIMARY KEY)');await run('CREATE TABLE bank_accounts(user_id TEXT UNIQUE,deposit INTEGER,frozen INTEGER,npc_principal_key TEXT UNIQUE)');await db.batch(statements.map(x=>P(x.trim())));
 await run('CREATE TABLE society_npc_economic_principals(principal_key TEXT PRIMARY KEY,actor_revision INTEGER,actor_json TEXT)');await run("INSERT INTO users VALUES('old-player')");await run("INSERT INTO bank_accounts VALUES('old-player',100,0,NULL)");await run("INSERT INTO society_npc_economic_principals VALUES('npc-economy:synthetic',0,'{}')");await run("INSERT INTO bank_accounts VALUES(NULL,0,0,'npc-economy:synthetic')");
 const state=create(initial);assert.ok(state.firms.length>=63*12);state.people['old-player']={...newBlankPlayer(),cid:'fixture-old-player',generation:1};await run("INSERT INTO society_world VALUES(1,1,?)",JSON.stringify({format:2,now:initial,tick:Math.floor(initial/period)}));await db.batch([P("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)",E,epochAt),...writeState(db,state,2)]);
 let c={protocol:'world63-dual-phase-v1',motionMs:1000,worldMs:target,revision:3,paused:false,rate:1.5},wall=Date.now(),scope={domain:'formal-world-idle-catchup-v1',approvalId:'synthetic-isolated-only',epochId:E,epochAt,issuedRealMs:wall-1000,expiresRealMs:wall+3600000,throughWorldMs:target,allowScheduled:true};
 const kp=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),signed=async s=>JSON.stringify({scope:s,signature:hex(await crypto.subtle.sign('Ed25519',kp.privateKey,formalCatchupApprovalBytes(s)))});
 const env={SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB:db,XILE_OWNER_UID:'fixture-owner',WORLD63_FORMAL_CATCHUP_MODE:formalWorldScheduledCatchupMode,WORLD63_FORMAL_CATCHUP_OWNER_KEY:hex(await crypto.subtle.exportKey('raw',kp.publicKey)),WORLD63_FORMAL_CATCHUP_SCOPE:await signed(scope)};
 const rt=createFormalWorldCatchupRuntime({authorize:async()=>env.XILE_OWNER_UID,readClock:async()=>c}),ticks=()=>get("SELECT count(*) n FROM society_receipts WHERE actor='' AND command='tick'"),bank=async()=> (await db.prepare('SELECT user_id,deposit,frozen,npc_principal_key FROM bank_accounts ORDER BY deposit').all()).results,originalBank=await bank();
 const loop=createFormalCatchupContinuation({runtime:rt,maxSteps:1});assert.equal(typeof loop.fetch,'undefined');assert.equal((await ticks()).n,0);
 const off=await loop.scheduled({...env,WORLD63_FORMAL_CATCHUP_MODE:'off'});assert.equal(off.ok,false);assert.equal((await ticks()).n,0);
 const expired={...scope,issuedRealMs:wall-2000,expiresRealMs:wall-1000};assert.equal((await loop.scheduled({...env,WORLD63_FORMAL_CATCHUP_SCOPE:await signed(expired)})).stop,'scope-required');assert.equal((await ticks()).n,0);
 c={...c,paused:true,rate:0};assert.equal((await loop.scheduled(env)).stop,'paused');assert.equal((await ticks()).n,0);c={...c,paused:false,rate:1.5};
 const first=await loop.scheduled(env);assert.equal(first.stop,'step-limit');assert.equal(first.confirmed,1);assert.equal((await ticks()).n,1);
 // New isolate-like runtime: durable D1 only, no in-memory cursor.
 const restart=createFormalCatchupContinuation({runtime:rt});
 const lost={prepare:x=>db.prepare(x),batch:async x=>{await db.batch(x);throw Error('synthetic lost acknowledgement')}};
 const recovered=await restart.scheduled({...env,XILE_DB:lost});assert.equal(recovered.stop,'replay-confirmed-stop');assert.equal(recovered.attempts,1);assert.equal((await ticks()).n,2);
 const final=await restart.scheduled(env);assert.equal(final.stop,'ready');assert.equal(final.confirmed,2);assert.equal(final.last.processedWorldMs,target);assert.equal((await ticks()).n,4);
 assert.equal((await restart.scheduled(env)).confirmed,0);assert.equal((await ticks()).n,4);
 assert.deepEqual(await bank(),originalBank);assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE command='npc-wage' OR delta!=0")).n,0);
 assert.equal((await readState(db)).state.people['old-player'].cid,'fixture-old-player');
 t.diagnostic(JSON.stringify({actualWorkerdD1:true,actualOriginalSignedRuntime:true,steps:4,pausedNoWrites:true,expiredNoWrites:true,zeroCurrencyChanges:true,noHttpEntry:true,productionWrites:0}));
 }finally{await mf.dispose()}
});
test('bounded wrapper: concurrency, malformed/unknown result, budget and no repeat',async()=>{
 let calls=0,resolve;const loop=createFormalCatchupContinuation({runtime:{scheduled:async()=>{calls++;await new Promise(r=>resolve=r);throw Error('unknown')}}});
 const pending=loop.scheduled({});assert.equal((await loop.scheduled({})).stop,'instance-busy');resolve();assert.equal((await pending).stop,'unknown-result');assert.equal(calls,1);
 const malformed=createFormalCatchupContinuation({runtime:{scheduled:async()=>({ok:true,advanced:true,receiptConfirmed:true})}});assert.equal((await malformed.scheduled({})).stop,'unknown-result');
 const noOp=createFormalCatchupContinuation({runtime:{scheduled:async()=>({ok:true,advanced:false,clockWrites:0,writes:0,authorizesPay:false,code:'unrecognized'})}});assert.equal((await noOp.scheduled({})).stop,'unknown-noop');
 let n=0;const budget=createFormalCatchupContinuation({now:()=>n++*9000,runtime:{scheduled:async()=>step()}});
 assert.equal((await budget.scheduled({})).stop,'budget');
});
function step(i=0){
 const fromWorldMs=initial+60000*i,processedWorldMs=fromWorldMs+60000;
 return {ok:true,advanced:true,receiptConfirmed:true,source:'formal-committed-processed-clock-v1',
  receipt:'formal-idle-catchup:'+String(i).padStart(64,'0'),clockWrites:0,authorizesPay:false,
  fromWorldMs,stepWorldMs:processedWorldMs,stepVersion:i+3,processedWorldMs,authoritativeWorldMs:target,
  tick:Math.floor(processedWorldMs/period),maxActualEventWorldMs:processedWorldMs,periodBoundaries:0,
  lagMs:target-processedWorldMs,readyForActualActivities:false,paused:false,clockRevision:3,
  worldVersion:i+3,epochId:E,epochAt,replayed:false,writes:1};
}
test('invalid timer cannot latch the instance or allow another step',async()=>{
 for(const value of [NaN,Infinity,8]){
  let n=0,calls=0;
  const loop=createFormalCatchupContinuation({now:()=>n++?value:9,runtime:{scheduled:async()=>step(calls++)}});
  assert.equal((await loop.scheduled({})).stop,'invalid-timer');assert.equal(calls,1);
 }
 let thrown=false;
 const loop=createFormalCatchupContinuation({maxSteps:1,now:()=>{if(!thrown){thrown=true;throw Error('timer')}return 0},runtime:{scheduled:async()=>step()}});
 assert.equal((await loop.scheduled({})).confirmed,0);
 assert.equal((await loop.scheduled({})).confirmed,1);
});
test('malformed, repeated or discontinuous results stop immediately',async()=>{
 const invalidPause={...step(),advanced:false,writes:0,code:'paused'};
 const pausedLoop=createFormalCatchupContinuation({runtime:{scheduled:async()=>invalidPause}});
 assert.equal((await pausedLoop.scheduled({})).stop,'unknown-noop');
 const ahead=step(1).processedWorldMs;
 for(const patch of [{processedWorldMs:ahead,maxActualEventWorldMs:ahead,lagMs:target-ahead},
  {stepWorldMs:initial+1},{periodBoundaries:1},{tick:0},{paused:true},{readyForActualActivities:undefined},{lagMs:-1},{stepWorldMs:target,processedWorldMs:target,lagMs:0,readyForActualActivities:true}]){
  const loop=createFormalCatchupContinuation({runtime:{scheduled:async()=>({...step(),...patch})}});
  const result=await loop.scheduled({});assert.equal(result.attempts,1);assert.equal(result.confirmed,0);
 }
 for(const patch of [{...step(3),stepVersion:5,worldVersion:5},{clockRevision:4},{receipt:step().receipt}]){
  let calls=0;
  const loop=createFormalCatchupContinuation({runtime:{scheduled:async()=>calls<2?step(calls++):{...step(2),...patch}}});
  const result=await loop.scheduled({});assert.equal(result.attempts,3);assert.equal(result.confirmed,2);
  assert.equal(result.stop,'non-monotonic-result');
 }
});
