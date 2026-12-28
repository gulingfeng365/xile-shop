import test from 'node:test';import assert from 'node:assert/strict';
import {normalizeCleaningOwner,normalizeCleaningPilot,createCleaningPilotClient,confirmCleaningStep,runCleaningWalk,cleaningWalkLimit} from '../site/city2d-occupation-cleaning-pilot.js';
const id='local-10635-10690-0',scope='isolated-nonplayer-v1';
const envelope=(phase='cleaning-ready',changes={})=>{
 const atDrop=['disposal-ready','cleaning-complete'].includes(phase),done=phase==='cleaning-complete',cleaned=['patch-clean','disposal-transit','disposal-ready','cleaning-complete'].includes(phase);
 const j={workOrder:'order-1',room:'district-1-9:1',dirt:cleaned?0:60,clothCharges:cleaned?0:3,bags:done?0:1,wasteHeld:done?0:cleaned?60:0,wasteCollected:done?60:0,completed:done,
 patch:[300,420],collectionPoint:[205,245],collectionPointKind:'approved-synthetic-point-near-mapped-counter',ledger:'isolated-cleaning-only',...changes};
 return {ok:true,scope,kind:'cleaning',formal:false,workerSelection:id,capabilities:({'cleaning-ready':['cleaning-clean'],'cleaning-transit':['cleaning-walk'],'patch-clean':['cleaning-return'],'disposal-transit':['cleaning-return-walk'],'disposal-ready':['cleaning-dispose']}[phase]??[]),
 cleaning:{ok:true,formal:false,clock:'private-discrete-test-clock',worker:{localId:id,phase,room:j.room,role:'保洁员',actualWorkplace:true,x:atDrop?205:300,y:atDrop?245:420},job:j,
 service:done?{label:'清洁及废弃物交接',completedShift:false,payable:false}:null}};
};
test('valid scope; no service before actual work or wrong ledger; persisted receipt required',()=>{
 for(const change of [v=>v.scope='formal',v=>v.formal=true,v=>v.kind='clinic',v=>v.cleaning=null,v=>v.cleaning.worker.actualWorkplace=false,v=>v.cleaning.worker.localId='local-1-2-0',
  v=>v.cleaning.worker.x=10,v=>v.cleaning.job.ledger='formal',v=>v.cleaning.job.collectionPointKind='formal-bin',v=>v.cleaning.job.clothCharges=-1,v=>v.capabilities=['cleaning-clean','cleaning-clean']]){
  const v=envelope();change(v);assert.equal(normalizeCleaningPilot(v),null)
 }
 const done=envelope('cleaning-complete');done.cleaning.service=null;assert.equal(normalizeCleaningPilot(done),null);
 assert.ok(normalizeCleaningOwner(done.cleaning,id,false),'action replay with null service must be checked by GET');
});
test('no client-invented capability; no cleaning/disposal without appropriate supplies',()=>{
 const a=envelope();a.capabilities=['cleaning-dispose'];assert.deepEqual(normalizeCleaningPilot(a).actions,[]);
 a.capabilities=['cleaning-clean'];a.cleaning.job.clothCharges=0;assert.deepEqual(normalizeCleaningPilot(a).actions,[]);
 const b=envelope('disposal-ready',{bags:0});assert.deepEqual(normalizeCleaningPilot(b).actions,[]);
});
test('real work consumes exactly one cloth, removes dirt, holds matching waste',()=>{
 const a=normalizeCleaningPilot(envelope()),v=envelope('cleaning-ready',{dirt:35,clothCharges:2,wasteHeld:25}),b=normalizeCleaningPilot(v),r=normalizeCleaningOwner(v.cleaning,id);
 assert.ok(confirmCleaningStep(a,b,'cleaning-clean',r));assert.equal(confirmCleaningStep(a,b,'cleaning-clean',{...r,job:{...r.job,held:24}}),false);
 const bad=envelope('cleaning-ready',{dirt:35,clothCharges:2,wasteHeld:20}),badView=normalizeCleaningPilot(bad);assert.equal(confirmCleaningStep(a,badView,'cleaning-clean',normalizeCleaningOwner(bad.cleaning,id)),false)
});
test('disposal completes only with GET verified service and preserved waste; replay receipt may omit service',()=>{
 const a=normalizeCleaningPilot(envelope('disposal-ready')),v=envelope('cleaning-complete'),b=normalizeCleaningPilot(v);v.cleaning.service=null;
 assert.ok(confirmCleaningStep(a,b,'cleaning-dispose',normalizeCleaningOwner(v.cleaning,id,false)));
 assert.equal(confirmCleaningStep(a,{...b,service:null},'cleaning-dispose',normalizeCleaningOwner(v.cleaning,id,false)),false);
 const bad=envelope('cleaning-complete',{wasteCollected:59}),x=normalizeCleaningPilot(bad);
 assert.equal(confirmCleaningStep(a,x,'cleaning-dispose',normalizeCleaningOwner(bad.cleaning,id)),false)
});
test('same-origin endpoint, exact three-field payload, no arbitrary coordinates/consumables/permission',async()=>{
 assert.throws(()=>createCleaningPilotClient({endpoint:'https://not-allowed.example/api/world/world63/pop-service-pilot'}));
 const calls=[],client=createCleaningPilotClient({endpoint:'/api/world/world63/pop-service-pilot',send:async(path,q)=>{calls.push(q);return {status:200,json:async()=>q.method==='POST'?{ok:true,scope,cleaning:envelope().cleaning}:envelope()}}});
 assert.ok(await client.read());await client.perform('cleaning-clean',id,'request-0000000000');
 assert.deepEqual(JSON.parse(calls[1].body),{action:'cleaning-clean',selection:id,requestId:'request-0000000000'});
 assert.equal(calls[1].redirect,'error');await assert.rejects(client.perform('settle-wage',id,'request-0000000000'));
});
function runner(mode){
 let count=0,calls=[],stop=false;
 const state=()=>{const v=envelope('cleaning-transit');v.cleaning.worker.x=count;return normalizeCleaningPilot(v)};
 const client={read:async()=>{calls.push('GET');return state()},perform:async(op)=>{calls.push(op);if(mode!=='stuck')count++;return mode==='lost'?{status:503}:{status:200,accepted:true,receipt:state()}}};
 return {client,calls,get count(){return count},get stop(){return stop},halt:()=>{stop=true}}
}
test('only walking is batchable, cap, POST/GET pair, immediate stop',async()=>{
 const x=runner(),a=await runCleaningWalk({client:x.client,selection:id,action:'cleaning-walk',uuid:()=>String(x.count),pause:async()=>{}});
 assert.equal(a.done,cleaningWalkLimit);assert.deepEqual(x.calls,['GET',...Array.from({length:cleaningWalkLimit},()=>['cleaning-walk','GET']).flat()]);
 const y=runner(),b=await runCleaningWalk({client:y.client,selection:id,action:'cleaning-walk',uuid:()=>String(y.count),pause:async()=>{},canContinue:()=>!y.stop,update:r=>{if(r.done===2)y.halt()}});
 assert.equal(b.done,2);assert.equal(y.count,2);
 for(const action of ['cleaning-clean','cleaning-dispose'])await assert.rejects(runCleaningWalk({client:x.client,action}));
});
test('unchanged motion and uncertain request stop; same ID preserved when ambiguous',async()=>{
 for(const mode of ['stuck','lost']){
  const x=runner(mode),v=await runCleaningWalk({client:x.client,selection:id,action:'cleaning-walk',uuid:()=> 'request-0000000000',pause:async()=>{}});
  assert.equal(v.done,0);assert.equal(v.reason,'unconfirmed');assert.equal(x.calls.filter(q=>q==='cleaning-walk').length,1);
  if(mode==='lost')assert.equal(v.pending.requestId,'request-0000000000')
 }
});
