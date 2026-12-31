import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {createLakePatrol,lakePatrolCondition} from './world63-lake-patrol.mjs';

const world=expand(region(simulate(12)),12,()=>{});
const x=(coreI+1)*width+420,y=streetTop(coreJ+1)+343;
const trial={uid:'u',cid:'a',generation:3},digest='a'.repeat(64);
const start=1700000000000;
function setup(t,opts={}){
 const env=sandbox(),{db,XILE_DB:store}=env;
 t.after(()=>db.close());
 // Same committed-foot columns as the independent bus motion integration.
 db.exec('CREATE TABLE world63_bus_motion(uid,cid,generation,world_epoch,topology,revision,seq,receipt,world_ms,motion_ms,x,y,lease,PRIMARY KEY(uid,cid,generation,world_epoch))');
 db.prepare('INSERT INTO world63_bus_motion VALUES(?,?,?,?,?,?,?,?,?,?,?,?,NULL)')
  .run('u','a',3,'epoch',digest,2,0,'initial',start,0,x,opts.y??y);
 const p={cid:'a',generation:3,fitness:55,health:6,vitals:{natural:4,armor:{head:{key:'cap',max:10,durability:7}}},...opts.player};
 const initial={people:{u:p,other:{cid:'other',health:9}},firms:[],npcs:[],cases:[],projects:[],now:start};
 store.batch(writeState(store,initial,1));
 const clock={worldMs:start,motionMs:0,revision:2,protocol:dualPhaseV1,paused:false,rate:opts.rate??50};
 const a={ok:true,...trial,worldEpoch:'epoch',clock};
 const service=createLakePatrol({trial,db:store,digest,world,clearPath:opts.clearPath??(()=>true),
  sessionActor:async()=>({...a,expectedVersion:db.prepare('SELECT version FROM society_world').get().version})});
 const pose=()=>db.prepare('SELECT * FROM world63_bus_motion').get();
 function tick(ms=250){
  clock.motionMs+=ms;clock.worldMs+=ms*clock.rate;
  db.prepare("UPDATE society_world SET body=json_set(body,'$.now',?)").run(clock.worldMs);
 }
 const send=(direction,extra)=>service(null,env,{direction,sequence:pose().seq+1,...extra});
 async function step(direction){
  tick();const q=await send(direction);assert.equal(q.ok,true,q.code);return q;
 }
 const read=async()=> (await readState(store)).state.people;
 return {a,db,clock,send,pose,tick,step,read};
}

test('conflicting exposure never restarts settlement or blocks a guarded return to shore',async t=>{
 const identity={cid:trial.cid,generation:trial.generation};
 const mark={at:start,sequence:4,trained:false,exposure:299000,zone:'deep-lake'};
 const player={sceneHazard:{...identity,water:mark},lakeExposure:{...identity,...mark,sequence:5}};
 const f=setup(t,{player});
 const before=await f.read(),pose=f.pose();
 f.tick();
 const denied=await f.send('hold');
 assert.deepEqual(denied,{ok:false,code:'water-cursor-conflict'});
 assert.deepEqual(await f.read(),before);
 assert.deepEqual(f.pose(),pose);
 assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM society_receipts').get().n,0);
 // Same unconsumed tick. No new time, destination or sequence from the client.
 let step=await f.send('help');
 assert.equal(step.assist,'returning');
 for(let n=0;n<60&&step.assist!=='ashore';n++)step=await f.step('hold');
 assert.equal(step.assist,'ashore');
 const {u}=await f.read();
 assert.deepEqual(u.lakeExposure,before.u.lakeExposure);
 assert.deepEqual(u.sceneHazard.water,before.u.sceneHazard.water);
 assert.equal(u.sceneHazard.lakeAssist,undefined);
 assert.equal(u.health,before.u.health);
 assert.deepEqual(u.vitals,before.u.vitals);
});
test('legacy dedicated rescue reaches shore once even if the other saved sequence disagrees',async t=>{
 const id={cid:trial.cid,generation:trial.generation};
 const mark={sequence:5,at:start,trained:false,exposure:0};
 const player={health:1,lakeExposure:{...id,...mark,rescue:'assisted-return'},
  sceneHazard:{...id,water:{...mark,sequence:4}}};
 const f=setup(t,{player});
 let result=await f.step('hold');
 assert.equal(result.assist,'returning');
 for(let n=0;n<60&&result.assist!=='ashore';n++)result=await f.step('hold');
 assert.equal(result.assist,'ashore');
 const {u}=await f.read();
 assert.equal(u.health,36);
 assert.equal(u.sceneHazard.care.sequence,1);
 assert.equal(u.sceneHazard.water.sequence,4);
 assert.equal(u.lakeExposure.sequence,5);
 assert.equal(u.lakeExposure.at,start);
 assert.equal(u.lakeExposure.rescue,null);
 assert.equal(result.condition.waterRescue,undefined);
 f.tick();
 assert.equal((await f.send('help')).ok,false);
 assert.deepEqual((await f.read()).u,u);
});

