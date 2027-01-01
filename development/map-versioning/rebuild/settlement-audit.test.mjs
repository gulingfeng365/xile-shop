import test from 'node:test';
import assert from 'node:assert/strict';
import {streetRow,streetInset,streetTop,metre} from '../../../site/city2d-grid.js';
import {streetX,overlaps,contains} from '../../../site/city2d-rebuild-block.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {districtSurvey,districtFrontiers,thresholdCandidates,verifyWalkLimit} from './settlement-audit.mjs';

function sample(codes){
  const id='YD-TEST-01/town/0001';
  const place={id,name:'测试镇',kind:'town',blocks:[]};
  for(const [offset,code] of codes.entries()){
    if(code==null)continue;
    place.blocks.push([40+offset,38,1,1,0,[code],[],place.blocks.length+1]);
  }
  const size={frontage:288,depth:192,levels:1};
  const shard={district:'YD-TEST-01-D01',places:[place],legacy:[],specs:[
    {...size,kind:'housing',type:'detached',units:1},
    {...size,kind:'service',type:'shop',use:'retail'},
    {...size,kind:'service',type:'hospital',use:'healthcare'},
    {...size,kind:'service',type:'terminal',use:'transport'}
  ]};
  const blocks=place.blocks.map(r=>readBlock(shard,place,r));
  const lots=blocks.flatMap(b=>b.lots).map(q=>({...q,units:q.spec.units??0}));
  const centres=new Map([[id,lots[0].point]]);
  const view={around:r=>blocks.filter(q=>overlaps(q.envelope,r,.0001)),
    at:(x,y)=>blocks.find(q=>contains(q.envelope,x,y))};
  return {shard,centres,lots,view};
}

const missing={at:()=>undefined};
const townRoad={at(x,y){
  const i=Math.floor(x/840),j=streetRow(y);
  if(j!==38||i<40||i>50)return;
  return {key:i,x:i*840,y:streetTop(j),dy:streetInset(j),boxes:[],streetLights:[]};
}};

test('thresholds measure the two entrances, retain actual service classes, and include the exact walking limit',()=>{
  const data=sample([...Array(24).fill(0),1,2,3]),{shard,centres,lots,view}=data;
  let full;
  const [report]=districtSurvey(shard,centres,{detail:r=>{full=r}});
  assert.equal(report.blocks,27);
  assert.equal(report.components,1);
  assert.equal(report.housing,24);
  assert.equal(report.services,3);
  assert.equal(report.shops,1);
  assert.equal(report.stations,1);
  assert.equal(report.centre,lots[0].id);
  assert.equal(report.service.over800,2);
  assert.equal(report.retail.over800,2);
  const expected=24*840/metre+3;
  const ground=streetGround(view);
  assert.equal(ground.walk(lots[0].point,lots[24].point).distanceM,expected);
  assert.equal(report.retail.maxM,expected);
  assert.deepEqual(report.retail.worst,[lots[0].id,lots[24].id]);
  const cases=thresholdCandidates(full);
  assert.equal(cases.service.length,2);
  const door={...lots[0],witness:lots[24].id,upperM:expected};
  const at=verifyWalkLimit(ground,[door],[lots[24]],{radius:expected});
  assert.equal(at.recovered[0][5],expected);
  const short=verifyWalkLimit(ground,[door],[lots[24]],{radius:expected-1});
  assert.equal(short.over[0].at(-1),'street');
  const far=verifyWalkLimit(ground,[door],[lots[24]]);
  assert.equal(far.over[0].at(-1),'radius');
  assert.equal(far.unresolved.length,0);
});

test('missing local venues and inaccessible venues are distinct, even when a house has no transfer',()=>{
  const home=sample([0,0]);
  const [none]=districtSurvey(home.shard,home.centres);
  assert.equal(none.service,null);
  assert.equal(none.retail,null);
  assert.equal(none.station,null);
  const {shard,centres,lots,view}=sample([0,null,null,null,1]);
  const [cut]=districtSurvey(shard,centres,{retained:missing});
  assert.equal(cut.components,2);
  assert.equal(cut.service.unreachable,1);
  assert.equal(cut.service.over800,0);
  assert.equal(cut.service.maxM,null);
  assert.equal(cut.centreServices.unreachable,1);
  assert.deepEqual(cut.joins.pieces.map(p=>p.indices),[[0],[1]]);
  const [closed]=districtFrontiers(shard,[cut],{retained:missing});
  assert.equal(closed.components,2);
  assert.ok(closed.pieces.every(q=>q.exhausted));
  assert.equal(verifyWalkLimit(streetGround(view,missing),[lots[0]],[lots[1]]).unresolved.length,1);
});

