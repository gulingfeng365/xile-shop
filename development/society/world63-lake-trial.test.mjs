import {physique} from '../../site/city2d-body.js';
import {footGait} from '../../site/city2d-journey-guide.js';
import {lakePace} from '../../site/city2d-geometry.js';
import {sceneCondition} from './player-scene-condition.mjs';
import {createLakeStreamHost} from "./world63-lake-stream.mjs";
import {beginTrialLakeMotion} from './world63-lake-motion.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {settleTrialLake} from './world63-lake-trial.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';

const world=expand(region(simulate(12)),12,()=>{});
const at=1700000300000,from=at-300000,start=[(coreI+1)*width+420,streetTop(coreJ+1)+343];
const trial={uid:'fictional-trial',cid:'trial-life',generation:3};
const exposureId='lake-trial-sample';
function setup(t){
 const {db,XILE_DB:store}=sandbox();
 t.after(()=>db.close());
 const player={cid:trial.cid,generation:3,health:6,fitness:40,vitals:{natural:4,
  protection:{key:'coat',max:12,durability:12},armor:{head:{key:'helmet',max:16,durability:8}}},
  bag:{corn:12},armory:{worn:'test'}};
 store.batch(writeState(store,{now:at,people:{[trial.uid]:player,other:{...player,cid:'other-life'}},
  npcs:[],firms:[{cash:50}],cases:[],projects:[]},1));
 const trace={actor:trial.uid,cid:trial.cid,generation:trial.generation,sequence:1,
  exposureId,kind:'continuous-foot-immersion',worldVersion:1,room:'street',clockRevision:17,
  from,at,segments:[{start,end:start,motion:'held',from,to:at}]};
 const authority={officialWorld:world,lookup:async()=>trace};
 const server={trial:{...trial},clock:{worldMs:at,revision:17,paused:false,rate:50},authority};
 const run=(uid=trial.uid)=>settleTrialLake(store,uid,exposureId,server);
 const read=async()=> (await readState(store)).state;
 const receipts=()=>db.prepare('SELECT actor,delta,version FROM society_receipts ORDER BY version').all()
  .map(r=>[r.actor,r.delta,r.version]);
 return {server,trace,db,run,read,receipts,store};
}
test('only the scoped life receives nonlethal water loss, with exact single-use compensation',async t=>{
 const {read,run,receipts}=setup(t);
 const before=await read(),result=await run();
 assert.equal(result.applied,true);
 const after=await read(),p=after.people[trial.uid];
 assert.equal(p.health,1);
 assert.equal(p.vitals.natural,0);
 assert.equal(p.lakeExposure.rescue,'assisted-return');
 assert.equal(p.sceneHazard.rescue.stage,'assisted-return');
 const expected=structuredClone(before.people[trial.uid]);
 Object.assign(expected,{health:1,lakeExposure:p.lakeExposure,sceneHazard:p.sceneHazard});
 expected.vitals.natural=0;
 assert.deepEqual(p,expected);
 assert.deepEqual(after.people.other,before.people.other);
 assert.deepEqual(after.firms,before.firms);
 assert.equal((await run()).applied,false);
 assert.equal((await result.rollback()).applied,true);
 assert.deepEqual(await read(),before);
 assert.equal((await result.rollback()).applied,false);
 assert.deepEqual(receipts(),[['',0,2],['',0,3]]);
});
test('identity, life, clock and movement evidence are required even on the test account',async t=>{
 const {read,run,server,trace,receipts}=setup(t);
 const before=await read();
 assert.equal((await run('other')).applied,false);
 server.trial.generation++;
 assert.equal((await run()).applied,false);
 server.trial.generation--;
 trace.actor='other';
 assert.equal((await run()).applied,false);
 trace.actor=trial.uid;
 server.clock.paused=true;
 assert.equal((await run()).applied,false);
 server.clock.paused=false;
 trace.segments[0].from++;
 assert.equal((await run()).applied,false);
 delete server.authority;
 assert.equal((await run()).applied,false);
 assert.deepEqual(receipts(),[]);
 assert.deepEqual(await read(),before);
});
test('loss of the last write rolls back the injury and its receipt',async t=>{
 const {read,run,db,receipts}=setup(t),before=await read();
 db.exec("CREATE TRIGGER fail_final BEFORE UPDATE ON society_world BEGIN SELECT RAISE(ABORT,'fixture'); END");
 assert.equal((await run()).applied,false);
 assert.deepEqual(await read(),before);
 assert.deepEqual(receipts(),[]);
});
test('concurrent settlement wins once and later gameplay precludes stale undo',async t=>{
 const {run,db,read,receipts}=setup(t);
 const pair=await Promise.all([run(),run()]);
 assert.equal(pair.filter(p=>p.applied).length,1);
 db.exec('UPDATE society_world SET version=version+1');
 assert.equal((await pair.find(p=>p.applied).rollback()).applied,false);
 assert.equal((await read()).people[trial.uid].health,1);
 assert.deepEqual(receipts(),[['',0,2]]);
});
test('a restored dual-phase snapshot cannot reuse its already compensated exposure',async t=>{
 const {run,server,read,trace,receipts}=setup(t),before=await read();
 Object.assign(server.clock,{protocol:'world63-dual-phase-v1',motionMs:70000,rate:1.5});
 const saved=await run();
 assert.equal(saved.applied,true);
 assert.equal((await saved.rollback()).applied,true);
 trace.worldVersion=3;
 trace.sequence++;
 assert.equal((await run()).applied,false);
 assert.deepEqual(await read(),before);
 assert.deepEqual(receipts(),[['',0,2],['',0,3]]);
});
test('a role edit while waiting for proof cannot be overwritten even at the same world version',async t=>{
 const {run,server,read,trace,receipts,db}=setup(t);
 server.authority.lookup=async()=>{
  db.prepare("UPDATE society_entities SET body=json_set(body,'$.bag.corn',99) WHERE kind='people' AND entity_id=?").run(trial.uid);
  return trace;
 };
 assert.equal((await run()).applied,false);
 const actor=(await read()).people[trial.uid];
 assert.equal(actor.bag.corn,99);
 assert.equal(actor.health,6);
 assert.deepEqual(receipts(),[]);
});

