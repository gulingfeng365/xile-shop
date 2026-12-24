import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {IndependentAutoArrivalOwner,independentArrivalWindow,withIndependentAutoArrival,sameExplicitAutoBoardLease} from './world63-independent-autoarrival-owner.mjs';
import {independentBoardWindow} from './world63-independent-autoboard-owner.mjs';
import {headway} from '../../site/city2d-apricot-network.js';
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

test('real-clock automatic board to actual automatic arrival: durable alarm handoff, original seat and no premature release',async t=>{
 const seed=await buildIsolatedBootstrap(config),dir=mkdtempSync(join(tmpdir(),'independent-wait-'));
 const simPath=join(dir,'sim.sqlite'),registryPath=join(dir,'registry.sqlite');
 let db=new DatabaseSync(simPath),reg=new DatabaseSync(registryPath);
 t.after(()=>{db.close();reg.close();rmSync(dir,{recursive:true,force:true})});
 db.exec(seed.simulation);reg.exec(seed.registry);
 for(const f of ['./world63-exclusive-latency-step.sql','./world63-isolated-independent-clock.sql','./world63-independent-wait.sql','./world63-independent-board.sql','./world63-independent-arrival.sql'])db.exec(ddl(f));
 const token=crypto.randomUUID();db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hash(token),config.uid,'2099-01-01','');
 let referenceDisabled=false,clockReads=0,late=false,lateBoard=false,motion=phase;
 const publicClock={fetch:async()=>{clockReads++;if(referenceDisabled)throw Error('reference should not be reread');
  return Response.json({protocol:'world63-dual-phase-v1',worldMs:config.worldMs+Math.floor(motion*1.5),motionMs:motion,
   serverMs:Date.now()+377,paused:false,rate:1.5,revision:3})}};
 const sim={prepare(q){const base=fixtureDB(db).prepare(q),wrap=s=>({first:async()=>{if(late&&q.includes('INSERT INTO isolated_independent_wait_receipts')||lateBoard&&q.includes('INSERT INTO isolated_independent_board_receipts'))await pause(140);return s.first()},
  all:()=>s.all(),run:()=>s.run(),bind:(...a)=>wrap(s.bind(...a))});return wrap(base)}};
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim,
  WORLD63_ISOLATED_SCENE_DB:{prepare:q=>fixtureDB(reg).prepare(q)},WORLD63_ISOLATED_SCENE_DOMAIN:config.domain,WORLD_CLOCK:publicClock};
 const storagePath=join(dir,'owner.sqlite');let store=new DatabaseSync(storagePath);store.exec('CREATE TABLE kv(k TEXT PRIMARY KEY,v TEXT)');
 t.after(()=>store.close());
 const storage={async get(k){const row=store.prepare('SELECT v FROM kv WHERE k=?').get(k);return row&&JSON.parse(row.v)},
  async put(k,v){store.prepare('INSERT OR REPLACE INTO kv VALUES(?,?)').run(k,JSON.stringify(v))},
  async delete(k){store.prepare('DELETE FROM kv WHERE k=?').run(k)},
  async getAlarm(){return await this.get('alarm')??null},async setAlarm(v){await this.put('alarm',v)},async deleteAlarm(){await this.delete('alarm')}};
 const ctx={waitUntil(){},storage};
 let owner=new IndependentAutoArrivalOwner(ctx,raw);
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
  WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1',WORLD63_ISOLATED_WAIT_ROLLOUT:'independent-d1-wait-v1',WORLD63_ISOLATED_BOARD_ROLLOUT:'independent-d1-board-v1',WORLD63_ISOLATED_AUTOBOARD_ROLLOUT:'independent-d1-autoboard-v1',WORLD63_ISOLATED_ARRIVAL_ROLLOUT:'independent-d1-arrival-v1',WORLD63_ISOLATED_AUTOARRIVAL_ROLLOUT:'independent-d1-autoarrival-v1'});
 owner=new IndependentAutoArrivalOwner(ctx,independentIsolatedClockEnv(raw));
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
 raw.WORLD63_ISOLATED_CLOCK_BOOTSTRAP='';let independent=independentIsolatedClockEnv(raw);owner=new IndependentAutoArrivalOwner(ctx,independent);
 current=await (await call()).json();assert.equal(current.state,'waiting',JSON.stringify(current));
 assert.deepEqual([current.seq,current.x,current.y,current.route],[173,target.x,target.y,key]);
 assert.deepEqual(await (await call(wait)).json(),accepted);assert.equal(clockReads,reads);
 assert.equal(db.prepare('SELECT count(*) n FROM isolated_independent_wait_receipts').get().n,1);


 const board={op:'board',route:key,sequence:173};
 // Only the user's explicit boarding request may arm. Earlier wait alone
 // and a stale sequence cannot create pending automatic boarding.
 const k='world63-isolated-autoboard-v1';
 assert.equal(await storage.get(k),undefined);
 assert.equal((await (await call({...board,sequence:172})).json()).code,'isolated-board-wait-required');
 assert.equal(await storage.get(k),undefined);
 const armed=await(await call(board)).json();assert.equal(armed.state,'waiting',JSON.stringify(armed));assert.equal(armed.autoBoard,true);
 const pending=await storage.get(k);assert.ok(pending);
 assert.equal(pending.footReceipt,db.prepare('SELECT receipt FROM world63_bus_motion').get().receipt);
 assert.equal(pending.session,await hash(token));assert.notEqual(pending.session,token);
 assert.equal(pending.windowsLeft,2);assert.ok(await storage.getAlarm());
 const repeat=await(await call(board)).json();assert.equal(repeat.autoBoard,true);
 assert.equal((await storage.get(k)).deadlineMotion,pending.deadlineMotion);
 // Simulate DO eviction: actual durable SQLite reopened, no current owner
 // instance or in-memory catalog survives, no persist of original token.
 store.close();store=new DatabaseSync(storagePath);db.close();reg.close();db=new DatabaseSync(simPath);reg=new DatabaseSync(registryPath);
 independent=independentIsolatedClockEnv(raw);owner=new IndependentAutoArrivalOwner(ctx,independent);
 const c=await independent[isolatedD1ClockAuthority].samplePhysical(),opens=pending.windowOpen;
 if(c.motionMs<opens-4000)await pause(opens-4000-c.motionMs);
 await owner.alarm();
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,0);
 assert.ok(await storage.get(k));
 // Actual next window, not a fabricated frame. invoke the alarm in the
 // surveyed safe interval, while the same real D1 clock continues running.
 const now=await independent[isolatedD1ClockAuthority].samplePhysical();
 if(now.motionMs<opens+3600)await pause(opens+3600-now.motionMs);
 await owner.alarm();
 const ride=db.prepare('SELECT * FROM world63_confirmed_bus_rides').get();
 assert.ok(ride);assert.equal(ride.route_key,key);assert.equal(db.prepare('SELECT count(*) n FROM isolated_independent_board_receipts').get().n,1);
 assert.equal(await storage.get(k),undefined);
 const arrivalKey='world63-isolated-autoarrival-v1',arr=await storage.get(arrivalKey);
 assert.ok(arr,'auto board must carry the explicit plan through to original lease');
 assert.deepEqual([arr.leaseId,arr.seat,arr.vehicle,arr.route],[ride.lease_id,ride.seat_id,ride.vehicle_id,ride.route_key]);
 assert.equal(arr.session,await hash(token));
 assert.ok(await storage.getAlarm(),'clearing board intent must not clear arrival alarm');
 assert.equal(await storage.get('world63-isolated-board-due-v1'),undefined);
 assert.ok(await storage.get('world63-isolated-arrival-due-v1'));
 const arrivalAlarm=await storage.getAlarm();
 // An erroneous duplicate/late board cleanup cannot erase the other slot.
 await owner.clearAutoBoardAlarm();assert.equal(await storage.getAlarm(),arrivalAlarm);
 // Simulate the durable crash seam just after the actual board receipt
 // committed but before arrival-plan registration; the previous genuine
 // explicit board intent is still stored, and no fake lease is created.
 await storage.delete(arrivalKey);await storage.delete('world63-isolated-arrival-due-v1');
 await storage.put(k,pending);await storage.put('world63-isolated-board-due-v1',Date.now());
 // Exercise the shared dispatcher after object/storage eviction.
 store.close();store=new DatabaseSync(storagePath);db.close();reg.close();db=new DatabaseSync(simPath);reg=new DatabaseSync(registryPath);
 independent=independentIsolatedClockEnv(raw);owner=new IndependentAutoArrivalOwner(ctx,independent);
 assert.equal(await storage.get(arrivalKey),undefined);
 await owner.alarm();const recovered=await storage.get(arrivalKey);
 assert.deepEqual([recovered.leaseId,recovered.seat,recovered.session],[arr.leaseId,arr.seat,arr.session]);
 assert.equal(await storage.get(k),undefined);assert.ok(await storage.getAlarm());
 assert.equal(db.prepare('SELECT lease FROM world63_bus_motion').get().lease,ride.lease_id);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_arrival_windows').get().n,0);
 const t0=await independent[isolatedD1ClockAuthority].samplePhysical();
 const remaining=Math.ceil(ride.arrival_phase+1000-t0.motionMs);
 console.log('remaining actual auto arrival motion milliseconds',remaining);assert.ok(remaining>=0&&remaining<200000);
 await pause(remaining);
 await owner.alarm();
 const exit=db.prepare('SELECT * FROM isolated_independent_arrival_receipts').get();
 assert.ok(exit,'actual live window must release original lease');
 assert.deepEqual([exit.lease_id,exit.seat,exit.vehicle,exit.seq,exit.x,exit.y],[ride.lease_id,ride.seat_id,ride.vehicle_id,175,ride.curb_x,ride.curb_y]);
 assert.ok(exit.motion_ms>=ride.arrival_phase);
 assert.equal(db.prepare('SELECT lease FROM world63_bus_motion').get().lease,null);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_arrival_windows').get().n,1);
 assert.equal(await storage.get(arrivalKey),undefined);assert.equal(await storage.getAlarm(),null);
 // Old/already-fired alarms cannot repeat an arrival or resurrect boarding.
 await owner.alarm();assert.equal(db.prepare('SELECT count(*) n FROM isolated_independent_arrival_receipts').get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,1);
 assert.equal(clockReads,reads);
});
test('missed true timetable window selects the next real headway, not a historical sample',()=>{
 const g=declaredIsolatedRoster({records:[]}),run=g.table.runs[5],opens=apricotTiming[6].offset+apricotTiming[6].period+766901;
 const active=independentBoardWindow(g.table,run,opens+1000);
 assert.ok(active.open<=opens+1000&&active.close>opens+1000);
 const next=independentBoardWindow(g.table,run,active.close+1);
 assert.deepEqual(next,{open:active.open+headway,close:active.close+headway});
});

