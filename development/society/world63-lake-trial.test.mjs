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
 return {server,trace,db,run,read,receipts};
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
