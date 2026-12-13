import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {NPC_MEMORY_VERSION,NPC_MEMORY_CAP_BP,npcMemorySnapshotPin,npcMemoryApprovalBytes,prepareNpcPoliticalMemory} from './npc-political-memory.mjs';
const pair=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
const foreign=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
const publicKey=Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('hex');
const DAY=86400000;
const own={cid:'PN000000003',district:1}, neighbor={cid:'PN000000004',district:1}, outsider={cid:'PN000000005',district:2};
const at=(days,clockRevision=2)=>({worldMs:days*DAY,clockRevision});
const h=n=>n.toString(16).padStart(64,'0');
const ev=(i,opts={})=>({seq:i,id:'game-event-'+i,causeId:'synthetic-cause-'+i,kind:'school-access',
 scope:'public',target:null,occurredWorldMs:1*DAY,observedWorldMs:2*DAY,recordedWorldMs:3*DAY,
 clockRevision:1,changePermille:1000,evidenceDigest:h(i),source:'synthetic-game-ledger',status:'verified',...opts});
const man=(events,opts={})=>({format:NPC_MEMORY_VERSION,world:'xile-fictional',ledgerId:'xile-fictional-history-ledger',
 generation:1,previousRoot:null,cutoffWorldMs:450*DAY,clockRevision:2,events,...opts});
