// Offline: actual standalone gateway/private Worker/DO class + two SQLite DBs.
// Only Cloudflare transport and DO local storage are emulated.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {shore} from './world63-isolated-shore-scene.mjs';
import {operatorEvent,shoreOperatorInnerPath} from './world63-isolated-shore-operator.mjs';
import gateway from './world63-isolated-gateway-entry.mjs';
const hooks=registerHooks({resolve(specifier,context,next){
 if(specifier==='cloudflare:workers')return {url:'data:text/javascript,export class DurableObject {}',shortCircuit:true};
 return next(specifier,context)
}});
const {default:worker,World63ExclusiveIsolatedMotionOwner:PrivateOwner}=await import('./world63-independent-clock-isolated-entry.mjs');
hooks.deregister();
const hex=b=>Array.from(b,n=>n.toString(16).padStart(2,'0')).join('');
const token=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const digest=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
const pause=ms=>new Promise(r=>setTimeout(r,ms)),ms=1802480205842;
test('explicit scoped one-shot capability through real isolated gateways and private RPC',async t=>{
 const db=new DatabaseSync(':memory:'),reg=new DatabaseSync(':memory:');t.after(()=>{db.close();reg.close()});
 const config={...shore,worldMs:ms,revision:3,createdAt:'2026-12-23T00:00:00Z'},seed=await buildIsolatedBootstrap(config);
 db.exec(seed.simulation);reg.exec(seed.registry);
 for(const name of ['world63-isolated-independent-clock','world63-isolated-shore-scene'])
  db.exec(readFileSync(new URL(name+'.sql',import.meta.url),'utf8'));
 const base=fixtureDB(db);let delay=true;
 const sim={prepare(q){const s=base.prepare(q);return !q.includes('INSERT INTO isolated_qa_shore_start SELECT')?s:{bind(...args){
  return {first:async()=>{if(delay)await pause(130);return s.bind(...args).first()}}
 }}},batch:r=>base.batch(r)};
 const capability=token(),origin='https://example.test',minute=new Date(Math.floor(Date.now()/60000)*60000).toISOString();
 const common={WORLD63_ISOLATED_SCENE_DOMAIN:shore.domain,WORLD63_ISOLATED_SHORE_ONCE:'owner-approved-shore-v1',
  WORLD63_ISOLATED_SHORE_ACTIVATE:'operator-single-use-v1',WORLD63_ISOLATED_SHORE_ACTIVATION_SHA256:await digest(capability),
  WORLD63_ISOLATED_SHORE_START_UTC:minute,WORLD63_ISOLATED_SCOPE_KEY:token()};
 const raw={...common,WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim,
  WORLD63_ISOLATED_SCENE_DB:fixtureDB(reg),WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',
  WORLD63_ISOLATED_LAKE_ROLLOUT:'independent-d1-lake-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:ms+6000,motionMs:100,serverMs:Date.now(),paused:false,rate:1.5,revision:3})},
  WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1',WORLD63_ISOLATED_SHORE_SCENE:'lake-20261225-v1'};
 const start=Date.parse(minute);
 for(const now of [NaN,Infinity,String(start),start+.5,start-1,start+300001])
  assert.equal(operatorEvent(raw,now),null);
 assert.equal(operatorEvent({...raw,WORLD63_ISOLATED_SHORE_START_UTC:[minute]},start),null);
 assert.equal(operatorEvent(raw,start+300000)?.scheduledTime,start);
 await assert.rejects(worker.scheduled(operatorEvent(raw,start),raw),/shore-scheduled-disabled-during-operator-activation/);
 const kv=new Map(),objects=new Map();let calls=0,serial=Promise.resolve();
 const storage={async transaction(task){
  const job=serial.then(()=>task({get:k=>kv.get(k),put:(k,v)=>kv.set(k,v)}));serial=job.catch(()=>{});return job
 }};
 raw.WORLD63_EXCLUSIVE_OWNER={idFromName:name=>({toString:()=>name}),get:(id,opts)=>{
  assert.equal(id.toString(),'apricot-north-exclusive-lake-qa-v1');assert.equal(opts.locationHint,'apac');
  // Fresh instance env on config rotation; durable local one-use marker persists.
  if(!objects.has(id.toString()))objects.set(id.toString(),new PrivateOwner({id,storage},raw));
  return objects.get(id.toString())
 }};
 const outer={...common,WORLD63_ISOLATED_GATEWAY_ROLLOUT:'owner-approved-v1',WORLD63_ISOLATED_LOGIN_ROLLOUT:'operator-approved-v1',
  WORLD63_ISOLATED_GATEWAY_ORIGIN:origin,WORLD63_GATEWAY_ISOLATED_DB:sim,
  WORLD63_ISOLATED_MOTION:{fetch:req=>{calls++;return worker.fetch(req,raw)}}};
 const path='/api/world/world63/isolated-motion-v1/operator-shore-start';
 const post=(auth=capability,mods={},env=outer)=>gateway.fetch(new Request(origin+path,{
  method:'POST',headers:{authorization:'Bearer '+auth},...mods}),env);
 const foot=()=>db.prepare('SELECT * FROM world63_bus_motion').get();
 const birth=db.prepare('SELECT * FROM world63_birth_motion_origin').get();
 assert.equal((await post(token())).status,404);
 assert.equal((await post(capability,{headers:{}})).status,404);
 assert.equal((await post(capability,{headers:{authorization:'Bearer '+capability,cookie:'ordinary=1'}})).status,404);
 assert.equal((await post(capability,{body:'{"x":0}'})).status,404);
 assert.equal((await post(capability,{}, {...outer,WORLD63_ISOLATED_SHORE_ACTIVATE:''})).status,404);
 assert.equal((await post(capability,{}, {...outer,WORLD63_ISOLATED_SHORE_START_UTC:new Date(start-6*60000).toISOString()})).status,404);
 assert.equal((await post(capability,{}, {...outer,XILE_DB:sim})).status,404);
 assert.equal((await worker.fetch(new Request('https://isolated-motion.internal'+shoreOperatorInnerPath,{method:'POST',
  headers:{authorization:'Bearer '+capability}}),raw)).status,404);
 assert.equal(calls,0);assert.equal(kv.size,0);assert.equal(foot(),undefined);
 // Valid credential consumes exactly once even if writer misses its fence.
 const delayed=await post();assert.equal(delayed.status,409);assert.equal(kv.size,1);assert.equal(foot(),undefined);
 assert.equal((await post()).status,409);assert.equal(kv.size,1);assert.equal(foot(),undefined);
 // Only a newly approved capability with independently configured digest
 // permits another attempt. This is configuration, never a public issuance.
 const next=token(),nextDigest=await digest(next);
 raw.WORLD63_ISOLATED_SHORE_ACTIVATION_SHA256=nextDigest;outer.WORLD63_ISOLATED_SHORE_ACTIVATION_SHA256=nextDigest;
 objects.clear();delay=false;
 const [a,b]=await Promise.all([post(next),post(next)]);
 assert.deepEqual([a.status,b.status].sort(),[200,409]);assert.equal(kv.size,2);
 assert.equal((await post(next)).status,409);assert.equal((await post(capability)).status,404);
 assert.deepEqual(db.prepare('SELECT * FROM world63_birth_motion_origin').get(),birth);
 const r=db.prepare('SELECT provenance,committed_wall-sampled_wall AS elapsed FROM isolated_qa_shore_start').get();
 assert.equal(r.provenance,shore.kind);assert.ok(r.elapsed>=0&&r.elapsed<=100);
 assert.deepEqual([foot().x,foot().y,foot().seq],[7844340,8347984,0]);
 assert.equal(db.prepare('SELECT count(*) AS c FROM sessions').get().c,0);
 assert.equal(db.prepare('SELECT balance FROM users').get().balance,0);
 t.diagnostic(JSON.stringify({consumed:kv.size,elapsed:r.elapsed,position:[foot().x,foot().y],sessionCount:0}))
});
