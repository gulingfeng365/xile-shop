import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld63SwimTrainingCandidate,isolatedSwimTrainingPolicy} from './world63-swim-training-candidate.mjs';
import {sceneCondition} from './player-scene-condition.mjs';

const stage=Object.freeze({stageId:'fictional-swim-class-A',issuerId:'fixture-stage-observer'});
const epoch=Object.freeze({id:'fixture-epoch-one',at:1000});
const boundLife=Object.freeze({key:'preview-account-A',cid:'preview-CID-A',generation:3});
const savedPerson=Object.freeze({cid:boundLife.cid,generation:boundLife.generation,health:74,
 vitals:Object.freeze({natural:19}),possessions:Object.freeze({keepsake:1}),lifeStatus:'active'});
const worldMs=1250;
const result=(eventId,outcome='passed',edit={})=>Object.freeze({eventId,outcome,
 op:'swim-training-result',...stage,actor:boundLife,epoch,completedAt:1200,verification:'verified',...edit});
function fixture(person=savedPerson){
 let head={version:5,actorKey:boundLife.key,epoch,clock:{worldMs,revision:2},
  state:{now:worldMs,people:{[boundLife.key]:person}}};
 const results=new Map();
 const calls=[];
 let override;
 const current=()=>head;
 const stamp=(...args)=>{const r=result(...args);results.set(r.eventId,r);return r};
 const make=(lookup=async ref=>{calls.push(ref);return override?override(ref):results.get(ref.eventId)})=>
  createWorld63SwimTrainingCandidate({policy:isolatedSwimTrainingPolicy,stage,readHead:current,lookup});
 const accept=proposal=>{
  if(!proposal.proposed||proposal.expectedVersion!==head.version||
     proposal.fence.actor.cid!==head.state.people[head.actorKey]?.cid||
     proposal.fence.actor.generation!==head.state.people[head.actorKey]?.generation||
     proposal.fence.epoch.id!==head.epoch.id||proposal.fence.clockRevision!==head.clock.revision)return false;
  head={...head,version:head.version+1,state:proposal.state};return true;
 };
 return {run:make(),make,accept,stamp,current,calls,override:x=>{override=x},
  change:fn=>{head=fn(head)},clone:()=>{head=JSON.parse(JSON.stringify(head));}};
}

test('only a matched verified result proposes a durable positive game qualification, never touching life or possessions',async()=>{
 const f=fixture();f.stamp('verified-run-one');
 const p=await f.run('verified-run-one');
 assert.equal(p.proposed,true);assert.equal(p.qualification,'trained');assert.equal(p.qualificationGranted,true);
 assert.deepEqual(f.calls[0].actor,boundLife);assert.deepEqual(f.calls[0].epoch,epoch);
 assert.equal(p.expectedVersion,5);assert.equal(f.current().state.people[boundLife.key].swimming,undefined);
 assert.equal(f.accept(p),true);
 const actor=f.current().state.people[boundLife.key];
 assert.deepEqual(actor.swimming,{actorCid:boundLife.cid,generation:boundLife.generation,certifiedAt:1200,
  trained:true,...stage,epochId:epoch.id,resultEventId:'verified-run-one'});
 assert.equal(sceneCondition(actor,worldMs).swimTrained,true);
 assert.equal(actor.health,savedPerson.health);assert.strictEqual(actor.vitals,savedPerson.vitals);
 assert.strictEqual(actor.possessions,savedPerson.possessions);assert.equal(actor.lifeStatus,'active');
});

test('a recorded incomplete training is unknown, including for an old explicit false retained in a fixture',async()=>{
 const old={...savedPerson,swimming:{actorCid:boundLife.cid,generation:3,certifiedAt:1080,trained:false}};
 for(const actor of [savedPerson,old]){
  const f=fixture(actor);f.stamp('interrupted-training','incomplete');
  const p=await f.run('interrupted-training');
  assert.equal(p.proposed,true);assert.equal(p.receipt.outcome,'incomplete');
  assert.equal(p.qualification,'unknown');assert.equal(p.qualificationGranted,false);
  assert.strictEqual(p.state.people[boundLife.key],actor);assert.equal(f.accept(p),true);
  assert.equal(sceneCondition(actor,worldMs).swimTrained,false);
 }
});

test('no player payload, missing result, unverified source, or implicit character generation qualifies',async()=>{
 assert.throws(()=>createWorld63SwimTrainingCandidate({stage,readHead:()=>null,lookup:()=>true}),/private isolated/);
 const f=fixture();
 assert.equal((await f.run({eventId:'self-report',trained:true,verification:'verified'})).reason,'invalid-result-reference');
 assert.equal(f.calls.length,0);
 assert.equal((await f.run('missing-event')).reason,'unverified-result');
 const g=fixture({...savedPerson,generation:undefined});g.stamp('missing-generation');
 assert.equal((await g.run('missing-generation')).reason,'current-character-unverified');assert.equal(g.calls.length,0);
});