async function motionFixture(t,changes={}){
 const f=setup(t);
 const player=(await f.read()).people[trial.uid];
 const initial={...f.server.clock,worldMs:from};
 const cfg={player,trial,anchor:[...start],version:1,exposureId,sequence:1,
  officialWorld:world,clock:initial,...changes};
 const path=beginTrialLakeMotion(cfg);
 return {...f,path,cfg,frame:ms=>({...initial,worldMs:from+ms*50})};
}
test('60 server ticks steer a bounded path and settle exactly once through the existing official geometry',async t=>{
 const {path,frame,server,run,read,cfg}=await motionFixture(t);
 cfg.anchor[0]+=10000;
 for(let n=1;n<=60;n++)assert.equal(path.step(frame(n*100),n<11?[1,1]:[0,0]),true);
 server.authority=path.seal();
 const ref={exposureId,worldVersion:1,clockRevision:17};
 const record=server.authority.lookup(ref);
 assert.ok(Object.isFrozen(record.segments));
 assert.equal(record.segments.length,60);
 assert.deepEqual(record.segments[0].start,start);
 const end=record.segments.at(-1).end;
 assert.ok(Math.hypot(end[0]-start[0],end[1]-start[1])<15);
 assert.equal(server.authority.lookup({...ref,worldVersion:2}),null);
 assert.equal(path.seal(),null);
 assert.equal((await run()).applied,true);
 assert.equal((await read()).people[trial.uid].health,1);
});
test('pause, clock change, missed movement, repeated tick or unsupported control cancels the entire interval',async t=>{
 for(const [ms,patch,axis] of [[200,{paused:true},[0,0]],[200,{revision:18},[0,0]],
  [351,{},[0,0]],[100,{},[0,0]],[200,{},[Infinity,1]],[200,{},[1,1,1]],[200,{},[2,0]]]){
  const {path,frame}=await motionFixture(t);
  assert.ok(path.step(frame(100),[1,0]));
  assert.equal(path.step({...frame(ms),...patch},axis),false);
  assert.equal(path.step(frame(200),[0,0]),false);
  assert.equal(path.seal(),null);
 }
});
test('a path beginning outside the real lake is not settlement evidence',async t=>{
 const {path,frame,server,run,receipts}=await motionFixture(t,{anchor:[start[0]+500,start[1]]});
 for(let n=1;n<=60;n++)assert.ok(path.step(frame(n*100),[0,0]));
 server.authority=path.seal();
 assert.equal((await run()).applied,false);
 assert.deepEqual(receipts(),[]);
});
test('dual-phase time measures swimming by motion and damage by the world clock',async t=>{
 const clock={worldMs:from,protocol:'world63-dual-phase-v1',revision:17,rate:1.5,paused:false,motionMs:0};
 const {path,cfg}=await motionFixture(t,{clock});
 for(let n=1;n<=10;n++)assert.ok(path.step({...clock,worldMs:from+150*n,motionMs:100*n},[1,0]));
 const r=path.seal().lookup({exposureId,worldVersion:1,clockRevision:17});
 const distance=r.segments.at(-1).end[0]-start[0];
 assert.ok(distance>8&&distance<15);
 assert.equal(r.at-r.from,1500);
 const bad=beginTrialLakeMotion(cfg);
 assert.equal(bad.step({...clock,worldMs:from+10000,motionMs:100},[1,0]),false);
 assert.equal(bad.seal(),null);
 assert.equal(beginTrialLakeMotion({...cfg,player:{...cfg.player,cid:'other'}}),null);
});