test('legacy rescue is private, current and cannot supersede a later recovery',()=>{
 const id={cid:trial.cid,generation:trial.generation};
 const mark={...id,sequence:3,at:start-10,rescue:'assisted-return'};
 const p={...id,health:1,vitals:{natural:0},lakeExposure:mark};
 const snapshot=JSON.stringify(p);
 const view=actor=>lakePatrolCondition(actor,start);
 assert.equal(view(p).waterRescue,'assisted-return');
 assert.equal(view({...p,lakeExposure:null,sceneHazard:{...id,water:mark}}).waterRescue,'assisted-return');
 for(const edit of [{generation:4},{health:2},{lakeExposure:{...mark,at:start+1}},
  {sceneHazard:{...id,care:{sequence:1,at:start-5}}},
  {formalClinicReceipts:[{...id,schema:'world63-formal-clinic-receipt-v1',formal:true,
   hospitalPresenceVerified:true,careKind:'existing-hospital-care',settlement:'existing-society-receipt',
   healthBefore:1,healthAfter:36,worldMs:start-3}]}])
  assert.equal(view({...p,...edit}).waterRescue,undefined);
 assert.equal(JSON.stringify(p),snapshot);
 for(const key of ['sceneHazard','cid','generation','lakeExposure','formalClinicReceipts'])assert.equal(Object.hasOwn(view(p),key),false);
});

test('single-life emergency: server movement, shield then health, rescue across ticks and one care on dry ground',async t=>{
 const f=setup(t);
 for(let n=1;n<24;n++)assert.equal((await f.step('hold')).condition.health.value,6);
 const incident=await f.step('hold');
 assert.equal(incident.condition.health.value,1);
 assert.equal(incident.condition.waterRescue,'assisted-return');
 assert.equal(incident.assist,'returning');
 assert.equal((await f.read()).u.vitals.natural,0);
 const path=[];
 for(let n=0;n<60;n++){
  const before=f.pose(),r=await f.step('north');
  assert.ok(Math.hypot(r.x-before.x,r.y-before.y)<=10);
  path.push(r.zone);
  if(r.assist==='ashore')break;
  assert.equal(r.condition.health.value,1);
 }
 assert.ok(path.includes('shore'));
 assert.equal(path.at(-1),'dry');
 const {u,other}=await f.read();
 assert.equal(u.health,36);assert.equal(u.vitals.natural,10);
 assert.equal(u.vitals.armor.head.durability,7);
 assert.equal(u.cid,'a');assert.equal(u.generation,3);
 assert.equal(u.sceneHazard.rescue,undefined);
 assert.equal(u.sceneHazard.lakeAssist,undefined);
 assert.deepEqual(other,{cid:'other',health:9});
 f.tick();assert.equal((await f.send('help')).ok,false);
 assert.equal((await f.read()).u.health,36);
});

test('voluntary help before exhaustion cannot mint HP or natural shield, winded swimmers receive assistance',async t=>{
 for(const winded of [true,false]){
  const f=setup(t,{y:y+102,player:winded?{effort:{at:start,reserve:0,tired:true,running:false}}:{}});
  let r=await f.step(winded?'hold':'help');
  assert.equal(r.assist,'returning');
  for(let i=0;i<15&&r.assist!=='ashore';i++)r=await f.step('hold');
  assert.equal(r.assist,'ashore');
  assert.equal((await f.read()).u.health,6);
  assert.equal((await f.read()).u.vitals.natural,4);
 }
});