test('same account, CID, generation, epoch, training issuer, verifier and time cannot be substituted',async()=>{
 const bad=[
  {actor:{...boundLife,key:'other-account'}},{actor:{...boundLife,cid:'other-CID'}},{actor:{...boundLife,generation:2}},
  {epoch:{...epoch,id:'older-epoch'}},{epoch:{...epoch,at:999}},{issuerId:'self-reported-source'},
  {stageId:'unconfigured-class'},{verification:'claimed'},{completedAt:999},{completedAt:1251},{completedAt:NaN},
  {outcome:'untrained'},{eventId:'unsolicited-event'},{op:'unrelated-scene-result'},
 ];
 for(const edit of bad){
  const f=fixture();f.override(()=>result('same-result','passed',edit));
  const p=await f.run('same-result');assert.equal(p.proposed,false);assert.equal(p.reason,'unverified-result');
  assert.equal(p.state,undefined);assert.strictEqual(f.current().state.people[boundLife.key],savedPerson);
 }
});

test('in-flight identity, world version, epoch, or clock changes invalidate an otherwise valid proposal',async()=>{
 const changes=[
  h=>({...h,state:{...h.state,people:{[boundLife.key]:{...savedPerson,generation:4}}}}),
  h=>({...h,version:h.version+1}),
  h=>({...h,epoch:{...epoch,id:'replacement-epoch'}}),
  h=>({...h,clock:{...h.clock,revision:3}}),
 ];
 for(const edit of changes){
  const f=fixture();
  f.override(()=>{f.change(edit);return result('raced-event')});
  assert.equal((await f.run('raced-event')).reason,'training-scope-changed');
  assert.equal(f.current().state.people[boundLife.key].swimming,undefined);
 }
});

test('recreating the adapter or retrying an already saved event returns the same persistent receipt without reissuing',async()=>{
 for(const outcome of ['incomplete','passed']){
  const f=fixture();f.stamp('sealed-training-event',outcome);
  const initial=await f.run('sealed-training-event');
  assert.equal(f.accept(initial),true);f.clone();
  let lookups=0;
  const rerun=f.make(()=>{lookups++;throw Error('unreachable for accepted event')});
  const repeat=await rerun('sealed-training-event');
  assert.equal(repeat.proposed,false);assert.equal(repeat.replay,true);
  assert.deepEqual(repeat.receipt,initial.receipt);assert.equal(lookups,0);
  assert.equal(Object.keys(f.current().state.isolatedSwimTrainingReceipts).length,1);
  assert.equal(repeat.qualification,outcome==='passed'?'trained':'unknown');
 }
});

test('an incomplete event never grants or revokes qualification; a later completed result has a distinct receipt',async()=>{
 const f=fixture();
 for(const spec of [['not-yet','incomplete'],['complete','passed'],['later-incomplete','incomplete'],['repeat-class','passed']])f.stamp(...spec);
 let p=await f.run('not-yet');assert.equal(p.qualification,'unknown');assert.equal(f.accept(p),true);const earlier=p.receipt.receiptId;
 f.stamp('not-yet','passed');
 const reused=await f.run('not-yet');assert.equal(reused.replay,true);
 assert.equal(reused.receipt.outcome,'incomplete');assert.equal(reused.qualification,'unknown');
 p=await f.run('complete');assert.notEqual(p.receipt.receiptId,earlier);assert.equal(f.accept(p),true);
 const cert=f.current().state.people[boundLife.key].swimming;
 for(const id of ['later-incomplete','repeat-class']){
  const q=await f.run(id);assert.equal(q.qualification,'trained');assert.equal(q.qualificationGranted,false);
  assert.equal(f.accept(q),true);assert.strictEqual(f.current().state.people[boundLife.key].swimming,cert);
 }
});

test('concurrent retries propose the same receipt and a single version-checked fixture commit wins',async()=>{
 const f=fixture();f.stamp('concurrent-result');
 const [a,b]=await Promise.all([f.run('concurrent-result'),f.run('concurrent-result')]);
 assert.equal(a.proposed,true);assert.equal(b.proposed,true);assert.deepEqual(a.receipt,b.receipt);
 assert.equal(f.accept(a),true);assert.equal(f.accept(b),false);assert.equal((await f.run('concurrent-result')).replay,true);
 assert.equal(Object.keys(f.current().state.isolatedSwimTrainingReceipts).length,1);
});

test('a saved result does not follow an account to a new CID or generation or a new world epoch',async()=>{
 for(const edit of [
  h=>({...h,state:{...h.state,people:{[boundLife.key]:{...savedPerson,cid:'new-life-cid'}}}}),
  h=>({...h,state:{...h.state,people:{[boundLife.key]:{...savedPerson,generation:4}}}}),
  h=>({...h,epoch:{...epoch,id:'new-epoch'}}),
 ]){
  const f=fixture();f.stamp('old-world-proof');
  assert.equal(f.accept(await f.run('old-world-proof')),true);
  f.change(edit);
  const stale=await f.run('old-world-proof');
  assert.equal(stale.reason,'unverified-result');assert.equal(stale.receipt,undefined);
 }
});

test('an already reserved but corrupt receipt key cannot be rewritten as a new qualification',async()=>{
 const f=fixture();f.stamp('reserved-event');
 const proposed=await f.run('reserved-event');assert.ok(proposed.receipt.receiptId);
 f.change(h=>({...h,state:{...h.state,isolatedSwimTrainingReceipts:{[proposed.receipt.receiptId]:null}}}));
 const refused=await f.run('reserved-event');
 assert.equal(refused.reason,'unverified-result');assert.equal(refused.proposed,false);
 assert.equal(f.calls.length,1);assert.equal(f.current().state.people[boundLife.key].swimming,undefined);
});
