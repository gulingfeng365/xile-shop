import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createNpcV2EntropyModel} from './npc-v2-entropy-model.mjs';
const draft={id:'qa-culture-poll',text:'是否同意禁止原耽文化？',worldMs:1798103607942,registry:'a'.repeat(64)};
const approval=Object.freeze({verified:true,...draft,authorityPin:'b'.repeat(64),snapshotRoot:'c'.repeat(64),identityRoot:'d'.repeat(64),
 population:25000000,memoryRoot:'e'.repeat(64),effects:[{axis:'expression',change:-2,verified:true},{axis:'cultureAccess',change:-2,verified:true}]});
const x=createNpcV2EntropyModel({readApprovedPreset:async()=>approval});
test('V2 entropy public shape matches immutable store while sealing all world and policy pins',async()=>{
 const a=await x.lock(draft), b=await x.lock(draft), v=x.publicLock(a);
 assert.equal(Object.hasOwn(v,'seed'),false);assert.equal(v.scores.authorityPin,approval.authorityPin);
 assert.notEqual(a.commitment,b.commitment);
 assert.equal((await x.prepare(a)).snapshotRoot,approval.snapshotRoot);
 await assert.rejects(x.prepare({...a,text:'是否同意取消原耽文化禁令？'}),/wrong-v2-commitment/);
 await assert.rejects(x.prepare({...a,scores:{...a.scores,memoryRoot:'1'.repeat(64)}}),/wrong-v2-commitment/);
 await assert.rejects(x.prepare({...a,scores:{...a.scores,authorityPin:'2'.repeat(64)}}),/wrong-v2-commitment/);
});
test('calling code cannot manufacture approval for a different proposal',async()=>{
 await assert.rejects(x.lock({...draft,id:'different'}),/approval-or-identity-changed/);
});
test('verified-world mode binds private trait, version and clock pins through escrow',async()=>{
 const sourceContext={clockRevision:5,profileLogicDigest:'1'.repeat(64),privateTraitsRoot:'3'.repeat(64)};
 const verifier=createNpcV2EntropyModel({readApprovedPreset:async()=>({...approval,sourceContext}),requireSourceContext:true});
 const lock=await verifier.lock(draft);
 assert.deepEqual((await verifier.prepare(lock)).sourceContext,sourceContext);
 for(const z of [{clockRevision:6},{profileLogicDigest:'2'.repeat(64)},{privateTraitsRoot:'4'.repeat(64)}])
  await assert.rejects(verifier.prepare({...lock,scores:{...lock.scores,sourceContext:{...sourceContext,...z}}}),/wrong-v2-commitment/);
 await assert.rejects(verifier.prepare(await x.lock(draft)),/stale-v2-lock/);
 const unverified=createNpcV2EntropyModel({readApprovedPreset:async()=>approval,requireSourceContext:true});
 await assert.rejects(unverified.lock(draft),/missing-signed-source-context/);
});
