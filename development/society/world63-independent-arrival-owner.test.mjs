import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {IndependentArrivalOwner,observeIndependentArrival} from './world63-independent-arrival-owner.mjs';
import {fleet} from '../../site/city2d-apricot-network.js';
import {declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {planWorld63StreetHop} from './world63-street-hop.mjs';
import {independentIsolatedClockEnv,isolatedD1ClockAuthority} from './world63-isolated-independent-clock.mjs';
import {hash} from './worker.mjs';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
const config={domain:'qa-isolated-independent-wait',uid:'qa-isolated-independent-user',cid:'qa-isolated-independent-life',
 worldMs:1802480205842,revision:3,createdAt:'2026-12-23T00:00:00Z'};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const phase=apricotTiming[6].offset+apricotTiming[6].period+766901-85000;
const ddl=name=>readFileSync(new URL(name,import.meta.url),'utf8');

test('full real-clock route 7/5 board, actual next-stop arrival and seat release after SQLite restart',async t=>{
 const seed=await buildIsolatedBootstrap(config),dir=mkdtempSync(join(tmpdir(),'independent-wait-'));
 const simPath=join(dir,'sim.sqlite'),registryPath=join(dir,'registry.sqlite');
 let db=new DatabaseSync(simPath),reg=new DatabaseSync(registryPath);
 t.after(()=>{db.close();reg.close();rmSync(dir,{recursive:true,force:true})});
 db.exec(seed.simulation);reg.exec(seed.registry);
 for(const f of ['./world63-exclusive-latency-step.sql','./world63-isolated-independent-clock.sql','./world63-independent-wait.sql','./world63-independent-board.sql','./world63-independent-arrival.sql'])db.exec(ddl(f));
 const token=crypto.randomUUID();db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hash(token),config.uid,'2099-01-01','');
 let referenceDisabled=false,clockReads=0,late=false,lateBoard=false,lateArrival=false,motion=phase;
 const publicClock={fetch:async()=>{clockReads++;if(referenceDisabled)throw Error('reference should not be reread');
  return Response.json({protocol:'world63-dual-phase-v1',worldMs:config.worldMs+Math.floor(motion*1.5),motionMs:motion,
   serverMs:Date.now()+377,paused:false,rate:1.5,revision:3})}};
 const sim={prepare(q){const base=fixtureDB(db).prepare(q),wrap=s=>({first:async()=>{if(late&&q.includes('INSERT INTO isolated_independent_wait_receipts')||lateBoard&&q.includes('INSERT INTO isolated_independent_board_receipts')||lateArrival&&q.includes('INSERT INTO isolated_independent_arrival_receipts'))await pause(140);return s.first()},
  all:()=>s.all(),run:()=>s.run(),bind:(...a)=>wrap(s.bind(...a))});return wrap(base)}};
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim,
  WORLD63_ISOLATED_SCENE_DB:{prepare:q=>fixtureDB(reg).prepare(q)},WORLD63_ISOLATED_SCENE_DOMAIN:config.domain,WORLD_CLOCK:publicClock};
 const ctx={waitUntil(){},storage:{a:null,async getAlarm(){return this.a},async setAlarm(a){this.a=a},async deleteAlarm(){this.a=null}}};
 let owner=new IndependentArrivalOwner(ctx,raw);
 const url='https://isolated-motion.internal/api/world/world63/society/private-motion-pilot';
 const headers={cookie:'__Host-xile_session='+token,origin:'https://isolated-motion.internal','content-type':'application/json','X-Xile-Map-Mode':'national-63'};
 const call=(msg=null,path=url)=>owner.fetch(new Request(path,{headers,...(msg?{method:'POST',body:JSON.stringify(msg)}:{})}));
 const first=await (await call({op:'place'})).json();assert.ok(first.ok,JSON.stringify(first));
 const birth=db.prepare('SELECT * FROM world63_bus_motion').get();assert.deepEqual([birth.x,birth.y,birth.seq],[7948180,8328836,0]);
 const catalog=declaredIsolatedRoster({records:[]}),route=catalog.table.runs[5],key=route.r.key,target=catalog.table.points.get(route.from);
 assert.deepEqual([key,route.from,target.x,target.y],['apricot-city-v2/7/5','清河旧坊',7949032,8330045]);
 // Explicit offline arrival fixture: follow each actual static-world step
 // in the previously accepted 172-edge route, NOT a claimed live D1 journey.
 // The wait itself uses real clock sample and actual physical collision.
 const actor={cid:config.cid,worldEpoch:birth.world_epoch,generation:1};
 let foot={...actor,source:'initial-street-placement',room:'street',topologyVersion:birth.topology,
  sequence:0,x:birth.x,y:birth.y,worldMs:birth.world_ms,motionMs:birth.motion_ms,clockRevision:birth.revision};
 for(const [direction,count] of [['east',40],['south',92],['east',21],['south',5],['east',2],['south',3],['east',3],['south',1],['east',5]])
  for(let n=0;n<count;n++){motion+=400;const p=planWorld63StreetHop({actor,accepted:foot,world:catalog.world,topologyVersion:birth.topology,
   step:{direction,sequence:foot.sequence+1},clock:{protocol:'world63-dual-phase-v1',paused:false,rate:1.5,
    revision:3,motionMs:motion,worldMs:config.worldMs+Math.floor(motion*1.5)}});assert.ok(p,'route edge '+foot.sequence);foot=p.next}
 assert.deepEqual([foot.sequence,foot.x,foot.y],[172,7949032,8330048]);
 db.prepare('UPDATE world63_bus_motion SET seq=?,x=?,y=?,motion_ms=?,world_ms=?,receipt=?').run(
  foot.sequence,foot.x,foot.y,foot.motionMs,foot.worldMs,'offline-172-edge-fixture');
 motion+=500;
 Object.assign(raw,{WORLD63_EXCLUSIVE_FAST_WALK:'latency-fenced-v1',WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',
  WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1',WORLD63_ISOLATED_WAIT_ROLLOUT:'independent-d1-wait-v1',WORLD63_ISOLATED_BOARD_ROLLOUT:'independent-d1-board-v1',WORLD63_ISOLATED_ARRIVAL_ROLLOUT:'independent-d1-arrival-v1'});
 owner=new IndependentArrivalOwner(ctx,independentIsolatedClockEnv(raw));
 let current=await (await call()).json();assert.equal(current.seq,172,JSON.stringify(current));
 const reads=clockReads;referenceDisabled=true;
 const wait={op:'wait',route:key,sequence:173};
 assert.equal((await (await call({...wait,route:'apricot-city-v2/7/1'})).json()).code,'isolated-wait-not-at-platform');
 late=true;const delayed=await (await call(wait)).json();assert.equal(delayed.code,'isolated-wait-deadline-or-race',JSON.stringify(delayed));
 assert.equal(db.prepare('SELECT count(*) n FROM isolated_independent_wait_receipts').get().n,0);
 assert.equal(db.prepare('SELECT seq FROM world63_bus_motion').get().seq,172);
 late=false;const accepted=await (await call(wait)).json();assert.equal(accepted.state,'waiting',JSON.stringify(accepted));
 assert.deepEqual([accepted.seq,accepted.x,accepted.y],[173,target.x,target.y]);
 const receipt=db.prepare('SELECT * FROM isolated_independent_wait_receipts').get();
 assert.ok(receipt.committed_server_ms>=receipt.sampled_server_ms&&receipt.committed_server_ms-receipt.sampled_server_ms<=100);
 assert.equal(db.prepare('SELECT receipt FROM world63_bus_motion').get().receipt,receipt.receipt);
 assert.equal(db.prepare('SELECT route FROM world63_bus_wait').get().route,key);
 assert.deepEqual(await (await call(wait)).json(),accepted);
 // Actual SQLite process-level close/reopen for both private stores.
 db.close();reg.close();db=new DatabaseSync(simPath);reg=new DatabaseSync(registryPath);
 raw.WORLD63_ISOLATED_CLOCK_BOOTSTRAP='';let independent=independentIsolatedClockEnv(raw);owner=new IndependentArrivalOwner(ctx,independent);
 current=await (await call()).json();assert.equal(current.state,'waiting',JSON.stringify(current));
 assert.deepEqual([current.seq,current.x,current.y,current.route],[173,target.x,target.y,key]);
 assert.deepEqual(await (await call(wait)).json(),accepted);assert.equal(clockReads,reads);
 assert.equal(db.prepare('SELECT count(*) n FROM isolated_independent_wait_receipts').get().n,1);

 const board={op:'board',route:key,sequence:173};
 const prewarm=await (await call(board)).json();assert.ok(!prewarm.ok,JSON.stringify(prewarm));
 const c=await independent[isolatedD1ClockAuthority].samplePhysical();
 // Exact previously verified actual timetable window; no forged frame or
 // fake advancing clock. Wait in real elapsed time for its physical doors.
 const opens=apricotTiming[6].offset+apricotTiming[6].period+766901;
 if(c.motionMs<opens+3600)await pause(opens+3600-c.motionMs);
 lateBoard=true;const expired=await (await call(board)).json();
 assert.equal(expired.code,'isolated-board-deadline-or-race',JSON.stringify(expired));
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,0);
 assert.equal(db.prepare('SELECT seq FROM world63_bus_motion').get().seq,173);
 lateBoard=false;
 let acceptedBoard=null;
 for(let i=0;i<8;i++){
  const attempt=await (await call(board)).json();
  if(attempt.ok){acceptedBoard=attempt;break}
  console.log('board rejected',attempt.code);await pause(80);
 }
 assert.ok(acceptedBoard,JSON.stringify(acceptedBoard));
 assert.equal(acceptedBoard.state,'riding');assert.ok(acceptedBoard.seatId);
 const row=db.prepare('SELECT * FROM isolated_independent_board_receipts').get();
 assert.equal(row.lease_id,acceptedBoard.leaseId);assert.equal(row.seat,acceptedBoard.seatId);
 assert.ok(row.committed_server_ms-row.sampled_server_ms<=100);
 const observation=db.prepare('SELECT * FROM isolated_board_observations WHERE observation=?').get(row.first_observation);
 assert.ok(row.motion_ms-observation.motion_ms>=40&&row.motion_ms-observation.motion_ms<=100);
 const ride=db.prepare('SELECT * FROM world63_confirmed_bus_rides').get();
 assert.equal(ride.seat_id,row.seat);assert.equal(db.prepare('SELECT lease FROM world63_bus_motion').get().lease,row.lease_id);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_board_evidence').get().n,1);
 assert.equal((await independent[isolatedD1ClockAuthority].samplePhysical()).ok,true);
 const repeated=await (await call(board)).json();assert.equal(repeated.leaseId,row.lease_id);assert.equal(repeated.seatId,row.seat);
 db.close();reg.close();db=new DatabaseSync(simPath);reg=new DatabaseSync(registryPath);
 independent=independentIsolatedClockEnv(raw);owner=new IndependentArrivalOwner(ctx,independent);
 assert.equal((await independent[isolatedD1ClockAuthority].samplePhysical()).ok,true);
 const status=await (await call()).json();assert.ok(status.ok,JSON.stringify(status));assert.equal(status.leaseId,row.lease_id);assert.equal(status.seatId,row.seat);
 assert.equal((await (await call(board)).json()).seatId,row.seat);
 assert.equal(db.prepare('SELECT count(*) n FROM isolated_independent_board_receipts').get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_arrival_windows').get().n,0);
 assert.equal(clockReads,reads);

 const early=await (await call({op:'advance'})).json();assert.equal(early.state,'riding',JSON.stringify(early));
 assert.equal(early.seatId,row.seat);assert.equal(db.prepare('SELECT count(*) n FROM isolated_independent_arrival_receipts').get().n,0);
 // The route takes about 152 seconds in actual independent game motion.
 // Wait the real remaining time, no moving anchor, simulated elapsed window,
 // synthetic historical sample or test-time shortening.
 const time=await independent[isolatedD1ClockAuthority].samplePhysical();
 const remaining=Math.ceil(ride.arrival_phase+1000-time.motionMs);
 console.log('remaining actual Line 7 motion milliseconds',remaining);
 assert.ok(remaining>=0&&remaining<200000);
 await pause(remaining);
 lateArrival=true;const failedExit=await (await call({op:'advance'})).json();
 assert.equal(failedExit.code,'isolated-arrival-deadline-or-race',JSON.stringify(failedExit));
 assert.equal(db.prepare('SELECT count(*) n FROM isolated_independent_arrival_receipts').get().n,0);
 assert.equal(db.prepare('SELECT lease FROM world63_bus_motion').get().lease,row.lease_id);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_arrival_windows').get().n,0);
 lateArrival=false;
 let arrived=null;
 for(let n=0;n<20;n++){const a=await (await call({op:'advance'})).json();if(a.state==='walking'){arrived=a;break}
  console.log('actual arrival retry',a.code??a.state);await pause(80)}
 assert.ok(arrived,JSON.stringify(arrived));
 assert.deepEqual([arrived.seq,arrived.x,arrived.y,arrived.stop],[175,ride.curb_x,ride.curb_y,ride.to_stop]);
 const receiptExit=db.prepare('SELECT * FROM isolated_independent_arrival_receipts').get();
 assert.equal(receiptExit.lease_id,row.lease_id);assert.equal(receiptExit.seat,row.seat);
 assert.ok(receiptExit.motion_ms>=ride.arrival_phase);
 assert.ok(receiptExit.committed_server_ms-receiptExit.sampled_server_ms<=100);
 const observed=db.prepare('SELECT * FROM isolated_arrival_observations WHERE observation=?').get(receiptExit.first_observation);
 assert.ok(receiptExit.motion_ms-observed.motion_ms>=40&&receiptExit.motion_ms-observed.motion_ms<=100);
 assert.equal(db.prepare('SELECT lease FROM world63_bus_motion').get().lease,null);
 assert.equal(db.prepare('SELECT delivered_motion_ms FROM world63_confirmed_bus_rides').get().delivered_motion_ms,receiptExit.motion_ms);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_arrival_windows').get().n,1);
 assert.equal((await independent[isolatedD1ClockAuthority].samplePhysical()).ok,true);
 db.close();reg.close();db=new DatabaseSync(simPath);reg=new DatabaseSync(registryPath);
 independent=independentIsolatedClockEnv(raw);owner=new IndependentArrivalOwner(ctx,independent);
 const restored=await (await call()).json();assert.equal(restored.state,'walking',JSON.stringify(restored));
 assert.deepEqual([restored.seq,restored.x,restored.y],[arrived.seq,arrived.x,arrived.y]);
 assert.deepEqual(await (await call({op:'advance'})).json(),arrived);
 assert.equal(db.prepare('SELECT count(*) n FROM isolated_independent_arrival_receipts').get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_arrival_windows').get().n,1);
 assert.equal(clockReads,reads);
});
test('actual timetable geometry: a missed window may only release at a later real same-vehicle same-direction stop',()=>{
 const g=declaredIsolatedRoster({records:[]}),run=g.table.runs[5],next=g.table.runs[6],opens=apricotTiming[6].offset+apricotTiming[6].period+766901;
 const bus=fleet(g.table,opens+3600,g.world.busGroundRevision()).find(b=>b.route===run.r.key),point=g.table.points.get(run.to);
 const h={vehicle:bus.vehicleId,cycle:bus.cycle,to_stop:run.to,arrival_phase:bus.arrivalPhase,curb_x:point.x,curb_y:point.y};
 assert.equal(observeIndependentArrival(g,next,h,{motionMs:bus.arrivalPhase-1000}),null);
 assert.equal(observeIndependentArrival(g,next,h,{motionMs:bus.arrivalPhase+20_000}),null);
 // Controlled offline survey of a future full cycle; not a runtime sample.
 // The actual owner never writes such an observation before D1 clock reaches it.
 let later=null;
 for(let off=0;off<8000;off+=100){const o=observeIndependentArrival(g,next,h,{motionMs:bus.arrivalPhase+g.table.policy.period+off});if(o){later=o;break}}
 assert.ok(later);assert.equal(later.bus.vehicleId,h.vehicle);assert.equal(later.bus.cycle,h.cycle+1);
 assert.equal(observeIndependentArrival(g,next,{...h,vehicle:'foreign-vehicle'},{motionMs:bus.arrivalPhase+g.table.policy.period+1000}),null);
});