async function feed(t){
 const f=await motionFixture(t);
 const tick={...trial,room:'street',mode:'foot',tick:0,version:1,foot:start,player:f.cfg.player,clock:f.frame(0)};
 const host=createLakeStreamHost({trial,officialWorld:world,readTick:()=>tick,db:f.store});
 function step(axis=[0,0]){
  tick.tick++;tick.clock=f.frame(tick.tick*100);
  return host.steer(axis);
 }
 return {...f,tick,host,step};
}
test('a split water record cannot start a new stream as if sequence zero',async t=>{
 const {host,tick,receipts}=await feed(t);
 const mark={at:from,sequence:3,trained:false,exposure:100};
 tick.player={...tick.player,sceneHazard:{cid:trial.cid,generation:trial.generation,water:mark},
  lakeExposure:{cid:trial.cid,generation:trial.generation,...mark,sequence:4}};
 assert.equal(host.begin(),false);
 assert.deepEqual(receipts(),[]);
 // Failed admission did not consume the tick. A valid old single record can begin.
 delete tick.player.lakeExposure;
 assert.equal(host.begin(),true);
 host.cancel();
});
test('private stream binds server pose, life and 60 inputs, one concurrent settlement and guarded rollback',async t=>{
 const {host,read,receipts,step,tick}=await feed(t);
 const before=await read();
 assert.ok(host.begin());
 const pace=footGait({stride:physique(tick.player,from)}).walking*
  lakePace({kind:'deep'},sceneCondition(tick.player,from).swimTrained);
 for(let n=1;n<=60;n++){
  tick.foot=[start[0]+Math.min(7,n)*pace/10,start[1]];
  assert.ok(step(n<8?[1,0]:[0,0]));
 }
 const [ok,replay]=await Promise.all([host.settle(),host.settle()]);
 assert.equal(ok.applied,true,ok.reason);
 assert.equal(replay.applied,false);
 const after=await read(),p=after.people[trial.uid];
 assert.equal(p.health,1);
 assert.equal(p.vitals.natural,0);
 assert.deepEqual(p.vitals.armor,before.people[trial.uid].vitals.armor);
 assert.deepEqual(after.people.other,before.people.other);
 assert.equal((await ok.rollback()).applied,true);
 assert.equal((await ok.rollback()).applied,false);
 assert.deepEqual(await read(),before);
 assert.deepEqual(receipts(),[['',0,2],['',0,3]]);
 assert.equal(host.begin(),false);
});
test('no client pose, skipped ticks, life switch, stale origin or two-sample settlement',async t=>{
 for(const patch of [{tick:3},{generation:4},{uid:'other'},{cid:'other-life'},{mode:'car'},{version:2},{room:'home'}]){
  const {host,step,tick,receipts}=await feed(t);
  assert.ok(host.begin());assert.ok(step());
  Object.assign(tick,patch);
  assert.equal(step(),false);
  assert.equal((await host.settle()).applied,false);
  assert.deepEqual(receipts(),[]);
 }
 for(const bad of [{x:0,y:0},[1,0,1],[0,NaN],Object.assign([1,0],{at:1})]){
  const {host,step}=await feed(t);
  assert.ok(host.begin());assert.equal(step(bad),false);
 }
 const {host,step,tick}=await feed(t);
 tick.foot=undefined;
 assert.equal(host.begin(),false);
 tick.foot=[0,0];assert.equal(host.begin(),false);
 tick.foot=start;assert.ok(host.begin());
 assert.ok(step());assert.ok(step());
 assert.equal((await host.settle()).applied,false);
});
test('reject changed persisted swimmer or revoked identity at final lookup',async t=>{
 for(const revoke of [true,false]){
  const {host,db,step,tick,receipts}=await feed(t);
  assert.ok(host.begin());
  for(let i=0;i<60;i++)assert.ok(step());
  if(revoke)tick.uid='other';
  else db.prepare("UPDATE society_entities SET body=json_set(body,'$.fitness',81) WHERE entity_id=?").run(trial.uid);
  assert.equal((await host.settle()).applied,false);
  assert.deepEqual(receipts(),[]);
 }
});