test('deep interval honors server-bound swimming qualification and world time, not motion alone',async t=>{
 for(const [rate,actorCid,expected] of [[50,'a',6],[50,'wrong',1],[1.5,'wrong',6]]){
  const f=setup(t,{rate,player:{swimming:{actorCid,generation:3,certifiedAt:start,trained:true}}});
  for(let n=0;n<24;n++)await f.step('hold');
  assert.equal((await f.read()).u.health,expected);
 }
});

test('walk from dry park through the actual shallows to deep water, no land or shore debit',async t=>{
 const f=setup(t,{y:y+127});
 const zones=[];
 for(let n=0;n<23;n++){
  const r=await f.step('north');zones.push(r.zone);
  if(r.zone==='deep')break;
 }
 assert.ok(zones.includes('shore'));assert.equal(zones.at(-1),'deep');
 assert.equal((await f.read()).u.sceneHazard,undefined);
});

test('reject client pose, stale life, paused clocks, missed ticks, seat conflicts and obstacles',async t=>{
 for(const attack of ['pose','clock','identity','seat','stale','obstacle','gap','revoked']){
  const f=setup(t,{clearPath:()=>attack!=='obstacle'});
  f.tick(attack==='gap'?300:250);
  if(attack==='clock')f.clock.paused=true;
  if(attack==='identity')f.a.generation++;
  if(attack==='revoked')f.a.ok=false;
  if(attack==='seat')f.db.exec("UPDATE world63_bus_motion SET lease='leased'");
  if(attack==='stale')f.db.exec("UPDATE world63_bus_motion SET revision=9");
  const before=await f.read();
  assert.equal((await f.send('help',attack==='pose'?{x,y}:{})).ok,false,attack);
  assert.equal(f.pose().seq,0);assert.deepEqual(await f.read(),before);
 }
});

test('duplicate sessions win once and failed world commit rolls back receipt, injury and foot',async t=>{
 const f=setup(t);
 f.tick();
 const results=await Promise.all([f.send('hold'),f.send('hold')]);
 assert.equal(results.filter(v=>v.ok).length,1);
 assert.equal(f.pose().seq,1);
 f.tick();
 const before=await f.read();
 f.db.exec("CREATE TRIGGER stop BEFORE UPDATE ON society_world BEGIN SELECT RAISE(ABORT,'stop'); END");
 assert.equal((await f.send('help')).ok,false);
 assert.equal(f.pose().seq,1);assert.deepEqual(await f.read(),before);
 assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM society_receipts').get().n,1);
});

test('a missed interval can only resync the persisted pose, with no backfill and no cancellation of aid',async t=>{
 const f=setup(t);
 const r=await f.step('help');
 f.tick(60000);
 assert.equal((await f.send('north')).ok,false);
 const next=await f.send('resume');
 assert.equal(next.ok,true);
 assert.equal(next.x,r.x);
 assert.equal(next.y,r.y);
 assert.equal(next.assist,'returning');
 assert.deepEqual(next.condition,r.condition);
 assert.equal((await f.step('hold')).assist,'returning');
});

test('changing an accepted foot or equipment during the async clearance check invalidates the entire old tick',async t=>{
 for(const sql of ["UPDATE world63_bus_motion SET receipt='new-foot'",
  "UPDATE society_entities SET body=json_set(body,'$.vitals.natural',12) WHERE entity_id='u'"]){
  const f=setup(t,{clearPath:async()=>{f.db.exec(sql);return true}});
  f.tick();
  assert.equal((await f.send('hold')).ok,false);
  assert.equal(f.pose().seq,0);
  assert.equal((await f.read()).u.sceneHazard,undefined);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM society_receipts').get().n,0);
 }
});

test('recovered swimmer stays in place after 120 committed motion seconds across a clock revision',async t=>{
 const f=setup(t,{y:y+102,player:{health:100,energy:90,effort:{
  at:start-6000000,motionAt:0,motionRevision:1,running:false,tired:true,reserve:0,strain:0
 }}});
 f.clock.motionMs=120000;
 f.db.prepare('UPDATE world63_bus_motion SET motion_ms=?').run(120000);
 const r=await f.step('hold');
 assert.equal(r.assist,null);
 assert.equal(r.y,y+102);
});
