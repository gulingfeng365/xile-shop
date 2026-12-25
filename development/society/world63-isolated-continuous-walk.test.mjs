import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {planWorld63StreetHop} from './world63-street-hop.mjs';
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {LatencyFencedExclusiveOwner,isolatedLocalClearance} from './world63-exclusive-latency-step.mjs';
import {independentIsolatedClockEnv} from './world63-isolated-independent-clock.mjs';
import {continuousIsolatedWalkDispatch,continuousWalkPath} from './world63-isolated-continuous-walk.mjs';
import {hash} from './worker.mjs';
import {isolatedSimulationIntent} from './world63-isolated-simulation-intent.mjs';
import {withIsolatedMotionGateway,withExclusiveIsolationProof} from './world63-isolated-motion-gateway.mjs';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),ddl=n=>readFileSync(new URL(n,import.meta.url),'utf8');
const config={domain:'qa-isolated-continuous-writer-walk-domain',uid:'qa-isolated-continuous-writer-user',cid:'qa-isolated-continuous-writer-life',
 worldMs:1802480205842,revision:3,createdAt:'2026-12-23T00:00:00Z'};
const usualPhase=apricotTiming[6].offset+apricotTiming[6].period+766901-75000;
const url='https://isolated-motion.internal'+continuousWalkPath,legacy='https://isolated-motion.internal/api/world/world63/society/private-motion-pilot';
async function fixture(t,seedPhase=usualPhase){
 assert.equal(process.env.CITY_NATIONAL,'1');
 const dir=mkdtempSync(join(tmpdir(),'continuous-walk-fixture-')),simPath=join(dir,'sim.sqlite'),regPath=join(dir,'reg.sqlite');
 let db=new DatabaseSync(simPath),reg=new DatabaseSync(regPath),closed=false;
 const close=()=>{if(!closed){db.close();reg.close();closed=true}};
 const reopen=()=>{assert.equal(closed,true);db=new DatabaseSync(simPath);reg=new DatabaseSync(regPath);closed=false};
 t.after(()=>{close();rmSync(dir,{recursive:true,force:true})});
 const seed=await buildIsolatedBootstrap(config);db.exec(seed.simulation);reg.exec(seed.registry);
 for(const f of ['./world63-exclusive-latency-step.sql','./world63-isolated-independent-clock.sql','./world63-isolated-continuous-walk.sql'])db.exec(ddl(f));
 const session=crypto.randomUUID(),other=crypto.randomUUID();
 for(const token of [session,other])db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hash(token),config.uid,'2099-01-01','');
 let phase=seedPhase-500,reads=0,bootstrap=true,late=false;
 const publicClock={fetch:async()=>{reads++;if(!bootstrap)throw Error('seed clock must not be reread');
  return Response.json({protocol:'world63-dual-phase-v1',worldMs:config.worldMs+Math.floor(phase*1.5),motionMs:phase,serverMs:Date.now(),paused:false,rate:1.5,revision:3})}};
 const sim={prepare(q){const base=fixtureDB(db).prepare(q),wrap=s=>({
  first:async()=>{if(late&&q.includes('INSERT INTO isolated_fast_step_receipts'))await sleep(140);return s.first()},
  all:()=>s.all(),run:()=>s.run(),bind:(...a)=>wrap(s.bind(...a))});return wrap(base)}};
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim,
  WORLD63_ISOLATED_SCENE_DB:{prepare:q=>fixtureDB(reg).prepare(q)},WORLD63_ISOLATED_SCENE_DOMAIN:config.domain,WORLD_CLOCK:publicClock};
 const jobs=[];const ctx={waitUntil:p=>jobs.push(p),storage:{a:null,async getAlarm(){return this.a},async setAlarm(a){this.a=a},async deleteAlarm(){this.a=null}}};
 let owner=new LatencyFencedExclusiveOwner(ctx,raw),dispatch=null;
 const req=(msg=null,token=session,to=url)=>new Request(to,{headers:{cookie:'__Host-xile_session='+token,origin:'https://isolated-motion.internal','content-type':'application/json','X-Xile-Map-Mode':'national-63'},...(msg?{method:'POST',body:JSON.stringify(msg)}:{})});
 const placed=await (await owner.fetch(req({op:'place'},session,legacy))).json();assert.equal(placed.ok,true,JSON.stringify(placed));
 const birth=db.prepare('SELECT * FROM world63_bus_motion').get();assert.deepEqual([birth.x,birth.y,birth.seq],[7948180,8328836,0]);
 phase=seedPhase;
 Object.assign(raw,{WORLD63_EXCLUSIVE_FAST_WALK:'latency-fenced-v1',WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',
  WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1',WORLD63_ISOLATED_CONTINUOUS_WALK:'bounded-writer-walk-v1'});
 const load=()=>{owner=new LatencyFencedExclusiveOwner(ctx,independentIsolatedClockEnv(raw));dispatch=continuousIsolatedWalkDispatch(owner)};
 load();
 const call=async(msg=null,token=session,to=url)=>await dispatch.fetch(req(msg,token,to));
 const start=(steps,direction='east',request=crypto.randomUUID())=>call({op:'walkStart',direction,steps,request});
 const job=id=>db.prepare('SELECT * FROM isolated_continuous_walk_jobs WHERE job_id=?').get(id);
 const foot=()=>db.prepare('SELECT * FROM world63_bus_motion').get();
 const receipts=()=>db.prepare('SELECT * FROM isolated_fast_step_receipts ORDER BY seq').all();
 const pending=()=>jobs.at(-1);
 const checkReceipts=()=>{const rows=receipts();for(let i=0;i<rows.length;i++){
  const r=rows[i];assert.ok(r.committed_server_ms>=r.sampled_server_ms&&r.committed_server_ms-r.sampled_server_ms<=100);
  if(i)assert.ok(r.motion_ms-rows[i-1].motion_ms>=340);
  assert.equal(Math.abs(r.x-r.prior_x)+Math.abs(r.y-r.prior_y),12);
 }return rows};
 return {call,start,job,foot,receipts,checkReceipts,pending,birth,session,other,ctx,getOwner:()=>owner,
  gateway:()=>{
  const site='https://isolated-qa.invalid',path='/api/world/world63/isolated-motion-v1/continuous-walk',secret=crypto.randomUUID()+crypto.randomUUID();
  const env={WORLD63_ISOLATED_GATEWAY_ROLLOUT:'owner-approved-v1',WORLD63_ISOLATED_GATEWAY_ORIGIN:site,
   WORLD63_ISOLATED_SCOPE_KEY:secret,WORLD63_ISOLATED_SCENE_DOMAIN:config.domain,WORLD63_GATEWAY_ISOLATED_DB:sim,
   WORLD63_ISOLATED_MOTION:{fetch:r=>withExclusiveIsolationProof(dispatch,{...raw,WORLD63_ISOLATED_SCOPE_KEY:secret}).fetch(r)}};
  const gate=withIsolatedMotionGateway({fetch:()=>new Response('ordinary untouched')});
  return (msg,opts={})=>gate.fetch(new Request(site+path,{method:msg?'POST':'GET',
   headers:{'X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_isolated_session='+session,
    ...(msg?{origin:site,'content-type':'application/json'}:{}),...opts},...(msg?{body:JSON.stringify(msg)}:{})}),env)
 },
 close,reopen,restart:()=>{close();reopen();raw.WORLD63_ISOLATED_CLOCK_BOOTSTRAP='';bootstrap=false;load()},
  clock:async()=>await (await owner.outer.WORLD_CLOCK.fetch(new Request('https://xn--fjqs1p.shop/api/world/clock'))).json(),
  disableSeed:()=>{bootstrap=false},reads:()=>reads,setLate:x=>{late=x},
  expireSoon:()=>db.prepare(`WITH w AS MATERIALIZED(SELECT CAST((julianday('now')-2440587.5)*86400000 AS INTEGER) AS at)
   UPDATE isolated_continuous_walk_jobs SET created_wall_ms=(SELECT at FROM w)-24900,deadline_wall_ms=(SELECT at FROM w)+100
   WHERE status='active' AND pending=1`).run().changes};
}
const good=async r=>{const b=await r.json();assert.equal(r.status,200,JSON.stringify(b));return b};
test('one authenticated request starts real autonomous bounded edges, same writer clock and stop, no client step stream',async t=>{
 const f=await fixture(t),request=crypto.randomUUID();
 const original=await good(await f.start(4,'east',request));assert.equal(original.state,'active');assert.equal(original.completed,0);
 const rawJob=f.job(original.jobId);assert.equal(rawJob.session_hash,await hash(f.session));assert.ok(!JSON.stringify(rawJob).includes(f.session));
 assert.equal((await f.call({op:'step',direction:'east',sequence:1},f.session,legacy)).status,409);
 await f.pending();f.disableSeed();
 const s=await good(await f.call());assert.equal(s.state,'completed');assert.equal(s.completed,4);
 assert.deepEqual([s.seq,s.x,s.y],[4,f.birth.x+48,f.birth.y]);
 assert.equal(f.checkReceipts().length,4);
 const replay=await good(await f.start(4,'east',request));assert.equal(replay.jobId,original.jobId);
 assert.equal(f.receipts().length,4);
 for(const i of [{op:'walkStart',request:crypto.randomUUID(),direction:'east',steps:65},{op:'walkStart',request:crypto.randomUUID(),direction:'east',steps:2,x:999}])
  assert.equal((await f.call(i)).status,400);
 const second=await good(await f.start(32));
 for(let i=0;i<50&&f.job(second.jobId).completed===0;i++)await sleep(50);
 assert.ok(f.job(second.jobId).completed>0);
 const paused=await good(await f.call({op:'walkPause',jobId:second.jobId}));
 assert.equal(paused.state,'paused');assert.ok(paused.completed<32);
 const held=f.foot();await sleep(400);assert.deepEqual(f.foot(),held);
 assert.equal((await f.call({op:'step',sequence:held.seq+1,direction:'east'},f.session,legacy)).status,409);
 await good(await f.call({op:'walkResume',jobId:second.jobId}));
 for(let i=0;i<50&&f.job(second.jobId).completed===paused.completed;i++)await sleep(50);
 assert.ok(f.job(second.jobId).completed>paused.completed);
 const stopped=await good(await f.call({op:'walkStop',jobId:second.jobId}));
 assert.equal(stopped.state,'stopped');assert.ok(stopped.completed<32);
 const last=f.foot();await sleep(400);assert.deepEqual(f.foot(),last);f.checkReceipts();
});
test('real writer commits one edge then owner/database cold restart: no raw-cookie or background replay; same-session resume follows durable cursor',async t=>{
 const f=await fixture(t),owner=f.getOwner(),actual=owner.fastStep.bind(owner);
 let tearDown=true;
 owner.fastStep=async(...args)=>{const r=await actual(...args);if(tearDown&&r.ok){tearDown=false;f.close()}return r};
 const started=await good(await f.start(4));
 await f.pending();f.restart();
 const paused=await good(await f.call());assert.equal(paused.state,'awaiting-auth');assert.equal(paused.completed,1);
 assert.equal(f.receipts().length,1);const prior=f.foot();await sleep(500);assert.deepEqual(f.foot(),prior);
 assert.equal((await f.call({op:'walkResume',jobId:started.jobId},f.other)).status,404,'another valid account session must not resume this job');
 await good(await f.call({op:'walkResume',jobId:started.jobId}));
 await f.pending();
 const done=await good(await f.call());assert.equal(done.state,'completed');assert.equal(done.completed,4);
 assert.equal(f.checkReceipts().length,4);
 assert.equal(f.foot().seq,4);assert.equal(f.foot().x,f.birth.x+48);
});
test('actual +100ms physics deadline still rejects delayed writes; bounded retry stops without fabricated movement',async t=>{
 const f=await fixture(t);f.setLate(true);
 const j=await good(await f.start(2));await f.pending();
 const stopped=await good(await f.call());assert.equal(stopped.state,'blocked');assert.equal(stopped.completed,0);
 assert.equal(f.foot().seq,0);assert.equal(f.receipts().length,0);assert.equal(f.job(j.jobId).waits,6);
});

test('real traffic at the known QA foot edge waits without a receipt, then moves only on a fresh actual writer sample',async t=>{
 const target=36691342060;
 const f=await fixture(t,target-12000);
 const first=await good(await f.start(17));await f.pending();
 assert.equal(f.job(first.jobId).completed,17);assert.deepEqual([f.foot().x,f.foot().y],[7948384,8328836]);
 const owner=f.getOwner(),{world,table}=owner.fastCatalog,p=f.foot(),actor={cid:config.cid,generation:1,worldEpoch:p.world_epoch};
 const accepted={source:'street-hop',cid:actor.cid,worldEpoch:actor.worldEpoch,generation:1,room:'street',topologyVersion:p.topology,
  sequence:p.seq,x:p.x,y:p.y,worldMs:p.world_ms,motionMs:p.motion_ms,clockRevision:p.revision};
 const c=await f.clock();
 const check=t=>{
  const clock={...c,motionMs:t,worldMs:c.worldMs+Math.floor((t-c.motionMs)*1.5)};
  const plan=planWorld63StreetHop({actor,accepted,step:{direction:'east',sequence:18},world,topologyVersion:p.topology,clock});
  return plan&&isolatedLocalClearance(world,table,clock,plan);
 };
 assert.equal(check(target),'traffic','reported original QA edge should have actual traffic at this phase');
 assert.ok(c.motionMs<target-100,'initial physical path must reach its last curb before the known real car crosses');
 const calls=[],actual=owner.fastStep.bind(owner);
 let firstEdge=true;
 owner.fastStep=async(...args)=>{
  if(firstEdge){
   firstEdge=false;
   // Time the first attempt at the real traffic window, only by waiting
   // on the actual independent writer. Do not set time or change the edge.
   let clock=await f.clock();
   while(clock.motionMs<target){await sleep(Math.max(1,Math.min(100,target-clock.motionMs)));clock=await f.clock()}
  }
  const prior=f.foot().seq,r=await actual(...args),b=await r.clone().json();
  calls.push({code:b.code,prior,after:f.foot().seq});return r
 };
 const j=await good(await f.start(1));await f.pending();
 const events=calls.filter(x=>x.code==='isolated-step-traffic-wait');
 assert.ok(events.length>=1,JSON.stringify(calls));
 assert.ok(events.every(x=>x.prior===17&&x.after===17),'a traffic wait must not write a physical receipt');
 assert.equal(f.job(j.jobId).status,'completed');
 assert.equal(f.checkReceipts().length,18);
 assert.equal(f.foot().x,7948396);
});

test('in-flight fresh physical sample cannot commit after the plan writer deadline',async t=>{
 const f=await fixture(t),owner=f.getOwner(),actual=owner.fastStep.bind(owner);
 let attempted=false,guarded=false;
 owner.fastStep=async(...args)=>{
  attempted=true;
  // Fault-inject an imminent task deadline only in this isolated job row.
  // The actual independent world/physical writer clock is never changed.
  assert.equal(f.expireSoon(),1);
  await sleep(150);
  try{return await actual(...args)}
  catch(error){guarded=/isolated-continuous-walk-fence/.test(String(error));throw error}
 };
 await good(await f.start(2));await f.pending();
 const stopped=await good(await f.call());
 assert.ok(attempted&&guarded);assert.equal(stopped.state,'timeout');
 assert.equal(stopped.completed,0);assert.equal(f.foot().seq,0);assert.equal(f.receipts().length,0);
});

test('signed gateway admits only scoped bounded continuous walking; real writer performs steps without client requests',async t=>{
 const f=await fixture(t),call=f.gateway();
 const valid={op:'walkStart',request:crypto.randomUUID(),direction:'east',steps:3};
 assert.equal((await call(valid,{cookie:''})).status,401);
 assert.equal((await call(valid,{origin:'https://wrong.invalid'})).status,403);
 assert.equal((await call(valid,{'X-Xile-Pilot-Scope':'0'.repeat(64)})).status,403);
 assert.equal((await call({...valid,x:1000})).status,400);
 assert.equal((await call({...valid,steps:65})).status,400);
 const pending=await good(await call(valid));assert.equal(pending.state,'active');assert.equal(pending.worldDomain,'isolated-motion-v1');
 assert.match(pending.pilotScope,/^[a-f0-9]{64}$/);
 await f.pending();
 const done=await good(await call(null,{'X-Xile-Pilot-Scope':pending.pilotScope}));
 assert.equal(done.state,'completed');assert.equal(done.completed,3);assert.equal(done.seq,3);assert.equal(done.x,f.birth.x+36);
 assert.equal(f.checkReceipts().length,3);
});

test('real independent fast-step writer refuses a competing durable command, succeeds after atomic release',async t=>{
 const f=await fixture(t),started=await good(await f.start(1));await f.pending();
 const initial=await good(await f.call());assert.equal(initial.state,'completed');
 const owner=f.getOwner(),env=owner.outer,sim=env.WORLD63_PRIVATE_SIM_DB;
 await sim.prepare(ddl('./world63-isolated-simulation-intent.sql')).run();
 const sessionHash=await hash(f.session),issued=Date.now()-10;
 await sim.prepare('INSERT INTO isolated_login_grants(code_hash,domain,uid,cid,generation,issued_ms,expires_ms,consumed_ms,session_hash,session_expires_ms) VALUES(?,?,?,?,?,?,?,?,?,?)')
  .bind(await hash(crypto.randomUUID()),config.domain,config.uid,config.cid,1,issued,issued+120000,issued+1,sessionHash,issued+1800000).run();
 env.WORLD63_ISOLATED_INTENT_ROLLOUT='private-command-v1';
 const box=isolatedSimulationIntent(sim,env),prior=f.foot(),scope={domain:config.domain,uid:config.uid,cid:config.cid,generation:1,epoch:prior.world_epoch,revision:prior.revision,session:sessionHash,run:crypto.randomUUID()};
 assert.ok(await box.open(scope,{action:'hold',direction:'none',footSeq:prior.seq}));
 assert.equal((await f.start(1)).status,409,'dispatcher must reject a new independent movement job');
 const req=()=>new Request(legacy,{method:'POST',headers:{cookie:'__Host-xile_session='+f.session,origin:'https://isolated-motion.internal','content-type':'application/json','X-Xile-Map-Mode':'national-63'}});
 await sleep(350);
 const conflict=await owner.fastStep(req(),{op:'step',direction:'east',sequence:prior.seq+1});
 assert.equal(conflict.status,409,await conflict.clone().text());assert.equal((await conflict.json()).code,'isolated-step-deadline-or-race');
 assert.deepEqual(f.foot(),prior);assert.equal(f.receipts().length,1);
 assert.ok(await box.update(scope,{action:'disconnect',direction:'none',footSeq:prior.seq},1));
 await sleep(350);
 const next=await owner.fastStep(req(),{op:'step',direction:'east',sequence:prior.seq+1});assert.equal(next.status,200,await next.clone().text());
 assert.equal(f.foot().seq,prior.seq+1);assert.equal(f.receipts().length,2);f.checkReceipts();
 t.diagnostic('actual independent D1 +100ms writer SQL blocked competing held command and committed same edge after release');
});
