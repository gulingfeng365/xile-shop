import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Worker} from 'node:worker_threads';
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {IndependentBoardOwner,observeIndependentStoppedDoor} from './world63-independent-board-owner.mjs';
import {declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {independentIsolatedClockEnv,isolatedD1ClockAuthority} from './world63-isolated-independent-clock.mjs';
import {hash} from './worker.mjs';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {createManagedCompany,manageCompany} from './enterprise.mjs';
import {isolatedTransitBooks} from './world63-isolated-boarding-fare.mjs';
const ddl=n=>readFileSync(new URL('./'+n,import.meta.url),'utf8');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const config={domain:'qa-isolated-fare-domain',uid:'qa-isolated-fare-rider',cid:'qa-isolated-fare-life',
 worldMs:1802480205842,revision:3,createdAt:'2026-12-25T00:00:00Z'};
const operator='qa-isolated-transit-company', opens=apricotTiming[6].offset+apricotTiming[6].period+766901;
test('actual isolated board owner: unmet price/funds rollback seat; two SQLite writers race; wallet & operator survive reopen',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'fare-')),path=join(dir,'sim.sqlite');
 let db=new DatabaseSync(path),reg=new DatabaseSync(':memory:'),race=null,worker=null,verifyBoundaries=null,guardError=null;
 t.after(async()=>{if(worker)await worker.terminate();db.close();reg.close();rmSync(dir,{recursive:true,force:true})});
 const seed=await buildIsolatedBootstrap(config);db.exec(seed.simulation);reg.exec(seed.registry);
 for(const n of ['world63-exclusive-latency-step','world63-isolated-independent-clock','world63-independent-wait','world63-independent-board','world63-isolated-boarding-fare'])db.exec(ddl(n+'.sql'));
 db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=1000; PRAGMA foreign_keys=ON;');
 const value=(q,...args)=>Object.values(db.prepare(q).get(...args))[0];
 const token=crypto.randomUUID();db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hash(token),config.uid,'2099-01-01','');
 let motion=opens-28000;
 const dbWrap={prepare(q){
  const stmt=db.prepare(q);function bind(...a){return {
   async first(){
    if(race&&q.includes('INSERT INTO isolated_independent_board_receipts')){
     race=false;
     try{verifyBoundaries(stmt,a)}catch(e){guardError=e;throw e}
     worker.postMessage({q,a});const v=stmt.get(...a);
     return v;
    }
    return stmt.get(...a)
   },all:()=>({results:stmt.all(...a)}),run:()=>stmt.run(...a)
  }}return {...bind(),bind};
 }};
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:dbWrap,
 WORLD63_ISOLATED_SCENE_DB:fixtureDB(reg),WORLD63_ISOLATED_SCENE_DOMAIN:config.domain,
 WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:config.worldMs+Math.floor(motion*1.5),
 motionMs:motion,serverMs:Date.now(),paused:false,rate:1.5,revision:3})}};
 const ctx={waitUntil(){},storage:{async getAlarm(){return null},async setAlarm(){},async deleteAlarm(){}}};
 let owner=new IndependentBoardOwner(ctx,raw);
 const call=async msg=>(await owner.fetch(new Request('https://isolated-motion.internal/api/world/world63/society/private-motion-pilot',
 {method:'POST',headers:{cookie:'__Host-xile_session='+token,origin:'https://isolated-motion.internal',
 'content-type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify(msg)}))).json();
 assert.equal((await call({op:'place'})).ok,true);
 const birth=db.prepare('SELECT * FROM world63_bus_motion').get(),g=declaredIsolatedRoster({records:[]}),run=g.table.runs[5],route=run.r.key;
 const stand=g.table.points.get(run.from),epoch=birth.world_epoch,domain=config.domain;
 // Synthetic prior walking position ONLY. Boarding itself uses the unchanged
 // actual timetable, two physical samples, first observation, frame and seat.
 // Only the initial isolated bootstrap clock is a fixture. Give cold
 // catalog construction enough real lead time before the observed berth.
 // Never rewrite the anchor or the physical sample after bootstrap.
 motion=opens-24000;
 db.prepare('UPDATE world63_bus_motion SET seq=172,x=?,y=?,receipt=?').run(stand.x,stand.y,'synthetic-foot');
 Object.assign(raw,{WORLD63_EXCLUSIVE_FAST_WALK:'latency-fenced-v1',WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',
 WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1',WORLD63_ISOLATED_WAIT_ROLLOUT:'independent-d1-wait-v1',
 WORLD63_ISOLATED_BOARD_ROLLOUT:'independent-d1-board-v1'});
 const independent=independentIsolatedClockEnv(raw);
 owner=new IndependentBoardOwner(ctx,independent);
 const co=createManagedCompany({id:operator,owner:'qa-exec',executives:['qa-exec'],approvers:['qa-board'],cash:31,price:2,requireSeparateApprover:true});
 manageCompany(co,'qa-exec',{op:'proposePrice',price:3});manageCompany(co,'qa-board',{op:'approvePrice'},undefined,{people:{},npcs:[],firms:[],now:config.worldMs,tick:0});
 db.prepare('INSERT INTO isolated_fare_operators VALUES(?,?,?,?)').run(domain,epoch,operator,JSON.stringify(co));
 const insertRoute=()=>db.prepare('INSERT INTO isolated_fare_routes VALUES(?,?,?,?)').run(domain,epoch,route,operator);
 const rate=(amt=3,op=operator,signature='qa-board')=>db.prepare('INSERT INTO isolated_fare_rates VALUES(?,?,?,?,2,?,?,?,\'federal-coins\',?)')
 .run(domain,epoch,route,op,config.worldMs,config.worldMs+100000000,amt,signature);
 const cmd={op:'board',route,sequence:173};
 // Run actual admission with no opt-in as a rollback-only control.
 verifyBoundaries=(boardStatement,args)=>{
  db.exec('SAVEPOINT free_control');
  assert.ok(boardStatement.get(...args)?.seat);assert.equal(value('SELECT count(*) FROM wallet_ledger'),0);
  db.exec('ROLLBACK TO free_control; RELEASE free_control');
  insertRoute();
  assert.throws(()=>rate(4),/invalid-isolated-route-price/);assert.throws(()=>rate(3,'other'),/invalid-isolated-route-price/);
  assert.throws(()=>rate(3,operator,'qa-exec'),/invalid-isolated-route-price/);
  assert.throws(()=>boardStatement.get(...args),/isolated-fare-proof-or-price-missing/);
  assert.equal(value('SELECT count(*) FROM world63_confirmed_bus_rides'),0);
  rate();assert.throws(()=>rate(),/invalid-isolated-route-price|immutable-isolated-fare|UNIQUE/);
  assert.throws(()=>db.exec('UPDATE isolated_fare_rates SET amount=1'),/immutable-isolated-fare/);
  assert.throws(()=>boardStatement.get(...args),/insufficient-isolated-wallet/);
  assert.equal(value('SELECT count(*) FROM world63_confirmed_bus_rides'),0);
  assert.equal(value('SELECT count(*) FROM isolated_boarding_revenue'),0);
  db.prepare('INSERT INTO currency_issuance VALUES(?,?,?,?,?)').run('offline-finance-fixture',config.uid,config.uid,10,config.createdAt);
  db.exec("CREATE TEMP TRIGGER fail_synthetic_wallet BEFORE INSERT ON wallet_ledger BEGIN SELECT RAISE(ABORT,'fault'); END;");
  assert.throws(()=>boardStatement.get(...args),/fault/);assert.equal(value('SELECT balance FROM users'),10);
  assert.equal(value('SELECT count(*) FROM isolated_independent_board_receipts'),0);assert.equal(value('SELECT count(*) FROM isolated_boarding_revenue'),0);
  db.exec('DROP TRIGGER fail_synthetic_wallet');
 };
 const workerSource=`const {parentPort,workerData}=require('node:worker_threads'); const {DatabaseSync}=require('node:sqlite');
 const db=new DatabaseSync(workerData); db.exec('PRAGMA busy_timeout=1000; PRAGMA foreign_keys=ON;');parentPort.postMessage('ready');
 parentPort.once('message',({q,a})=>{try{const row=db.prepare(q).get(...a);parentPort.postMessage({inserted:!!row})}catch(e){parentPort.postMessage({error:String(e)})}db.close()});`;
 worker=new Worker(workerSource,{eval:true,workerData:path});await new Promise((r,j)=>{worker.once('message',r);worker.once('error',j)});
 const waited=await call({op:'wait',route,sequence:173});assert.equal(waited.state,'waiting',JSON.stringify(waited));
 let other;const reply=new Promise((r,j)=>{worker.once('message',v=>{other=v;r()});worker.once('error',j)});race=true;
 // First call warms the actual board owner's independent live catalog.
 // If it finds a stopped clear door already, run the same full test.
 let actual=await call(cmd),lastMotion=null;
 const clock=independent[isolatedD1ClockAuthority];
 // Derive the bounded dwell from the actual roster. The signal/collision
 // system may make only a subset of the scheduled dwell boardable.
 const closes=opens-run.open+run.close;
 while(race){
  const c=await clock.samplePhysical();
  assert.ok(c?.ok&&c.d1Proof, 'real private D1 sample unavailable');
  lastMotion=c.motionMs;
  if(c.motionMs>=closes-150)break;
  // Only fresh, physically unobstructed observations start another actual
  // admission attempt; the owner independently repeats BOTH door checks.
  // Sampling and setTimeout use the real SQLite wall; no time-step injection.
  if(c.motionMs>=opens&&observeIndependentStoppedDoor(g,run,stand,c)){
   actual=await call(cmd);
  }else await pause(Math.min(100,Math.max(20,opens-c.motionMs)));
 }
 if(guardError)throw guardError;
 assert.equal(race,false,JSON.stringify({actual,lastMotion,opens,closes}));
 await reply;
 assert.equal(other.error,undefined);assert.equal(Number(actual.ok)+Number(other.inserted),1,JSON.stringify([actual,other]));
 if(!actual.ok)actual=await call(cmd);
 assert.equal(actual.state,'riding',JSON.stringify([actual,other]));
 assert.equal((await call(cmd)).leaseId,actual.leaseId);db.close();db=new DatabaseSync(path);db.exec('PRAGMA foreign_keys=ON');
 assert.equal(value('SELECT count(*) FROM isolated_boarding_revenue'),1);assert.equal(value('SELECT count(*) FROM world63_confirmed_bus_rides'),1);
 assert.throws(()=>db.exec('INSERT OR REPLACE INTO isolated_boarding_revenue SELECT * FROM isolated_boarding_revenue'),/immutable-isolated-fare/);
 assert.equal(value('SELECT balance FROM users'),7);const rr=db.prepare('SELECT * FROM isolated_boarding_revenue').get();
 assert.deepEqual([rr.lease,rr.operator,rr.uid,rr.version,rr.amount],[actual.leaseId,operator,config.uid,2,3]);
 assert.equal(value('SELECT amount FROM wallet_ledger WHERE reference_id=?','isolated-bus:'+rr.receipt),-3);
 const pnl=await isolatedTransitBooks(fixtureDB(db),{epoch,domain,operator});
 assert.deepEqual([pnl.cash,pnl.revenue,pnl.netProfit,pnl.balanced],[34,3,3,true]);
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
});
