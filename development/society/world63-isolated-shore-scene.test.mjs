import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {dispatchScheduledShore,isolatedOwnerStub} from './world63-isolated-shore-rpc.mjs';
// Load actual Worker class; only the Cloudflare base class and binding transport
// are emulated. Both D1 databases and all business code execute against SQLite.
const hooks=registerHooks({resolve(specifier,context,next){
 if(specifier==='cloudflare:workers')return {url:'data:text/javascript,export class DurableObject {}',shortCircuit:true};
 return next(specifier,context)
}});
const {default:worker,World63ExclusiveIsolatedMotionOwner:PrivateOwner}=await import('./world63-independent-clock-isolated-entry.mjs');
hooks.deregister();
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {IndependentLakeOwner} from './world63-independent-lake-owner.mjs';
import {independentIsolatedClockEnv} from './world63-isolated-independent-clock.mjs';
import {withIsolatedMotionGateway,withExclusiveIsolationProof} from './world63-isolated-motion-gateway.mjs';
import {shore,scheduledShoreStart,scheduledShoreAuthorized,shoreSchedule,isolatedOwnerName,withShoreProvenance} from './world63-isolated-shore-scene.mjs';
import {hash} from './worker.mjs';
const pause=ms=>new Promise(r=>setTimeout(r,ms)),ms=1802480205842;
test('fixed private scheduled start, same D1 wall, authenticated gateway swimming and nonfatal rescue',async t=>{
 const db=new DatabaseSync(':memory:'),reg=new DatabaseSync(':memory:');
 t.after(()=>{db.close();reg.close()}); const config={...shore,worldMs:ms,revision:3,createdAt:'2026-12-23T00:00:00Z'};
 const seed=await buildIsolatedBootstrap(config);db.exec(seed.simulation);reg.exec(seed.registry);
 for(const name of ['world63-isolated-independent-clock','world63-isolated-shore-scene'])
  db.exec(readFileSync(new URL(name+'.sql',import.meta.url),'utf8'));
 const rawdb=fixtureDB(db);let delay=false;
 const sim={prepare(q){const s=rawdb.prepare(q);
  return !q.includes('INSERT INTO isolated_qa_shore_start SELECT')?s:{bind(...args){
   return {first:async()=>{if(delay)await pause(130);return s.bind(...args).first()}}
  }}},batch:r=>rawdb.batch(r)};
 const minute=new Date(Math.floor(Date.now()/60000)*60000-60000).toISOString(),
  canonical=shoreSchedule(minute),event={scheduledTime:Date.parse(minute)+16000,
   cron:canonical.split(' ').map((x,i)=>i<4?x.padStart(2,'0'):x).join(' ')};
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim,
  WORLD63_ISOLATED_SCENE_DB:fixtureDB(reg),WORLD63_ISOLATED_SCENE_DOMAIN:shore.domain,
  WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',WORLD63_ISOLATED_LAKE_ROLLOUT:'independent-d1-lake-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:ms+6000,motionMs:100,serverMs:Date.now(),paused:false,rate:1.5,revision:3})},
  WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1',WORLD63_ISOLATED_SHORE_SCENE:'lake-20261225-v1',
  WORLD63_ISOLATED_SHORE_ONCE:'owner-approved-shore-v1',WORLD63_ISOLATED_SHORE_START_UTC:minute,
  WORLD63_ISOLATED_SCOPE_KEY:crypto.randomUUID()};
 // Cover a 16-second offset within the configured UTC minute and the five-minute bound.
 const start=Date.parse(minute);
 assert.equal(scheduledShoreAuthorized(event,raw,start+16000),true);
 assert.equal(scheduledShoreAuthorized(event,raw,start+300000),true);
 assert.equal(scheduledShoreAuthorized(event,raw,start+300001),false);
 assert.equal(scheduledShoreAuthorized(event,raw,start+15999),false);
 assert.equal(scheduledShoreAuthorized({...event,scheduledTime:start+60000},raw,start+60000),false);
 assert.equal(scheduledShoreAuthorized({...event,scheduledTime:start-1},raw,start+16000),false);
 assert.equal(scheduledShoreAuthorized({...event,scheduledTime:start+365*86400000},raw,start+365*86400000+16000),false);
 for(const cron of ['* * * * *',canonical.replace(/ \*$/,' ?'),canonical.replace(/ \*$/,' 1')])
  assert.equal(scheduledShoreAuthorized({...event,cron},raw,start+16000),false);
 for(const invalidNow of [NaN,Infinity,String(start+16000),start+16000.5])
  assert.equal(scheduledShoreAuthorized(event,raw,invalidNow),false);
 assert.equal(scheduledShoreAuthorized({...event,scheduledTime:start+59999},raw,start+59999),true);
 assert.equal(scheduledShoreAuthorized(event,{...raw,WORLD63_ISOLATED_SHORE_START_UTC:[minute]},start+16000),false);
 const targets=[],stubContexts=new Map();
 const namespace={idFromName:name=>({toString:()=>name}),get:(id,opts)=>{
  targets.push({name:id.toString(),opts});
  if(!stubContexts.has(id.toString()))stubContexts.set(id.toString(),new PrivateOwner({id},raw));
  return stubContexts.get(id.toString());
 }};
 raw.WORLD63_EXCLUSIVE_OWNER=namespace;
 const existing=()=>db.prepare('SELECT * FROM world63_birth_motion_origin').get(),birth=existing();
 const cursor=()=>db.prepare('SELECT * FROM world63_bus_motion').get();
 assert.equal(isolatedOwnerName(raw),'apricot-north-exclusive-lake-qa-v1');
 assert.equal(isolatedOwnerName({}),'apricot-north-exclusive-v1');
 assert.equal(isolatedOwnerName({...raw,WORLD63_ISOLATED_SHORE_SCENE:''}),null);
 assert.equal((await scheduledShoreStart({...event,cron:'* * * * *'},raw)).ok,false);
 assert.equal((await scheduledShoreStart(event,{...raw,XILE_DB:sim})).ok,false);
 db.prepare('UPDATE users SET balance=1').run();
 assert.equal((await scheduledShoreStart(event,raw)).ok,false);
 assert.equal(cursor(),undefined);db.exec('UPDATE users SET balance=0');
 delay=true;const late=await scheduledShoreStart(event,raw);
 assert.equal(late.code,'guarded-first-foot-not-committed',JSON.stringify(late));
 assert.equal(cursor(),undefined);delay=false;
 // In scheduled mode only cron dispatches. RPC accepts the signed exact event,
 // bound to its fixed instance. Public requests cannot trigger an admission.
 const badEvent={...event,scheduledTime:event.scheduledTime-60000};
 assert.equal((await dispatchScheduledShore(badEvent,raw)).code,'disabled-or-not-scheduled');
 assert.equal(targets.length,0);
 await assert.rejects(worker.scheduled(badEvent,raw),/shore-scheduled-gate:event-minute-mismatch/);
 assert.equal(targets.length,0);
 const stub=isolatedOwnerStub(raw);
 assert.deepEqual(targets.at(-1),{name:'apricot-north-exclusive-lake-qa-v1',opts:{locationHint:'apac'}});
 const old=new PrivateOwner({id:namespace.idFromName('apricot-north-exclusive-v1')},raw);
 assert.equal((await old.startApprovedShoreOnce(event,'0'.repeat(64))).code,'shore-owner-id-mismatch');
 assert.equal((await stub.startApprovedShoreOnce(event,'0'.repeat(64))).code,'shore-rpc-signature');
 assert.equal((await stub.startApprovedShoreOnce({...event,x:1},'0'.repeat(64))).code,'disabled-or-not-scheduled');
 assert.equal((await worker.fetch(new Request('https://example.test/startApprovedShoreOnce',{method:'POST'}),raw)).status,404);
 assert.equal(cursor(),undefined);
 // Test actual default scheduled entry + native method call.
 await worker.scheduled(event,raw);
 const row=db.prepare('SELECT id,provenance,x,y,committed_wall-sampled_wall AS elapsed FROM isolated_qa_shore_start').get();
 assert.ok(row,'RPC created the immutable first-foot receipt');
 const r={ok:true,elapsedMs:row.elapsed,scenarioOrigin:{kind:row.provenance,x:row.x,y:row.y,receipt:row.id}};
 assert.ok(targets.every(t=>t.name==='apricot-north-exclusive-lake-qa-v1'&&t.opts.locationHint==='apac'));
 assert.equal((await dispatchScheduledShore(event,raw)).code,'not-fresh-isolated-scene');

 assert.ok(r.elapsedMs>=0&&r.elapsedMs<=100);assert.equal(r.scenarioOrigin.kind,shore.kind);
 assert.deepEqual(existing(),birth);
 assert.deepEqual([cursor().x,cursor().y,cursor().seq],[7844340,8347984,0]);
 assert.throws(()=>db.exec("UPDATE isolated_qa_shore_start SET id='oops'"),/immutable/);
 assert.throws(()=>db.exec('DELETE FROM isolated_qa_shore_start'),/immutable/);
 assert.equal((await scheduledShoreStart(event,raw)).ok,false);
 delete raw.WORLD63_ISOLATED_CLOCK_BOOTSTRAP;delete raw.WORLD63_ISOLATED_SHORE_ONCE;delete raw.WORLD63_ISOLATED_SHORE_START_UTC;
 const jobs=[],ctx={storage:{async getAlarm(){return null},async setAlarm(){},async deleteAlarm(){}},waitUntil:p=>jobs.push(p)};
 const env=independentIsolatedClockEnv(raw),owner=new IndependentLakeOwner(ctx,env),
  signed=withExclusiveIsolationProof(withShoreProvenance(owner,env),env);
 const origin='https://example.test',gateway=withIsolatedMotionGateway({fetch:()=>new Response(null,{status:404})});
 const outer={WORLD63_ISOLATED_GATEWAY_ROLLOUT:'owner-approved-v1',WORLD63_ISOLATED_GATEWAY_ORIGIN:origin,
  WORLD63_GATEWAY_ISOLATED_DB:sim,WORLD63_ISOLATED_MOTION:signed,WORLD63_ISOLATED_SCOPE_KEY:raw.WORLD63_ISOLATED_SCOPE_KEY,
  WORLD63_ISOLATED_SCENE_DOMAIN:shore.domain};
 const token=crypto.randomUUID();
 db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hash(token),shore.uid,'2099-01-01','');
 const call=async(msg=null)=>{const res=await gateway.fetch(new Request(origin+'/api/world/world63/isolated-motion-v1/lake',{headers:{
  cookie:'__Host-xile_isolated_session='+token,'content-type':'application/json',origin,'X-Xile-Map-Mode':'national-63'},
  ...(msg?{method:'POST',body:JSON.stringify(msg)}:{})}),outer);return {status:res.status,...await res.json()}};
 let st=await call();assert.equal(st.zone,'dry',JSON.stringify(st));assert.deepEqual(st.scenarioOrigin,r.scenarioOrigin);
 assert.equal((await call({op:'steer',direction:'north',sequence:0,x:0})).status,400);
 const checked=new Set(['dry']);let observedDeep=false,rescued=false;
 for(let run=0;run<6&&!rescued;run++){
  st=await call();const op=observedDeep?'help':'steer';
  const started=await call({op,...(op==='steer'?{direction:'north'}:{}),sequence:st.sequence});
  assert.equal(started.status,202,JSON.stringify(started));
  for(let tick=0;tick<180;tick++){
   await pause(130);st=await call();if(st.code==='owner-busy')continue;assert.equal(st.status,200,JSON.stringify(st));
   checked.add(st.zone);assert.ok(st.condition.health.value>=1);
   if(st.zone==='deep'&&!observedDeep){
    observedDeep=true;
    for(let n=0;n<12;n++){if((await call({op:'disconnect',sequence:cursor().seq})).status===200)break;await pause(60)}
    break
   }
   if(observedDeep&&st.zone==='dry'){rescued=true;break}if(!st.running)break;
   if(!observedDeep&&tick%3===2)await call({op:'steer',direction:'north',sequence:st.sequence});
  }
  await jobs.at(-1)
 }
 assert.ok(observedDeep&&rescued,JSON.stringify({st,checked:[...checked]}));assert.ok(checked.has('shore'));
 assert.equal(st.reason,'ashore');assert.deepEqual(st.scenarioOrigin,r.scenarioOrigin);assert.deepEqual(existing(),birth);
 t.diagnostic(JSON.stringify({elapsedMs:r.elapsedMs,zones:[...checked],seq:cursor().seq,reason:st.reason,health:st.condition.health.value}))
});