test('a projected old street joins two components, a wet cut without a bridge cannot',()=>{
  const {shard,centres,lots,view}=sample([0,null,null,null,1]);
  const [cut]=districtSurvey(shard,centres,{retained:missing});
  const [joined]=districtSurvey(shard,centres,{retained:townRoad});
  assert.equal(joined.components,1);
  assert.equal(joined.joins.checked.length,1);
  const [probe]=districtFrontiers(shard,[cut],{retained:townRoad});
  assert.equal(probe.components,1);
  assert.equal(probe.verified.length,1);
  const [small]=districtFrontiers(shard,[cut],{retained:townRoad,reachM:1});
  assert.equal(small.components,2);
  assert.ok(small.pieces.some(q=>!q.exhausted));
  const water=(a,b)=>(a[0]-streetX(42))*(b[0]-streetX(42))<=0?'测试河':null;
  const [wet]=districtFrontiers(shard,[cut],{retained:townRoad,water});
  assert.equal(wet.components,2);
  assert.ok(wet.pieces.some(q=>q.water.includes('测试河')));
  const ground=streetGround(view,townRoad);
  const open=verifyWalkLimit(ground,[lots[0]],[lots[1]]);
  const denied=verifyWalkLimit(ground,[lots[0]],[lots[1]],{water});
  assert.equal(open.recovered.length,1);
  assert.equal(denied.unresolved.length,1);
  assert.equal(denied.over.length,0);
  const [flooded]=districtSurvey(shard,centres,{retained:townRoad,water});
  assert.equal(flooded.components,2);
});

test('station approach and lift distances count against the same walking budget',()=>{
  const {lots,view}=sample([0,3,2]);
  const ground=streetGround(view);
  const goal={id:'platform',point:lots[1].sidewalk,accessM:22};
  const result=verifyWalkLimit(ground,[lots[0]],[goal]);
  assert.equal(result.recovered[0][5],ground.walk(lots[0].point,goal.point).distanceM+22);
  const next={...goal,accessM:22+1/24};
  const full=verifyWalkLimit(ground,[lots[0]],[next],{exact:true}).recovered[0][5];
  assert.ok(Math.abs(full-(result.recovered[0][5]+1/24))<1e-10);
  assert.equal(verifyWalkLimit(ground,[lots[0]],[next]).recovered[0][5],Math.round(full*100)/100);
  assert.equal(verifyWalkLimit(ground,[lots[0]],[{...goal,accessM:800}]).unresolved.length,1);
  assert.throws(()=>verifyWalkLimit(ground,[lots[0]],[{...goal,accessM:-1}]),/invalid station/);
});

test('two adjacent rebuilt tiles on opposing banks do not authorize an implicit crossing',()=>{
  const {shard,centres}=sample([0,null,1]);
  const water=(a,b)=>Math.min(a[0],b[0])<streetX(41)+420&&Math.max(a[0],b[0])>streetX(41)+420?'测试河':null;
  assert.equal(districtSurvey(shard,centres)[0].components,1);
  assert.equal(districtSurvey(shard,centres,{water})[0].components,2);
});
test('a short direct walk also requires dry frontage, a valid return and a dry door approach',()=>{
  // Two separate corners, only joined along this one continuous sidewalk.
  const a={id:'a',point:[0,0],units:1},b={id:'b',point:[96,0]};
  const ground={anchors:p=>[{id:'same',sign:1,node:{key:p[0],p}}],
    clear:()=>true,neighbours:()=>[],lookup:()=>({})};
  assert.equal(verifyWalkLimit(ground,[a],[b]).recovered[0][5],4);
  const water=(p,q)=>(p[0]-48)*(q[0]-48)<0;
  assert.equal(verifyWalkLimit(ground,[a],[b],{water}).unresolved.length,1);
  assert.equal(verifyWalkLimit({...ground,bridgeDeck:()=>true},[a],[b],{water}).recovered.length,1);
  assert.equal(verifyWalkLimit({...ground,clear:(p,q)=>p[0]<=q[0]},[a],[b]).unresolved.length,1);
  const c={...a,point:[0,24],sidewalk:[0,0]};
  assert.equal(verifyWalkLimit(ground,[c],[b],{water:(p,q)=>p[1]!==q[1]}).unresolved.length,1);
});

test('large door batches retain the same physical cut-off as an individual walk',()=>{
  const {view,lots}=sample([0,0,1]);
  const ground=streetGround(view),shop=lots[2];
  const distance=verifyWalkLimit(ground,[lots[0]],[shop],{exact:true}).recovered[0][5];
  for(const size of [65,515]){
    const doors=Array.from({length:size},(_,i)=>({...lots[0],id:'home'+i}));
    assert.equal(verifyWalkLimit(ground,doors,[shop],{radius:distance}).recovered.length,size);
    assert.equal(verifyWalkLimit(ground,doors,[shop],{radius:distance-1/24}).unresolved.length,size);
  }
});
