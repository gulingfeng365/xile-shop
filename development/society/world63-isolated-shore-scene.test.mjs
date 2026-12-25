import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {IndependentLakeOwner} from './world63-independent-lake-owner.mjs';
import {independentIsolatedClockEnv} from './world63-isolated-independent-clock.mjs';
import {withIsolatedMotionGateway,withExclusiveIsolationProof} from './world63-isolated-motion-gateway.mjs';
import {shore,scheduledShoreStart,shoreSchedule,isolatedOwnerName,withShoreProvenance} from './world63-isolated-shore-scene.mjs';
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
 const minute=new Date(Math.floor(Date.now()/60000)*60000).toISOString(),event={scheduledTime:Date.parse(minute),cron:shoreSchedule(minute)};
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim,
  WORLD63_ISOLATED_SCENE_DB:fixtureDB(reg),WORLD63_ISOLATED_SCENE_DOMAIN:shore.domain,
  WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',WORLD63_ISOLATED_LAKE_ROLLOUT:'independent-d1-lake-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:ms+6000,motionMs:100,serverMs:Date.now(),paused:false,rate:1.5,revision:3})},
  WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1',WORLD63_ISOLATED_SHORE_SCENE:'lake-20261225-v1',
  WORLD63_ISOLATED_SHORE_ONCE:'owner-approved-shore-v1',WORLD63_ISOLATED_SHORE_START_UTC:minute,
  WORLD63_ISOLATED_SCOPE_KEY:crypto.randomUUID()};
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
 const r=await scheduledShoreStart(event,raw);assert.ok(r.ok,JSON.stringify(r));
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
