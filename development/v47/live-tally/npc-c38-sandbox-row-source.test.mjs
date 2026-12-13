import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPinnedC38PrivateSource} from '../voting-model/private-profile-source.mjs';
import {createC38SandboxRowSource} from './npc-c38-sandbox-row-source.mjs';
import {ISSUE_AXES} from './npc-political-profile.mjs';
import {canonicalNpcV2Preset,createNpcV2Receipt,npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
const input=process.env.XILE_SIGNED_WORKER||new URL('../../../site/_worker.js',import.meta.url);
const source=await loadPinnedC38PrivateSource(input);
const root='a'.repeat(64), worldMs=1798103607000;
const trait=c=>({
 scope:'synthetic-fixture-traits',root,participationBp:5300,
 party:{scope:'fictional-party',identificationBp:0,affinity:Object.fromEntries(ISSUE_AXES.map(k=>[k,0]))},
 values:{scope:'fictional-values',danmeiAffinity:Number(c.slice(-2))*100,creativeFreedom:6300,socialProgress:5900,pluralism:6000,heritageAttachment:5000}
});
const options={source,mode:'isolated-preview-only',fictionalTraitRoot:root,fixtureTraits:trait};
test('genuine pinned C38 identities are unchanged in the V2 sandbox and cannot be created in production mode',async()=>{
 await assert.rejects(createC38SandboxRowSource({...options,mode:'production'}),/synthetic-baseline-only/);
 const adapter=await createC38SandboxRowSource(options);
 const pin={scope:'fictional-npc-only',snapshotRoot:adapter.snapshotRoot,identityRoot:adapter.identityRoot,frozenWorldMs:worldMs};
 const batch=await adapter.readVerifiedShard({pin,first:1,count:2000,part:0});
 assert.equal(batch.syntheticOnly,true);assert.equal(batch.rows.length,2000);
 assert.equal(batch.rows[0].cid,source.read(1,worldMs).uid);
 assert.ok(batch.rows.some(x=>x.eligible)&&batch.rows.some(x=>!x.eligible));
 assert.equal(batch.rows.find(x=>x.eligible).profile.scope,pin.scope);
 await assert.rejects(adapter.readVerifiedShard({pin:{...pin,identityRoot:'d'.repeat(64)},first:1,count:100,part:0}),/wrong-synthetic-shard/);
});
test('real signed C38 starting identities and an explicit test trait source can produce an anonymous V2 candidate receipt',async()=>{
 const adapter=await createC38SandboxRowSource(options), n=2000;
 const pin={scope:'fictional-npc-only',snapshotRoot:adapter.snapshotRoot,identityRoot:adapter.identityRoot,frozenWorldMs:worldMs};
 const sample=await adapter.readVerifiedShard({pin,first:1,count:n,part:0});
 const roll=sample.rows.filter(x=>x.eligible).map(x=>x.cid);
 const raw={contestId:'c38-sandbox-sample',registry:source.pins.manifestDigest,snapshotRoot:pin.snapshotRoot,identityRoot:pin.identityRoot,population:n,
  frozenWorldMs:worldMs,effects:[{axis:'expression',change:-2,verified:true}],version:'xile-fictional-political-profile-v2',
  memoryRoot:'c'.repeat(64),seed:'d'.repeat(64),authorityPin:'e'.repeat(64),proposalText:'沙盒：禁止创作表达'};
 const frozen={...raw,commitment:(await canonicalNpcV2Preset(raw)).commitment};
 const shard={first:1,count:n,part:0,registered:roll.length,rollRoot:await npcV2FrozenRollRoot({...frozen,part:0},roll)};
 const args={frozen,shard,readVerifiedShard:adapter.readVerifiedShard,
  readVerifiedMemory:async()=>({verified:true,root:frozen.memoryRoot,lookup:()=>({})}),gameNow:()=>worldMs+3,closesAt:worldMs+1,closedAt:worldMs+2};
 await assert.rejects(createNpcV2Receipt(args),/synthetic-source-not-official/);
 const result=await createNpcV2Receipt({...args,runMode:'isolated-preview-only'});
 assert.equal(result.counts.registered,roll.length);assert.ok(result.counts.yes>0&&result.counts.no>0);
 assert.ok(result.counts.yes+result.counts.no<roll.length);
 assert.doesNotMatch(JSON.stringify(result),/PN\d{9}|seed|income/);
});

test('streaming a verified source preserves bit-identical receipts and rejects early termination',async()=>{
 const adapter=await createC38SandboxRowSource(options),n=2000;
 const pin={scope:'fictional-npc-only',snapshotRoot:adapter.snapshotRoot,identityRoot:adapter.identityRoot,frozenWorldMs:worldMs};
 const sample=await adapter.readVerifiedShard({pin,first:1,count:n,part:0});
 const roll=sample.rows.filter(x=>x.eligible).map(x=>x.cid);
 const raw={contestId:'c38-sandbox-stream',registry:source.pins.manifestDigest,snapshotRoot:pin.snapshotRoot,identityRoot:pin.identityRoot,population:n,
  frozenWorldMs:worldMs,effects:[{axis:'expression',change:-2,verified:true}],version:'xile-fictional-political-profile-v2',
  memoryRoot:'c'.repeat(64),seed:'d'.repeat(64),authorityPin:'e'.repeat(64),proposalText:'沙盒：禁止创作表达'};
 const frozen={...raw,commitment:(await canonicalNpcV2Preset(raw)).commitment};
 const shard={first:1,count:n,part:0,registered:roll.length,rollRoot:await npcV2FrozenRollRoot({...frozen,part:0},roll)};
 const args={frozen,shard,readVerifiedShard:adapter.readVerifiedShard,runMode:'isolated-preview-only',
  readVerifiedMemory:async()=>({verified:true,root:frozen.memoryRoot,lookup:()=>({})}),gameNow:()=>worldMs+3,closesAt:worldMs+1,closedAt:worldMs+2};
 const a=await createNpcV2Receipt(args);
 const streamed=async()=>({...sample,rows:(async function*(){yield* sample.rows;})()});
 assert.deepEqual(a,await createNpcV2Receipt({...args,readVerifiedShard:streamed}));
 const truncated=async()=>({...sample,rows:(function*(){yield* sample.rows.slice(0,-1);})()});
 await assert.rejects(createNpcV2Receipt({...args,readVerifiedShard:truncated}),/modified-frozen-roll/);
});