async function signed(manifest,signer=pair) {
 const pin=await npcMemorySnapshotPin(manifest,'trusted-fictional-ledger');
 return {manifest,pin,publicKey,signature:Buffer.from(await crypto.subtle.sign('Ed25519',signer.privateKey,npcMemoryApprovalBytes(pin))).toString('hex')};
}
const memory=async (manifest,extra={})=>prepareNpcPoliticalMemory({...await signed(manifest),...extra});
const axis=m=>({education:0,transport:0,health:0,tax:0,green:0,privacy:0,...m});
test('verified and observed synthetic game effects are issue-specific and visibility-isolated',async()=>{
 const m=await memory(man([
  ev(1,{kind:'school-access'}),
  ev(2,{kind:'transit-reliability',scope:'district',target:1}),
  ev(3,{kind:'private-record-exposure',scope:'personal',target:own.cid}),
  ev(4,{kind:'household-tax-burden',scope:'personal',target:own.cid}),
 ]));
 assert.deepEqual(m.preferenceDeltas(own,at(2)),axis({}));
 assert.deepEqual(m.preferenceDeltas(own,at(3)),axis({education:250,transport:275,privacy:300,tax:-200}));
 assert.deepEqual(m.preferenceDeltas(neighbor,at(3)),axis({education:250,transport:275}));
 assert.deepEqual(m.preferenceDeltas(outsider,at(3)),axis({education:250}));
 assert.throws(()=>m.preferenceDeltas({...own,age:42},at(3)),/synthetic-npc-context-required/);
 assert.throws(()=>m.preferenceDeltas({cid:'real-account',district:1},at(3)),/synthetic-npc-context-required/);
 assert.throws(()=>m.preferenceDeltas(own,at(3,3)),/unsealed-political-memory-clock/);
 assert.throws(()=>m.preferenceDeltas(own,at(451)),/unsealed-political-memory-clock/);
});
test('same-cause multi-channel reports never stack and age decays deterministically',async()=>{
 const causeId='one-policy-event';
 const m=await memory(man([ev(1,{causeId}),ev(2,{causeId,scope:'district',target:1,changePermille:800}),
  ev(3,{causeId,scope:'personal',target:own.cid,changePermille:-400})]));
 const project=m.at(at(3));
 assert.equal(project(own).education,-100);assert.equal(project(neighbor).education,200);assert.equal(project(outsider).education,250);
 assert.equal(m.at(at(185))(own).education,-50);
 assert.equal(m.at(at(368))(own).education,0);
 assert.deepEqual(m.at(at(3))(own),project(own));
 await assert.rejects(npcMemorySnapshotPin(man([ev(1,{causeId}),ev(2,{causeId})]),'k'),/duplicate-causal-exposure/);
});
test('event and total limits do not allow changing unrelated preferences',async()=>{
 const m=await memory(man(Array.from({length:24},(_,i)=>ev(i+1,{kind:i<12?'clinic-access':'pollution-exposure'}))));
 assert.deepEqual(m.at(at(3))(own),axis({health:NPC_MEMORY_CAP_BP,green:NPC_MEMORY_CAP_BP}));
 await assert.rejects(npcMemorySnapshotPin(man([ev(1,{changePermille:1001})]),'k'),/invalid-or-unverified/);
});
test('real-player input, unverified reports, wrong world and tainted keys do not become political memory',async()=>{
 for(const manifest of [
  man([ev(1,{source:'live-account-inference'})]),man([ev(1,{status:'rumor'})]),
  man([ev(1,{note:'campaign message'})]),man([ev(1,{scope:'personal',target:'human-uid'})]),
  man([ev(1,{observedWorldMs:4*DAY})]),man([ev(1)],{world:'real'}),
 ]){
  await assert.rejects(npcMemorySnapshotPin(manifest,'k'),/invalid/);
 }
 await assert.rejects(prepareNpcPoliticalMemory(await signed(man([ev(1)]),foreign)),/unverified-memory-signature/);
 const s=await signed(man([ev(1)]));
 await assert.rejects(prepareNpcPoliticalMemory({...s,pin:{...s.pin,root:h(800)}}),/memory-pinned-sealing-mismatch/);
});
test('new immutable snapshot cannot fork or retroactively insert recorded events',async()=>{
 const first=await memory(man([ev(1)],{cutoffWorldMs:10*DAY}));
 const nextFields={generation:2,previousRoot:first.fence.root,cutoffWorldMs:20*DAY};
 const next=await memory(man([ev(1),ev(2,{recordedWorldMs:14*DAY})],nextFields),{previousFence:first.fence});
 assert.deepEqual(first.at(at(9))(own),next.at(at(9))(own));
 assert.ok(next.at(at(14))(own).education>first.at(at(9))(own).education);
 await assert.rejects(memory(man([ev(1)],{cutoffWorldMs:10*DAY}),{previousFence:next.fence}),/stale-forked-or-rolled-back/);
 await assert.rejects(memory(man([ev(1,{changePermille:500})],nextFields),{previousFence:first.fence}),/rewritten-memory-prefix/);
 await assert.rejects(memory(man([ev(1),ev(2,{recordedWorldMs:10*DAY})],nextFields),{previousFence:first.fence}),/rewritten-memory-prefix/);
 await assert.rejects(memory(man([ev(1)],{...nextFields,previousRoot:h(880)}),{previousFence:first.fence}),/stale-forked-or-rolled-back/);
 await assert.rejects(memory(man([ev(1)],{cutoffWorldMs:10*DAY}),{previousFence:{...first.fence}}),/unverified-previous-memory-fence/);
 assert.deepEqual((await memory(man([ev(1)],{cutoffWorldMs:10*DAY}),{previousFence:first.fence})).fence,first.fence);
});
test('50,000 fictional NPCs reuse a prepared per-district immutable snapshot',async t=>{
 const m=await memory(man(Array.from({length:480},(_,i)=>ev(i+1,{kind:'clinic-access',
  scope:'district',target:i%8}))));
 const project=m.at(at(3)), started=performance.now();
 let sum=0;
 for(let i=1;i<=50_000;i++)sum+=project({cid:'PN'+String(i).padStart(9,'0'),district:i%8}).health;
 assert.equal(sum,50_000*NPC_MEMORY_CAP_BP);
 t.diagnostic('50,000 local projections: '+Math.round(performance.now()-started)+'ms (not a production capacity claim)');
});
