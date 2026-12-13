import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPinnedModel} from './pinned-model.mjs';
import {freezeNpcPart,freezeNpcManifest,createNpcReceiptBody} from './npc-receipt-producer.mjs';

const model=loadPinnedModel();
const time=1797120000000;
const lock=await model.lock({id:'isolated-referendum',text:'是否同意增加公共交通班次？',worldMs:time,registry:model.registry});
const fixture=Object.freeze({registry:model.registry,total:2000,prepare:model.prepare});
const expected=await freezeNpcPart(fixture,lock,0);
const manifest=await freezeNpcManifest(fixture,lock,[expected]);
const input={model:fixture,lock,manifest,part:0,gameNow:()=>time+600,closesAt:time+500,closedAt:time+500};

test('the voter roll and ballot root are reproducible, sequenced, and reveal no choices',async()=>{
 const a=await createNpcReceiptBody(input), b=await createNpcReceiptBody(input);
 assert.deepEqual(a,b);
 assert.equal(a.counts.registered,expected.registered);
 assert.ok(a.counts.yes+a.counts.no<=expected.registered);
 assert.equal(Object.hasOwn(a,'seed'),false);
 assert.equal(Object.hasOwn(a,'choices'),false);
 assert.equal(manifest.politicalPopulation,2000);
});
test('wrong freeze, early closure and missing shard fail closed',async()=>{
 await assert.rejects(createNpcReceiptBody({...input,gameNow:()=>time+499}),/not-closed/);
 await assert.rejects(createNpcReceiptBody({...input,manifest:{...manifest,npcManifest:'a'.repeat(64)}}),/wrong-frozen/);
 await assert.rejects(freezeNpcManifest(model,lock,[expected]),/missing-part/);
});
test('a frozen cohort cannot silently mutate and a new issue gets a separate root',async()=>{
 const altered=Object.freeze({...fixture,prepare:async()=>({*range(first,count){
  for(let i=first;i<first+count;i++)yield {ordinal:i,cid:'changed-'+i,eligible:i-first<expected.registered,choice:'yes'};
 }})});
 await assert.rejects(createNpcReceiptBody({...input,model:altered}),/changed-frozen/);
 const next=await model.lock({id:'isolated-referendum-2',text:'是否同意减少公共交通班次？',worldMs:time,registry:model.registry});
 const nextManifest=await freezeNpcManifest(fixture,next,[await freezeNpcPart(fixture,next,0)]);
 const a=await createNpcReceiptBody(input), b=await createNpcReceiptBody({...input,lock:next,manifest:nextManifest});
 assert.notEqual(a.ballotRoot,b.ballotRoot);
 assert.notEqual(manifest.npcManifest,nextManifest.npcManifest);
});
