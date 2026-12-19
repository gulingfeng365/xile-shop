import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createWorld63SwimPractice,isolatedSwimPracticePolicy} from './world63-swim-practice.mjs';
import {serveIsolatedShorePractice,isolatedShorePracticePolicy} from './world63-lake-shore-practice.mjs';
import {openIsolatedSwimRevisionSource,isolatedSwimRevisionSourcePolicy} from './world63-swim-practice-revision-sqlite.mjs';

const actor=Object.freeze({key:'practice-account-A',cid:'practice-CID-A',generation:1});
const next=Object.freeze({...actor,generation:2});
const unrelated=Object.freeze({key:'practice-account-B',cid:'practice-CID-B',generation:1});
const epoch=Object.freeze({id:'practice-epoch-A',at:1000});
const steps=['start','right','up','right','right','down','down','right','up'];
const open=checkpoint=>openIsolatedSwimRevisionSource({policy:isolatedSwimRevisionSourcePolicy,checkpoint});
const proof=(source,person=actor)=>source.read(person,epoch);
function recordingPractice(source){
 const captured=[];
 const ledger={read:source.read,revoke:source.revoke,record(receipt){captured.push(receipt);return source.record(receipt)}};
 return {captured,course:createWorld63SwimPractice(isolatedSwimPracticePolicy,'A',ledger)};
}
async function complete(course){
 for(const action of steps)assert.equal((await course.perform(action)).ok,true);
 assert.equal(course.read().phase,'passed');
}
function check(source,revision,count,active){
 const state=proof(source);
 assert.equal(state.qualificationRevision,revision);
 assert.equal(Object.keys(state.receipts).length,count);
 assert.equal(Boolean(state.activeReceipt),active);
 assert.equal(Boolean(state.proof),active);
 return state;
}

export function registerWorld63RevisionSourceTests({mobility,shoreHtml,practiceHtml}){
 test('lake option uses actual same-actor course and commits receipt + revision before return',async()=>{
  const source=open();
  try{
   const server=await serveIsolatedShorePractice({policy:isolatedShorePracticePolicy,mobility,
    html:shoreHtml,practiceHtml,qualificationSource:source});
   try{
    const origin=new URL(server.url).origin;
    const entry=await fetch(server.url);
    assert.equal(entry.status,200);
    assert.match(await entry.text(),/id="practiceEntry" hidden disabled/);
    const cookie=entry.headers.get('set-cookie')?.split(';')[0];
    assert.match(cookie,/^practice_role=/);
    const post=(url,action)=>fetch(url,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify({action})});
    const state=async()=>{const r=await fetch(server.url+'/state',{headers:{cookie}});assert.equal(r.status,200);return r.json()};
    const bank=await state();
    assert.equal(bank.mode,'observed-dry');
    assert.equal((await post(server.url+'/action','open')).status,409);
    let shore=bank;
    for(let i=0;i<19&&!shore.mayOpen;i++){
     const r=await post(server.url+'/action',bank.toward);assert.equal(r.status,200);shore=(await r.json()).state;
    }
    assert.equal(shore.mode,'observed-shallows');
    assert.equal(shore.open,false);
    assert.equal((await post(server.url+'/action','open')).status,200);
    const exercise=origin+'/practice/action';
    for(const action of steps.slice(0,-1)){
     assert.equal((await post(exercise,action)).status,200);
     check(source,0,0,false);
    }
    const finish=await post(exercise,steps.at(-1));
    assert.equal(finish.status,200);
    const result=(await finish.json()).state;
    const persisted=check(source,1,1,true);
    assert.equal(persisted.activeReceipt.receiptId,result.receipt.id);
    assert.equal(persisted.activeReceipt.actor.cid,actor.cid);
    assert.equal(persisted.activeReceipt.actor.generation,actor.generation);
    assert.equal(result.qualification,'trained');
    const scene=async()=>await (await fetch(origin+'/practice/scene-condition',{headers:{cookie}})).json();
    assert.equal((await scene()).me.sceneCondition.swimTrained,true);
    assert.equal((await post(exercise,steps.at(-1))).status,200);
    check(source,1,1,true);
    const close=await post(server.url+'/action','close');
    assert.equal(close.status,200);
    const returned=(await close.json()).state;
    assert.deepEqual(returned.marker,shore.marker);
    assert.deepEqual([returned.shield,returned.health],[bank.shield,bank.health]);
    assert.deepEqual([proof(source,next).qualificationRevision,proof(source,unrelated).qualificationRevision],[0,0]);
   }finally{await server.close()}
   const reopened=open(source.checkpoint());
   try{assert.equal(check(reopened,1,1,true).activeReceipt.receiptId,proof(source).activeReceipt.receiptId)}
   finally{reopened.close()}
  }finally{source.close()}
 });

 test('incomplete, JSON-supplied, revoked or replayed evidence cannot change qualification',async()=>{
  const source=open();
  try{
   const {course,captured}=recordingPractice(source);
   assert.equal((await course.perform('start')).ok,true);
   assert.equal((await course.perform('leave')).ok,true);
   check(source,0,1,false);
   await complete(course);
   const passed=captured[1],active=check(source,1,2,true);
   assert.throws(()=>source.record({...passed}),/simulator-sealed/);
   assert.deepEqual(source.record(passed),{saved:false,replay:true,receiptRevision:1});
   check(source,1,2,true);
   const cut=source.revoke(actor,epoch,active.latestMs);
   check(source,2,2,false);
   assert.equal(course.scene().me.sceneCondition.swimTrained,false);
   assert.equal(source.revoke(actor,epoch,cut),cut);
   assert.deepEqual(source.record(passed),{saved:false,replay:true,receiptRevision:1});
   check(source,2,2,false);
   const bound=source.checkpoint(),revoked=open(bound);
   try{check(revoked,2,2,false)}finally{revoked.close()}
   assert.throws(()=>open({...bound}),/trusted checkpoint/);
   await complete(course);
   const renewed=check(source,3,3,true);
   assert.notEqual(renewed.activeReceipt.receiptId,passed.receiptId);
   assert.equal(source.revoke(actor,epoch,cut),cut,'old revocation retry cannot revoke a newer course');
   assert.throws(()=>source.revoke(actor,epoch,cut+1),/stale practice revocation/);
   check(source,3,3,true);
   const late=open();
   try{
    late.revoke(actor,epoch,passed.completedAt);
    assert.throws(()=>late.record(passed),/revoked before issuance/);
    check(late,1,0,false);
   }finally{late.close()}
  }finally{source.close()}
 });
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const dir=process.argv[2];if(!dir)throw Error('supply the reviewed c9125fd Mobility worktree');
 const from=n=>import(pathToFileURL(resolve(dir,'development/society',n)).href);
 const mobility={...await from('world63-lake-observation-preview.mjs'),...await from('world63-lake-committed-path-producer.mjs')};
 const shoreHtml=await readFile(new URL('./world63-lake-shore-practice.html',import.meta.url),'utf8');
 const practiceHtml=await readFile(new URL('./world63-swim-practice.html',import.meta.url),'utf8');
 registerWorld63RevisionSourceTests({mobility,shoreHtml,practiceHtml});
}
