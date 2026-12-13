import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewFictionalCultureProposal as review} from './fictional-culture-proposal.mjs';
import {buildNpcPoliticalProfile,scoreNpcPolicy,ISSUE_AXES} from './npc-political-profile.mjs';
import {canonicalNpcV2Preset,npcV2FrozenRollRoot,createNpcV2Receipt} from './npc-political-v2-receipt.mjs';
const root='a'.repeat(64),snapshot='b'.repeat(64),t=1798103607942,count=4000;
const pin={scope:'fictional-npc-only',identityRoot:root,snapshotRoot:snapshot,frozenWorldMs:t};
const base=Object.fromEntries(ISSUE_AXES.map(k=>[k,0]));
const baseValues={scope:'fictional-values',danmeiAffinity:5000,creativeFreedom:5000,socialProgress:5000,pluralism:5000,heritageAttachment:5000};
const culture=review('是否同意禁止原耽文化？');
const effects=culture.effects.map(x=>({...x,verified:true})); // test authority approves exact recognized effects
const profile=(i,values={})=>({scope:pin.scope,identityRoot:root,snapshotRoot:snapshot,cid:'PN'+String(i+100).padStart(9,'0'),occupation:'设计',educationLevel:4,
 incomeBand:2,age:37,trustBp:4800,serviceBp:5100,participationBp:6500,party:{scope:'fictional-party',affinity:base,identificationBp:0},values:{...baseValues,...values}});
test('exact ban reduces freedom and access; repeal reverses them; ambiguity or citation is reviewed',()=>{
 assert.deepEqual(culture.effects,[{axis:'cultureAccess',change:-2},{axis:'expression',change:-2}]);
 assert.deepEqual(review('是否同意取消对原耽作品的禁令？').effects.map(x=>x.change),[2,2]);
 for(const phrase of ['不禁止原耽文化','有人提议禁止原耽文化','禁止部分原耽作品或其他文化','「禁止原耽文化」','是否讨论禁止原耽文化？'])
  assert.equal(review(phrase).status,'review',phrase);
});
test('a non-fan can oppose a ban out of creative freedom, independent of the preference axis',()=>{
 const calc=v=>scoreNpcPolicy(buildNpcPoliticalProfile({character:profile(1,v),pin}),effects).yesBp;
 assert.ok(calc({danmeiAffinity:2500,creativeFreedom:9300,pluralism:8800})<calc({danmeiAffinity:2500,creativeFreedom:1800,pluralism:1200}));
 assert.ok(calc({danmeiAffinity:9200})<calc({danmeiAffinity:1000}));
 assert.ok(calc({socialProgress:9200})<calc({socialProgress:1000}));
});
test('supporters and progressives oppose more often, but test cohorts are not unanimous',async()=>{
 const frozen0={contestId:'culture-synthetic-only',registry:'c'.repeat(64),snapshotRoot:snapshot,identityRoot:root,population:count,
  frozenWorldMs:t,effects,version:'xile-fictional-political-profile-v2',memoryRoot:'d'.repeat(64),authorityPin:'7'.repeat(64),proposalText:'测试提案',seed:'e'.repeat(64)};
 const frozen={...frozen0,commitment:(await canonicalNpcV2Preset(frozen0)).commitment};
 async function cohort(values){
  const rows=Array.from({length:count},(_,i)=>{const p=profile(i,values);return {ordinal:i+1,cid:p.cid,eligible:true,profile:p};});
  const shard={part:0,first:1,count,registered:count,rollRoot:await npcV2FrozenRollRoot({...frozen,part:0},rows.map(x=>x.cid))};
  return (await createNpcV2Receipt({frozen,shard,gameNow:()=>t+5,closedAt:t+3,closesAt:t+2,
    readVerifiedShard:async()=>({verified:true,rows,snapshotRoot:snapshot,identityRoot:root,frozenWorldMs:t}),
    readVerifiedMemory:async()=>({verified:true,root:frozen.memoryRoot,lookup:()=>({})})})).counts;
 }
 const [more,less,progressive]=await Promise.all([
   cohort({danmeiAffinity:9300}),cohort({danmeiAffinity:800}),cohort({socialProgress:9200,creativeFreedom:8300,pluralism:8200}),
 ]);
 assert.ok(more.no>less.no+40);assert.ok(progressive.no>less.no+100);
 for(const c of [more,less,progressive])assert.ok(c.yes>0&&c.no>0&&c.yes+c.no<c.registered);
});
