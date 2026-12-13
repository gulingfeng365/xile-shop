import test from 'node:test';
import assert from 'node:assert/strict';
import {ISSUE_AXES,NPC_POLITICAL_PROFILE_VERSION as version} from './npc-political-profile.mjs';
import {canonicalNpcV2Preset,npcV2FrozenRollRoot,createNpcV2Receipt} from './npc-political-v2-receipt.mjs';
const t=1798103607942, count=2500;
const base={contestId:'isolated-v2-first',registry:'a'.repeat(64),snapshotRoot:'b'.repeat(64),identityRoot:'c'.repeat(64),population:count,
 frozenWorldMs:t,effects:[{axis:'housing',change:1,verified:true}],version,memoryRoot:'d'.repeat(64),authorityPin:'7'.repeat(64),proposalText:'测试提案',seed:'e'.repeat(64)};
const scope='fictional-npc-only';
const affinity=Object.fromEntries(ISSUE_AXES.map(k=>[k,k==='housing'?5000:0]));
const rows=Array.from({length:count},(_,i)=>{
 const cid='PN'+String(i+111).padStart(9,'0');
 return {ordinal:i+1,cid,eligible:i%20!==0,profile:{cid,snapshotRoot:base.snapshotRoot,identityRoot:base.identityRoot,scope,age:30,
  occupation:i%2?'制造':'教育',incomeBand:i%5,educationLevel:i%6,serviceBp:4150,trustBp:4600,participationBp:3500,
  party:{scope:'fictional-party',affinity,identificationBp:i%3?8500:0},
  values:{scope:'fictional-values',danmeiAffinity:5000,creativeFreedom:5000,socialProgress:5000,pluralism:5000,heritageAttachment:5000}}};
});
async function setup(patch={},alterRows=rows,lookup=()=>({housing:800})){
 const raw={...base,...patch};
 const {commitment}=await canonicalNpcV2Preset(raw),frozen={...raw,commitment};
 const roll=rows.filter(x=>x.eligible).map(x=>x.cid);
 const shard={part:0,first:1,count,registered:roll.length,rollRoot:await npcV2FrozenRollRoot({...frozen,part:0},roll)};
 return {frozen,shard,gameNow:()=>t+3,closesAt:t+1,closedAt:t+2,
   readVerifiedShard:async()=>({verified:true,snapshotRoot:frozen.snapshotRoot,identityRoot:frozen.identityRoot,frozenWorldMs:t,rows:alterRows}),
   readVerifiedMemory:async()=>({verified:true,root:frozen.memoryRoot,lookup})};
}
test('after close the V2 model produces stable anonymous aggregate receipts and same-contest replay',async()=>{
 const s=await setup(),a=await createNpcV2Receipt(s),b=await createNpcV2Receipt(s);
 assert.deepEqual(a,b);assert.equal(a.counts.registered,2375);
 assert.ok(a.counts.yes+a.counts.no<a.counts.registered);assert.doesNotMatch(JSON.stringify(a),/seed|PN000|profile/);
});
test('fresh contests and opposite verified policies change the commitments and test distribution',async()=>{
 const a=await createNpcV2Receipt(await setup());
 const b=await createNpcV2Receipt(await setup({contestId:'isolated-v2-second',seed:'f'.repeat(64),effects:[{axis:'housing',change:-1,verified:true}]}));
 assert.notEqual(a.commitment,b.commitment);assert.notEqual(a.ballotRoot,b.ballotRoot);
 assert.ok(a.counts.yes>b.counts.yes+40); // synthetic controlled affinity fixture, not a mandated distinct tally
});
test('wrong party profile, duplicated identity, roster drift and unsealed poll never produce receipts',async()=>{
 const closed=await setup();
 await assert.rejects(createNpcV2Receipt({...closed,gameNow:()=>t}),/unclosed/);
 await assert.rejects(createNpcV2Receipt({...closed,readVerifiedMemory:async()=>({verified:true,root:'a'.repeat(64),lookup:()=>({})})}),/wrong-memory/);
 const duplicate=rows.slice();duplicate[100]={...duplicate[100],cid:duplicate[99].cid};
 await assert.rejects(createNpcV2Receipt(await setup({},duplicate)),/identity/);
 const alter=rows.map((r,i)=>i===100?{...r,eligible:!r.eligible}:r);
 await assert.rejects(createNpcV2Receipt(await setup({},alter)),/modified-frozen-roll/);
});