test('server foot must match each simulated endpoint and remain valid at lookup',async t=>{
 for(const late of [false,true])for(const pose of [undefined,[NaN,0],[start[0]+1,start[1]]]){
  const {host,tick,step,receipts,read}=await feed(t);
  const before=await read();
  assert.ok(host.begin());
  for(let n=0;n<(late?60:3);n++)assert.ok(step());
  tick.foot=pose;
  if(!late)assert.equal(step(),false);
  assert.equal((await host.settle()).applied,false);
  assert.deepEqual(receipts(),[]);
  assert.deepEqual(await read(),before);
 }
 const {host,step}=await feed(t);
 assert.ok(host.begin());
 assert.equal(step([1,0]),false,'a stale foot cannot attest movement');
});

test('cancelling an in-flight lake settlement before dispatch leaves no effect or receipt',async t=>{
 for(const mode of ['cancel','life','foot','clock','generation','paused']){
  const {host,step,tick,read,receipts}=await feed(t);
  const before=await read();
  assert.ok(host.begin());
  const pace=footGait({stride:physique(tick.player,from)}).walking*lakePace({kind:"deep"},sceneCondition(tick.player,from).swimTrained);
  tick.foot=[start[0]+pace/10,start[1]];
  assert.ok(step([1,0]));
  for(let n=1;n<60;n++)assert.ok(step());
  const pending=host.settle();
  if(mode==='cancel')host.cancel();
  else{
   const first=tick.player;
   let reads=0;
   Object.defineProperty(tick,'player',{get(){
    if(++reads===1)queueMicrotask(()=>{
     if(mode==='life')tick.cid='next-life';
     if(mode==='foot')tick.foot=[start[0]+5,start[1]];
     if(mode==='clock')tick.clock={...tick.clock,worldMs:tick.clock.worldMs+1};
     if(mode==='generation')tick.generation++;
     if(mode==='paused')tick.clock={...tick.clock,paused:true};
    });
    return first;
   }});
  }
  assert.equal((await pending).applied,false,mode);
  assert.deepEqual(receipts(),[]);
  assert.deepEqual(await read(),before);
 }
});
