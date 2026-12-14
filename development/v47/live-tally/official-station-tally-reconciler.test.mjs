import test from 'node:test';
import assert from 'node:assert/strict';
import {createAuditedStationTally} from './official-station-tally-reconciler.mjs';
const h=x=>x.repeat(64), id='c38-ref-z',ctx={id,closedAt:50,registry:h('a'),commitment:h('b'),planRoot:h('c')};
const bins=(registered,yes,no)=>({registered,yes,no,blank:0,invalid:0}), placements=[{id:'A',registered:15},{id:'B',registered:10}];
const plan={...ctx,scope:'official-station-partitions',verified:true,partitionRoot:h('8'),stations:[
 {id:'A',rollRoot:h('4'),registered:{player:2,politicalNpc:15}},{id:'B',rollRoot:h('5'),registered:{player:0,politicalNpc:10}}],
 parts:[{source:'player',part:0,registered:2,rollRoot:h('6'),stations:[{id:'A',registered:2}]},
 {source:'political-npc',part:0,registered:25,rollRoot:h('7'),memberRoot:h('d'),stations:placements}]};
const receipt=(source,counts,stations)=>({...ctx,source,part:0,evidenceRoot:h('9'),verifiedAt:55,partitionRoot:h('8'),memberRoot:source==='political-npc'?h('d'):undefined,rollRoot:source==='player'?h('6'):h('7'),verified:true,counts,stations});
const a=receipt('player',bins(2,1,1),[{id:'A',counts:bins(2,1,1)}]);
const b=receipt('political-npc',bins(25,16,9),[{id:'A',counts:bins(15,9,6)},{id:'B',counts:bins(10,7,3)}]);
function bind(...rows){return createAuditedStationTally({readVerifiedPartitionPlan:async()=>plan,readVerifiedContributions:async function*(){yield* rows;}});}
test('station completes only after its required proofs, independent of pending sites or batches',async()=>{
 assert.equal((await bind(a)(ctx)).reports.length,0);
 const sparse=(await bind(b)(ctx)).reports;
 assert.deepEqual(sparse.map(x=>x.stationId),['B']);
 const all=(await bind(a,b)(ctx)).reports;
 assert.equal(all.length,2);assert.equal(all[0].counts.player.yes+all[0].counts.politicalNpc.yes,10);
 assert.equal(all[1].counts.politicalNpc.yes,7);
});
test('reject mismatching totals, roll commitments, repeated receipts, and any substitution',async()=>{
 await assert.rejects(bind(a,{...b,counts:bins(25,15,9)})(ctx),/signed-total/);
 await assert.rejects(bind({...b,memberRoot:h('1')})(ctx),/unverified-contribution/);
 await assert.rejects(bind(b,b)(ctx),/unverified-contribution/);
 await assert.rejects(bind({...a,rollRoot:h('d')})(ctx),/unverified-contribution/);
 await assert.rejects(bind({...b,stations:b.stations.map(s=>({...s,id:'A'}))})(ctx),/station-contribution/);
});