test('automatic arrival schedules the original same vehicle, not the next headway',()=>{
 const g=declaredIsolatedRoster({records:[]}),run=g.table.runs[5],next=g.table.runs[6],
  start=apricotTiming[6].offset+apricotTiming[6].period+766901,
  arrival=start-run.open+run.arrival;
 const h={route:run.r.key,to_stop:run.to,arrival_phase:arrival,cycle:1};
 const a=independentArrivalWindow(g.table,h,Math.floor(arrival)-1000);assert.equal(a.cycle,1);
 const b=independentArrivalWindow(g.table,h,a.close+1);
 assert.equal(b.cycle,2);assert.equal(b.open-a.open,g.table.policy.period);
 assert.ok(b.open-a.open>headway);
});

test('two durable alarm slots preserve each other; authorization binds exact boarded foot and original role',async()=>{
 const map=new Map(),storage={async get(k){return map.get(k)},async put(k,v){map.set(k,v)},async delete(k){map.delete(k)},
  async setAlarm(v){map.set('alarm',v)},async deleteAlarm(){map.delete('alarm')}};
 class Base{constructor(){this.ctx={storage}}}
 const Owner=withIndependentAutoArrival(Base),owner=new Owner();owner.autoArrivalEnabled=()=>true;
 await owner.setAutoBoardAlarm(2000);await storage.put('world63-isolated-arrival-due-v1',3000);
 await owner.reconcileIndependentAlarm();assert.equal(map.get('alarm'),2000);
 await owner.clearAutoBoardAlarm();assert.equal(map.get('alarm'),3000);
 await owner.setAutoBoardAlarm(4000);assert.equal(map.get('alarm'),3000);
 await owner.clearAutoArrival();assert.equal(map.get('alarm'),4000);
 const a={domain:'isolate',uid:'uid',cid:'cid',generation:1},h={epoch:'epoch',topology:'topology',foot_receipt:'foot',seq:18,route:'route',motion_ms:300},
  p={...a,epoch:h.epoch,topology:h.topology,footReceipt:h.foot_receipt,sequence:17,route:h.route,session:'hash',deadlineMotion:400,windowsLeft:1};
 assert.equal(sameExplicitAutoBoardLease(p,a,h,'hash'),true);
 for(const altered of [{generation:2},{footReceipt:'old-foot'},{uid:'other'},{epoch:'stale'},{session:'different'},{deadlineMotion:299},{windowsLeft:0}])
  assert.equal(sameExplicitAutoBoardLease({...p,...altered},a,h,'hash'),false);
});
