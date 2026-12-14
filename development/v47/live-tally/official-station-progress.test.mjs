import test from 'node:test';
import assert from 'node:assert/strict';
import {newOfficialStationProgress,publicStationProgress} from './official-station-progress.mjs';
const H=x=>x.repeat(64),id='c38-ref-station-qa';
const stations=[
 {id:'north-station',rollRoot:H('1'),registered:{player:2,politicalNpc:30}},
 {id:'south-station',rollRoot:H('2'),registered:{player:1,politicalNpc:10}},
 {id:'empty-station',rollRoot:H('3'),registered:{player:0,politicalNpc:0}},
];
const plan={verified:true,scope:'official-frozen-stations',electionId:id,registry:H('a'),commitment:H('b'),planRoot:H('c'),closesAt:100,stations};
const args={id,phase:'counting',closedAt:101,asOfGameMs:140,playerRegistered:3,politicalNpcRegistered:40};
const signed=(v,more={})=>({id,verified:true,reconciled:true,stationId:v.id,rollRoot:v.rollRoot,evidenceRoot:H('d'),
 planRoot:plan.planRoot,registry:plan.registry,commitment:plan.commitment,verifiedAt:120,reconciledRegistered:v.registered,counts:{player:{yes:0,no:0,blank:0,invalid:0},
 politicalNpc:v.id==='north-station'?{yes:19,no:9,blank:1,invalid:0}:v.id==='south-station'?{yes:1,no:9,blank:0,invalid:0}:{yes:0,no:0,blank:0,invalid:0}},...more});
function bound(sets=[]){return newOfficialStationProgress({readVerifiedPlan:async()=>plan,readCertifiedStationReports:async()=>sets});}
test('only stations with both sources fully accounted for count; empty stations need a witness too',async()=>{
 assert.deepEqual(await bound()(args),{total:3,completed:0,results:[]});
 assert.equal((await bound([signed(stations[0])])(args)).completed,1);
 assert.equal((await bound([signed(stations[0]),signed(stations[1])])(args)).completed,2);
 const done=await bound(stations.map(v=>signed(v)))(args);assert.equal(done.completed,3);
 assert.deepEqual(done.results.map(x=>[x.id,x.turnoutBp,x.yesShareBp,x.noShareBp]),
  [['north-station',9063,6786,3214],['south-station',9091,1000,9000]]);
 const safe=publicStationProgress({total:3,completed:1,results:[{id:'tiny-station',registered:1,yes:1,no:0,invalid:0,blank:0}]},'counting');
 assert.deepEqual(safe,{total:3,completed:1,results:[]});
});
test('unapproved, partial, other-poll, duplicate and future attestations cannot advance station progress',async()=>{
 for(const x of [{verified:false},{reconciled:false},{id:'different'},{verifiedAt:141},{reconciledRegistered:{player:2,politicalNpc:29}},{planRoot:H('e')}])
  await assert.rejects(bound([signed(stations[0],x)])(args),/uncertified-station/);
 await assert.rejects(bound([signed(stations[0]),signed(stations[0])])(args),/uncertified-station/);
 await assert.rejects(bound()({...args,politicalNpcRegistered:41}),/station-roster-total-mismatch/);
 const unknown=newOfficialStationProgress({readVerifiedPlan:async()=>null,readCertifiedStationReports:async()=>{throw Error('must not read');}});
 assert.equal(await unknown(args),null);
});
test('before the official close there is no progress leakage or evidence read',async()=>{
 let reads=0;
 const r=newOfficialStationProgress({readVerifiedPlan:async()=>plan,readCertifiedStationReports:async()=>{reads++;return [];}});
 assert.deepEqual(await r({...args,phase:'open',closedAt:null}),{total:3,completed:null,results:[]});
 assert.equal(reads,0);assert.deepEqual(publicStationProgress({total:3,completed:1,postedParts:900},'open'),{total:3,completed:null,results:[]});
 assert.deepEqual(publicStationProgress({total:3,completed:1,postedParts:900},'counting'),{total:3,completed:1,results:[]});
 assert.equal(publicStationProgress({postedParts:3,plannedParts:5},'counting'),null);
});
