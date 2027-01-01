import test from 'node:test';
import assert from 'node:assert/strict';
import {metre as m} from '../../../site/city2d-grid.js';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {metroLine} from './metro-plan.mjs';
import {planRailLinks} from './rail-link.mjs';
import {auditRailTimings} from './rail-link-timing.mjs';
import {verifyInstalledLinks} from './rail-link-audit.mjs';

const district='YD-D01';
const pin={...mapFormat,revision:'transfer-test',manifestDigest:'1'.repeat(64)};
const dry={water:()=>null,boundary:{type:'Polygon',coordinates:[[[0,0],[10,0],[10,10],[0,10],[0,0]]]}};
const pt=(x,y)=>[(5000+x)*m,(5000+y)*m];
function sample(shared=false){
  const gate=(id,x,y)=>({id,name:id,district,shaft:pt(x,y),point:pt(x,y-2)});
  const a=metroLine('aa','一线',district,[gate('a0',-2200,0),gate('a1',0,0)],{depthM:30});
  const b=metroLine('bb','二线',district,[gate('b0',shared?0:120,0),gate('b1',0,2100)],{depthM:42});
  const x=a.stations[1],y=b.stations[0];
  if(shared)x.hub=y.hub='hub';
  x.galleryDepthM=24;
  x.access=[x.point,x.shaft,pt(-10,12),x.platform];
  const shard={format:mapFormat,city:'TEST',state:'TEST',legacy:[],places:[],specs:[],district,metro:{lines:[a,b]}};
  const {links,stats}=planRailLinks(shard,dry);
  assert.deepEqual(links,[{a:'a1',b:'b0',viaM:12}]);
  const descriptor=(l,s)=>({lineId:l.id,lineName:l.name,stationId:s.id,stationName:s.name,viaM:12,shaft:[...s.shaft]});
  x.transfers=[descriptor(b,y)];y.transfers=[descriptor(a,x)];
  return {shard,links,stats,x,y};
}

test('compiled concourses match both directions of each surveyed platform walk and lift',()=>{
  for(const shared of [false,true]){
    const {shard,links,stats}=sample(shared),before=structuredClone(shard);
    const result=auditRailTimings(shard,links,pin);
    assert.deepEqual(result,{directions:2,maxTransferM:stats.maxTransferM,maxTransferMs:stats.maxTransferMs});
    assert.deepEqual(shard,before);
  }
});

test('the timing audit rejects stale station identity, shifted shaft, duplicate or one-way authority',()=>{
  for(const mutate of [
    q=>q.x.transfers[0].shaft[0]+=m,
    q=>q.y.transfers[0].stationName='改名站',
    q=>q.x.transfers[0].lineId='old',
    q=>q.y.transfers[0].viaM=6,
    q=>q.y.transfers.push(q.y.transfers[0]),
    q=>q.x.transfers=[],
    q=>q.links=[],
    q=>q.links.push(q.links[0])
  ]){
    const sampleMap=sample();
    mutate(sampleMap);
    assert.throws(()=>auditRailTimings(sampleMap.shard,sampleMap.links,pin));
  }
});

test('a bent connection reverses every corner and rounds each walking leg separately',()=>{
  const {shard,links,x,y}=sample();
  const direct=auditRailTimings(shard,links,pin);
  const via=[pt(20,30),pt(90,30)];
  links[0].via=via;
  x.transfers[0].via=via;
  y.transfers[0].via=via.toReversed();
  const bent=auditRailTimings(shard,links,pin);
  const walk=d=>Math.ceil(d/1.4*1000);
  assert.equal(bent.maxTransferMs-direct.maxTransferMs,
    walk(Math.hypot(20,30))+walk(70)+walk(Math.hypot(30,30))-walk(120));
  y.transfers[0].via=via;
  assert.throws(()=>auditRailTimings(shard,links,pin));
});

test('verification reads the installed directions and cannot synthesize missing links from a plan',()=>{
  const {shard,x,y}=sample(),planned=planRailLinks(shard,dry);
  const before=structuredClone(shard);
  assert.equal(verifyInstalledLinks(shard,dry,planned,pin).directions,2);
  assert.deepEqual(shard,before);
  y.transfers=[];
  assert.throws(()=>verifyInstalledLinks(shard,dry,planned,pin),/reciprocal/);
  x.transfers=[];
  assert.throws(()=>verifyInstalledLinks(shard,dry,planned,pin),/unverified interchange/);
});
