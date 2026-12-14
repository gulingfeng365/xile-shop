import test from 'node:test';
import assert from 'node:assert/strict';
import {createC38StationPartitionCompiler,createVerifiedPartitionPlanReader} from './official-r-launch-partitions.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
import {npcV2ProfileDocumentHash} from './npc-v2-frozen-profile-source.mjs';
const h=x=>x.repeat(64),id='c38-ref-bridge',registry=h('1'),commitment=h('2'),snapshotRoot=h('3'),authorityPin=h('4');
const directoryRoot=h('5'),playerRollRoot=h('6'),planRoot=h('7'),directoryRevision='g1';
const frozenWorldMs=Date.UTC(2050,1,1),closedAt=frozenWorldMs+500000;
const fence={rule:'c38-adult-resident/2',contestId:id,cutoffWorldMs:frozenWorldMs,clockRevision:1,eventHighWater:0,birthHighWater:1,
 censusManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
 censusAdapter:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',
 population:25000001,districts:[7]};
fence.basisDigest=await c38EligibilityBasisDigest(fence);
// Metadata-only fixture: no national vote generation or capacity scan.
const parts=Array.from({length:501},(_,part)=>({part,first:50000*part+1,count:part===500?1:50000,registered:part===500?1:0,rollRoot:(part+1).toString(16).padStart(64,'0')}));
parts[500].rollRoot=await npcV2FrozenRollRoot({contestId:id,commitment,part:500},['PN040000001']);
const pkg=await encodeC38RollPackage({id,registry,commitment,snapshotRoot,identityRoot:h('a'),authorityPin,fence,parts});
const npcManifest=pkg.manifest,readPrivatePackage=async()=>pkg.text;
const ctx={id,registry,commitment,npcManifest,frozenWorldMs,snapshotRoot,authorityPin};
const assignments=Array.from({length:16},(_,i)=>({station:112+i,districtId:'D',stationId:i?'E':'W'}));
const crosswalkRoot=await npcV2ProfileDocumentHash(JSON.stringify(['xile-frozen-c38-station-partitions/1','crosswalk',ctx,directoryRevision,directoryRoot,
 assignments.map(({station,districtId,stationId})=>[station,districtId,stationId])]));
const approved={verified:true,...ctx,directoryRoot,directoryRevision,assignments,crosswalkRoot};
const directory={read:async()=>({verifierDirectory:{approved:true,revision:directoryRevision,frozenWorldMs},
 readTerritory:()=>({official:true,root:directoryRoot,lineage:[{id:'D'}]})})};
const compile=(overrides={})=>createC38StationPartitionCompiler({...ctx,readPrivatePackage,directory,readApprovedCrosswalk:async()=>approved,
 eligibility:{readPart:async({part,visit})=>{
  assert.equal(part,500);visit({cid:'PN040000001',ordinal:25000001,eligible:true,district:7,station:127,stationOrigin:'birth',stationSourceRoot:h('e')});
  return {...parts[500],basisDigest:fence.basisDigest};
 }},...overrides});
const stations=[{id:'E',rollRoot:h('e'),registered:{player:0,politicalNpc:1}},{id:'W',rollRoot:h('d'),registered:{player:1,politicalNpc:0}}];
const req={id,registry,commitment,planRoot,closedAt};
async function setup(){
 const compiler=await compile();
 const ckpts=parts.map(({part})=>({part,counts:[0,0],npcManifest,crosswalkRoot,memberRoot:h('d')}));
 ckpts[500]=await compiler.projectPart(500);
 const {text,partitionRoot}=await compiler.assemble(ckpts);
 const opts={db:{prepare:()=>({bind:()=>({first:()=>({player_roll_root:playerRollRoot,npc_manifest:npcManifest,
   player_registered:1,npc_registered:1,political_population:fence.population,npc_plan_json:JSON.stringify(pkg.plan),manifest_digest:authorityPin})})})},
   readPrivatePackage,readPrivatePartitions:async()=>text,
   readApprovedPartitionPin:async scope=>({...scope,verified:true,partitionRoot,crosswalkRoot,directoryRoot}),
   readVerifiedPlan:async()=>({verified:true,scope:'official-frozen-stations',electionId:id,planRoot,registry,commitment,closesAt:closedAt,stations})};
 return {compiler,ckpts,opts};
}
test('approved district assignment creates exactly one eligible placement and player stream',async()=>{
 const {opts,ckpts}=await setup();
 assert.deepEqual(ckpts[500].counts,[1,0]);
 const plan=await createVerifiedPartitionPlanReader(opts)(req);
 assert.equal(plan.scope,'official-station-partitions');assert.equal(plan.parts.length,502);
 assert.deepEqual(plan.parts[0].stations,[{id:'W',registered:1}]);
 assert.deepEqual(plan.parts.at(-1).stations,[{id:'E',registered:1}]);
 assert.doesNotMatch(JSON.stringify(plan),/PN040/);
});
test('reject unsigned, changed or missing crosswalk',async()=>{
 await assert.rejects(compile({readApprovedCrosswalk:async()=>null}),/approved/);
 await assert.rejects(compile({readApprovedCrosswalk:async()=>({...approved,assignments:assignments.slice(1)})}),/approved/);
 await assert.rejects(compile({readApprovedCrosswalk:async()=>({...approved,crosswalkRoot:h('0')})}),/drift/);
});
test('reject incomplete manifest or data changed after approval',async()=>{
 const {opts,compiler,ckpts}=await setup();
 await assert.rejects(compiler.assemble(ckpts.slice(1)),/missing/);
 await assert.rejects(createVerifiedPartitionPlanReader({...opts,readPrivatePartitions:async()=>'{}'})(req),/drift/);
 await assert.rejects(createVerifiedPartitionPlanReader({...opts,readApprovedPartitionPin:async()=>null})(req),/unapproved/);
 await assert.rejects(createVerifiedPartitionPlanReader({...opts,readPrivatePackage:async()=>'{}'})(req),/untrusted-roll/);
});
test('same national totals with shifted station counts are not accepted',async()=>{
 const {opts}=await setup();
 const plan=await opts.readVerifiedPlan();
 const shifted=stations.map((s,i)=>({...s,registered:{...s.registered,politicalNpc:i}}));
 await assert.rejects(createVerifiedPartitionPlanReader({...opts,readVerifiedPlan:async()=>({...plan,stations:shifted})})(req),/station-mismatch/);
});

