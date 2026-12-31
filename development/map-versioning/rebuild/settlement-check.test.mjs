import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mapFormat,routeMetres,buildingPrefix} from '../../../site/city2d-map-contract.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {housingDesign} from './housing-design.mjs';
import {checkPassages,verifyComponentTree} from './settlement-check.mjs';
import {compareAccess} from './settlement-compare.mjs';
import {verifyGateBlock} from './settlement-gates.mjs';
import {hash} from './artifact.mjs';
import {auditSettlementLinks,settlementParent} from './settlement-plan.mjs';

function example(horizontal=false){
  const id='YD-TEST-01/village/1',district='YD-TEST-01-D01',name='南街地下通道';
  const prefix=buildingPrefix(id),tunnel='xlp-'+prefix+'1-'+prefix+'2';
  const gate=[[-1,tunnel+'-a','南街西口'],[-1,tunnel+'-b','南街东口']];
  const blocks=[[560,580,2,2,0,[0],[],1,0,gate[0]],[horizontal?566:560,horizontal?580:586,2,2,0,[0],[],2,0,[gate[1]]]];
  const place={name:'南街',id,blocks,highWater:2};
  const specs=[housingDesign({type:'detached',levels:1,perFloor:1,grade:0,householdSize:1})];
  const shard={format:mapFormat,district,city:'test',state:'test',specs,legacy:[],places:[place]};
  const [left,right]=blocks.map(b=>readBlock(shard,place,b)),ends=[left.stations[0],right.stations[0]];
  const [a,b]=ends,path=[a.point,a.shaft,b.shaft,b.point],d=routeMetres(path);
  const [u,v]=[left.lots[0],right.lots[0]];
  const pair={settlement:id,from:u.id,to:v.id};
  shard.footways={roads:[],bridges:[],pairs:[],transfers:[{...pair,reason:'no-safe-street',start:u.point,end:v.point}]};
  shard.passages=[{id:tunnel,district,...pair,name,ends,depthM:6,path,distanceM:d+12,durationMs:Math.ceil((d/1.4+14)*1000)}];
  return {shard,left,right,place,pair};
}
function audit(shard){
  const view=openDistrict(shard);
  return checkPassages(shard,view,streetGround(view));
}

test('the two lift mouths, original door routes and six metre descents are all required',()=>{
  const {shard}=example(),stats=audit(shard);
  assert.equal(stats.passages,1);
  assert.throws(()=>audit(example(true).shard),/foundation/);
  assert.equal(stats.pending,0);
  assert.ok(stats.maxDoorM>shard.passages[0].distanceM&&stats.maxDoorM<800);
  assert.equal(stats.maxDurationMs,shard.passages[0].durationMs);
  for(const change of [
    p=>p.durationMs--,p=>p.distanceM-=12,p=>p.depthM=4,p=>p.ends[0].point[0]++,
    p=>p.path.splice(1,2),p=>p.ends[1].shaft[1]++,p=>p.ends[0].plotId=p.ends[1].plotId
  ]){
    const input=structuredClone(shard);
    change(input.passages[0]);
    assert.throws(()=>audit(input));
  }
  shard.passages.length=0;
  assert.throws(()=>audit(shard),/unused registered/);
  for(const r of shard.places[0].blocks)r.length=9;
  assert.equal(audit(shard).pending,1);
});

test('all original blocks must participate and duplicate links cannot mask a separate component',()=>{
  const {left,right,place,pair}=example();
  const groups=[[0,1],[1,1]],at=id=>id===pair.from?left:right;
  verifyComponentTree(place,groups,[pair],at);
  assert.throws(()=>verifyComponentTree(place,groups,[],at),/missing connection/);
  assert.throws(()=>verifyComponentTree(place,groups,[pair,pair],at),/duplicate connection/);
  assert.throws(()=>verifyComponentTree(place,[[0,1]],[],at),/uncovered/);
  assert.throws(()=>verifyComponentTree(place,[[0,2],[1,1]],[pair],at),/duplicate/);
});

test('the pre-link pin, ordinal inventory, bridge declarations and transfer categories reconcile',()=>{
  const {districts,digest,revision}=JSON.parse(readFileSync(new URL('./settlement-roads.json',import.meta.url)));
  assert.equal(revision,settlementParent.revision);
  assert.equal(hash({revision,districts}),digest);
  assert.equal(new Set(districts.map(r=>r.district)).size,188);
  let gaps=0,pairs=0,roads=0,bridges=0;
  const kinds={};
  for(const {groups,footways:f} of districts){
    gaps+=groups.reduce((s,[,g])=>s+g.length-1,0);
    pairs+=f.pairs.length;
    roads+=f.roads.length;
    bridges+=f.bridges.length;
    const edges=new Set(f.roads.map(r=>r.join(',')));
    assert.equal(edges.size,f.roads.length);
    for(const b of f.bridges)assert.ok(edges.has(b.edge.join(',')));
    for(const t of f.transfers)kinds[t.reason]=(kinds[t.reason]??0)+1;
  }
  assert.equal(gaps,505);
  assert.equal(pairs,295);
  assert.equal(roads,1290);
  assert.equal(bridges,289);
  assert.deepEqual(kinds,{'no-safe-street':196,distance:12,'existing-gallery':2});
  assert.deepEqual(auditSettlementLinks({}),{});
  assert.throws(()=>auditSettlementLinks({district:'none',footways:{}}),/unauthorized/);
});

test('the same door pair must preserve lift geometry and both directions of each approach',()=>{
  const {shard}=example(),view=openDistrict(shard);
  const routes=new Map(),summary={revision:'prior'};
  checkPassages(shard,view,streetGround(view),undefined,(kind,q,p,paths)=>{
    assert.equal(paths.length,4);
    assert.equal(kind,'passage');
    const key=JSON.stringify([q.settlement,q.from,q.to]);
    routes.set(key,{kind,geometry:hash(p),travel:hash(paths)});
  });
  const prior={routes,summary};
  assert.equal(compareAccess(prior,prior).same.passage,1);
  for(const key of ['geometry','travel','kind']){
    const changed=structuredClone(prior);
    changed.routes.values().next().value[key]='different';
    assert.equal(compareAccess(prior,changed).changed.length,1);
  }
  const missing={summary,routes:new Map()};
  assert.equal(compareAccess(prior,missing).changed[0].after,null);
  assert.equal(compareAccess(missing,prior).changed[0].before,null);
});

test('adding a street lift keeps every bay and permits out-and-back visits to the neighbouring dwelling',()=>{
  const {shard,place,left}=example(),view=openDistrict(shard),ground=streetGround(view);
  const old=readBlock(shard,place,place.blocks[0].slice(0,9));
  const result=verifyGateBlock(old,left,view,ground);
  assert.equal(result.housing,1);
  assert.equal(result.lifts,1);
  assert.equal(result.walks,2);
  assert.throws(()=>verifyGateBlock(left,old,view,ground),/prior gate/);
  old.lots[0].bays.pop();
  assert.throws(()=>verifyGateBlock(old,left,view,ground),/parking/);
});
