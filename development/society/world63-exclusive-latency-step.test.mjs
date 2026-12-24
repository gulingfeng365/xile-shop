import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {LatencyFencedExclusiveOwner} from './world63-exclusive-latency-step.mjs';
import {hash} from './worker.mjs';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
const config={domain:'qa-isolated-fast-walk-domain',uid:'qa-isolated-fast-walk-user',cid:'qa-isolated-fast-walk-life',
 worldMs:1802480205842,revision:3,createdAt:'2026-12-23T00:00:00Z'};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const phase=apricotTiming[6].offset+apricotTiming[6].period+766901-75000;
function delayed(base,delay){
 return {prepare(q){const wrap=s=>({first:async()=>{await pause(delay(q));return s.first()},all:async()=>{await pause(delay(q));return s.all()},
   run:async()=>{await pause(delay(q));return s.run()},bind:(...a)=>wrap(s.bind(...a))});return wrap(base.prepare(q))},batch:items=>base.batch(items)}
}
test('existing real birth placement, advancing dual clock and remote SQL delays: actual fenced steps commit once, restart/duplicate, late D1 write fails, no deadline expansion',async t=>{
 const seed=await buildIsolatedBootstrap(config),db=new DatabaseSync(':memory:'),reg=new DatabaseSync(':memory:');
 t.after(()=>{db.close();reg.close()});db.exec(seed.simulation);reg.exec(seed.registry);
 db.exec(readFileSync(new URL('./world63-exclusive-latency-step.sql',import.meta.url),'utf8'));
 const token=crypto.randomUUID();db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hash(token),config.uid,'2099-01-01','');
 let active=false,wall=Date.now(),start=phase,late=false,staleClockReads=0,alwaysStale=false,clockReads=0;
 const clock={fetch:async()=>{await pause(active?20:0);clockReads++;const actual=Date.now(),motionMs=start+(active?actual-wall:0);const serverMs=actual-(alwaysStale||staleClockReads-->0?175:0);
   return Response.json({protocol:'world63-dual-phase-v1',worldMs:config.worldMs+Math.floor(motionMs*1.5),motionMs,serverMs,
    paused:false,rate:1.5,revision:config.revision})}};
 const env={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:delayed(fixtureDB(db),q=>active?(late&&q.includes('INSERT INTO isolated_fast_step_receipts')?140:20):0),
  WORLD63_ISOLATED_SCENE_DB:delayed(fixtureDB(reg),()=>active?20:0),WORLD63_ISOLATED_SCENE_DOMAIN:config.domain,WORLD_CLOCK:clock};
 const ctx={waitUntil(){},storage:{a:null,async getAlarm(){return this.a},async setAlarm(a){this.a=a},async deleteAlarm(){this.a=null}}};
 let owner=new LatencyFencedExclusiveOwner(ctx,env);const url='https://isolated-motion.internal/api/world/world63/society/private-motion-pilot';
 const headers={cookie:'__Host-xile_session='+token,origin:'https://isolated-motion.internal','content-type':'application/json','X-Xile-Map-Mode':'national-63'};
 const call=(msg=null)=>owner.fetch(new Request(url,{headers,...(msg?{method:'POST',body:JSON.stringify(msg)}:{})}));
 const first=await (await call({op:'place'})).json();assert.equal(first.ok,true,JSON.stringify(first));
 assert.deepEqual([first.x,first.y],[seed.manifest.x,seed.manifest.y]);
 active=true;wall=Date.now();start=phase+400;env.WORLD63_EXCLUSIVE_FAST_WALK='latency-fenced-v1';
 const foot=()=>db.prepare('SELECT seq,x,y,receipt FROM world63_bus_motion').get();
 for(let seq=1;seq<=3;seq++){
  if(seq>1)await pause(350);
  const result=await call({op:'step',direction:'east',sequence:seq}),body=await result.json();
  assert.equal(result.status,200,JSON.stringify(body));assert.equal(body.seq,seq);assert.equal(body.x,seed.manifest.x+12*seq);
 }
 const prior=foot();assert.equal((await call({op:'step',direction:'east',sequence:3})).status,409);assert.deepEqual(foot(),prior);
 const receipts=db.prepare('SELECT sampled_server_ms,committed_server_ms FROM isolated_fast_step_receipts').all();
 assert.equal(receipts.length,3);assert.ok(receipts.every(r=>r.committed_server_ms-r.sampled_server_ms<=100));
 owner=new LatencyFencedExclusiveOwner(ctx,env);
 const restored=await (await call()).json();assert.equal(restored.seq,3);assert.deepEqual(foot(),prior);
 await pause(350);late=true;
 const lateResult=await (await call({op:'step',direction:'east',sequence:4})).json();
 assert.equal(lateResult.code,'isolated-step-deadline-or-race',JSON.stringify(lateResult));
 assert.deepEqual(foot(),prior);assert.equal(db.prepare('SELECT count(*) n FROM isolated_fast_step_receipts').get().n,3);
 late=false;
 const resumed=await (await call({op:'step',direction:'east',sequence:4})).json();assert.equal(resumed.ok,true,JSON.stringify(resumed));
 assert.equal(foot().seq,4);assert.equal(db.prepare('SELECT count(*) n FROM isolated_fast_step_receipts').get().n,4);
 // The authenticated diagnostic is bounded timing only; the overage is
 // never accepted and exactly one fresh sample retry is allowed.
 await pause(350);alwaysStale=true;const staleBefore=clockReads;
 const staleResult=await (await call({op:'step',direction:'east',sequence:5})).json();
 assert.match(staleResult.code,/isolated-step-first-clock-wall-aged-ms-\d+/);
 assert.equal(clockReads-staleBefore,2);assert.equal(foot().seq,4);
 alwaysStale=false;staleClockReads=1;
 const sampled=await (await call({op:'step',direction:'east',sequence:5})).json();
 assert.equal(sampled.ok,true,JSON.stringify(sampled));assert.equal(foot().seq,5);
 // Nonempty civic authority requires the full live source rather than
 // a false empty scene. Even a new same-head object blocks this fast path.
 db.exec("UPDATE society_world SET body=json_set(body,'$.assemblies',json('[{}]')) WHERE singleton=1");
 await pause(350);const changed=await (await call({op:'step',direction:'east',sequence:6})).json();
 assert.equal(changed.code,'isolated-step-source-unavailable');assert.equal(foot().seq,5);

});
