import assert from 'node:assert/strict';
import test from 'node:test';
import {createWorld63PrivateSwimQualificationReader,isolatedSwimQualificationRead,prospectiveWorld63SwimQualificationRead}
 from './world63-private-swim-qualification.mjs';
import {createWorld63SwimPractice,isolatedSwimPracticePolicy} from './world63-swim-practice.mjs';
import {openWorld63SwimPracticeSqlite} from './world63-swim-practice-sqlite.mjs';

const miniature=Object.freeze({uid:'contract-test-UID-A',cid:'contract-test-CID-A',generation:3});
const epoch=Object.freeze({id:'contract-test-epoch',at:1000});
const approved=Object.freeze({stageId:'simulated-approved-stage',issuerId:'simulated-verified-issuer'});
const scope='a'.repeat(64);
const initial=Object.freeze({ok:true,actor:miniature,epoch,clock:Object.freeze({worldMs:1250,revision:2}),
 expectedVersion:17,qualificationRevision:4,visualReturnScope:scope});
const unknown={qualification:'unknown',swimTrained:false};
const yes={qualification:'trained',swimTrained:true};
const fakeReceipt=Object.freeze({receiptId:'test-receipt',eventId:'test-result',op:'swim-training-result',...approved,
 actor:Object.freeze({key:miniature.uid,cid:miniature.cid,generation:miniature.generation}),epoch,completedAt:1240,outcome:'passed'});
const envelope=(receipt=fakeReceipt,changes={})=>({schema:'world63-private-swim-qualification-v1',
 provenance:'approved-game-qualification',status:'active',visualReturnScope:scope,
 expectedVersion:17,qualificationRevision:4,receipt,...changes});
const subject=(opts={})=>createWorld63PrivateSwimQualificationReader({policy:prospectiveWorld63SwimQualificationRead,
 approvedSources:[approved],readBoundRole:()=>initial,lookupCurrentOutcome:()=>envelope(),...opts});

test('a privately looked-up explicitly approved game receipt projects only two non-identifying read fields',async()=>{
 let got;
 const read=subject({lookupCurrentOutcome:pin=>{got=pin;return envelope()}});
 const result=await read({uid:'another-role',receiptId:'fabricated'});
 assert.deepEqual(result,yes);assert.equal(got.actor.uid,miniature.uid);
 assert.ok(Object.isFrozen(got));assert.ok(Object.isFrozen(got.actor));
 assert.deepEqual(Object.keys(result).sort(),['qualification','swimTrained']);
 assert.equal(result.receiptId,undefined);assert.equal(result.cid,undefined);assert.ok(Object.isFrozen(result));
});

test('no default issuer, legacy boolean, missing, incomplete, revoked or wrong-origin result never becomes trained or untrained',async()=>{
 let direct=0;
 const empty=subject({approvedSources:[],lookupCurrentOutcome:()=>{direct++;return envelope()}});
 assert.deepEqual(await empty(),unknown);assert.equal(direct,0);
 for(const result of [null,{},false,envelope({trained:false}),envelope({...fakeReceipt,outcome:'incomplete'}),
   envelope(fakeReceipt,{status:'revoked'}),envelope(fakeReceipt,{provenance:'isolated-practice'}),
   envelope({...fakeReceipt,issuerId:'unregistered-issuer'})]){
  assert.deepEqual(await subject({lookupCurrentOutcome:()=>result})(),unknown);
 }
});

test('receipt is tied to the account, CID, generation, epoch, accepted scope, game time, and both revisions',async()=>{
 const edits=[
  envelope({...fakeReceipt,actor:{...fakeReceipt.actor,key:'other-account'}}),
  envelope({...fakeReceipt,actor:{...fakeReceipt.actor,cid:'other-cid'}}),
  envelope({...fakeReceipt,actor:{...fakeReceipt.actor,generation:2}}),
  envelope({...fakeReceipt,epoch:{...epoch,id:'older-world'}}),
  envelope({...fakeReceipt,epoch:{...epoch,at:999}}),
  envelope({...fakeReceipt,completedAt:999}),envelope({...fakeReceipt,completedAt:1251}),
  envelope(fakeReceipt,{visualReturnScope:'b'.repeat(64)}),
  envelope(fakeReceipt,{expectedVersion:18}),envelope(fakeReceipt,{qualificationRevision:3})
 ];
 for(const ev of edits)assert.deepEqual(await subject({lookupCurrentOutcome:()=>ev})(),unknown);
 assert.deepEqual(await subject({readBoundRole:()=>({...initial,visualReturnScope:null})})(),unknown);
 assert.deepEqual(await subject({readBoundRole:()=>({...initial,qualificationRevision:null})})(),unknown);
});

test('roles, sessions, worlds and issuer-state changes during the pending read all fail closed',async()=>{
 const racers=[
  {...initial,actor:{...miniature,cid:'next-cid'}},{...initial,actor:{...miniature,generation:4}},
  {...initial,visualReturnScope:'b'.repeat(64)},{...initial,epoch:{...epoch,id:'new-epoch'}},
  {...initial,expectedVersion:18},{...initial,qualificationRevision:5},
  {...initial,clock:{...initial.clock,revision:3}},{...initial,clock:{...initial.clock,worldMs:1249}}
 ];
 for(const after of racers){
  let current=initial;
  const r=subject({readBoundRole:()=>current,lookupCurrentOutcome:()=>{current=after;return envelope()}});
  assert.deepEqual(await r(),unknown);
 }
 assert.deepEqual(await subject({lookupCurrentOutcome:()=>{throw Error('source unavailable')}})(),unknown);
});

test('a real sealed isolation exercise receipt uses the equivalent private shape but cannot mint or impersonate formal qualification',async()=>{
 const db=openWorld63SwimPracticeSqlite();
 try{
  const exercise=createWorld63SwimPractice(isolatedSwimPracticePolicy,'A',db);
  for(const action of ['start','right','up','right','right','down','down','right','up'])assert.equal((await exercise.perform(action)).ok,true);
  const actor={uid:'practice-account-A',cid:'practice-CID-A',generation:1},exerciseEpoch={id:'practice-epoch-A',at:1000};
  const saved=db.read({key:actor.uid,cid:actor.cid,generation:actor.generation},exerciseEpoch);
  const [receipt]=Object.values(saved.receipts);
  assert.equal(receipt.outcome,'passed');assert.ok(Object.isFrozen(receipt));
  const readRole=()=>({...initial,actor,epoch:exerciseEpoch});
  const permitted=[{stageId:receipt.stageId,issuerId:receipt.issuerId}];
  const local=createWorld63PrivateSwimQualificationReader({policy:isolatedSwimQualificationRead,
   approvedSources:permitted,readBoundRole:readRole,
   lookupCurrentOutcome:()=>envelope(receipt,{provenance:'isolated-practice'})});
  assert.deepEqual(await local(),yes);
  const noPromotion=subject({approvedSources:permitted,readBoundRole:readRole,lookupCurrentOutcome:()=>envelope(receipt)});
  assert.deepEqual(await noPromotion(),unknown);
  const worse=subject({approvedSources:permitted,readBoundRole:()=>initial,
   lookupCurrentOutcome:()=>envelope({...receipt,actor:fakeReceipt.actor,epoch})});
  assert.deepEqual(await worse(),unknown);
  assert.equal(Object.keys(db.read({key:actor.uid,cid:actor.cid,generation:actor.generation},exerciseEpoch).receipts).length,1);
 }finally{db.close()}
});
