import assert from 'node:assert/strict';
import test from 'node:test';
import {mapFormat,newBuildingId} from '../../../site/city2d-map-contract.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {metroLine} from './metro-plan.mjs';
import {surveyStoreId,surveyReferenceId} from './shopping-targets.mjs';
import {compressDoors} from './shopping-survey.mjs';
import {shoppingAssignments,applyShopping,auditShopping} from './shopping.mjs';

function sample(){
  const place={id:'TEST/town/1',name:'试验镇',blocks:[],highWater:4};
  for(const i of [1,2,41,42])place.blocks.push([i,30,1,1,0,[i===42?1:0],[],place.blocks.length+1]);
  const size={frontage:288,depth:192,levels:1,grossM2:96,usableM2:74,freeM2:65,walkableM2:52};
  const district='TEST',shard={format:mapFormat,district,city:'City',state:'State',places:[place],
    specs:[{...size,kind:'housing',use:'residential',type:'detached',units:1,people:2},
       {...size,kind:'service',use:'retail',type:'shop',capacity:{amount:30,unit:'people'}}],legacy:[]};
  const view=openDistrict(shard),door=n=>view.locate(newBuildingId(place.id,n));
  const gate=(lot,id)=>({id,name:id,plotId:lot.id,point:lot.point,shaft:[lot.point[0],lot.point[1]+54]});
  const line=metroLine('xlr-local-test','试验线',district,[gate(door(2),'from'),gate(door(3),'to')]);
  const regional={kind:'local',line:line.id,settlement:place.id,sourceDoor:door(1).id,targetDoor:door(4).id};
  shard.metro={lines:[line],regional:[regional]};
  const rows=[[place.id,door(1).id,[1,2],[]]];
  return {shard,rows,door,regional,place,line};
}

test('compressed source rows preserve legacy tokens and generated door ranges without reassignment',()=>{
  const {place,door}=sample();
  assert.deepEqual(compressDoors(place.id,[door(3).id,'road-9',door(1).id,door(4).id]),[[1,1,3,2],['road-9']]);
  assert.throws(()=>compressDoors('TEST/other/1',[door(1).id]));
});

test('each local assignment requires real homes, two distinct stops and an accessible public store',()=>{
  const {shard,rows,door,regional,line}=sample();
  const apply=()=>shoppingAssignments(shard,{},rows);
  assert.deepEqual(apply(),{routes:[[line.id,'from','to',door(4).id]],doors:[[door(1).id,0],[door(2).id,0]]});
  assert.throws(()=>shoppingAssignments(shard,{district:{id:'elsewhere'}},rows));
  assert.throws(()=>shoppingAssignments(shard,{},[]),/missing district/);
  assert.throws(()=>shoppingAssignments(shard,{},[...rows,...rows]),/duplicate/);
  regional.targetDoor=door(2).id;
  assert.throws(apply,/unverified shopping service/);
  regional.targetDoor=door(4).id;
  rows[0][2]=[1,3];
  assert.throws(apply,/no measured shopping approach/);
});

test('legacy lodging targets are corrected only in the original district and rejected by both assignment paths',()=>{
  for(const [district,old,store] of [['YD-XL-05-D03','road-1183247866','road-1183247865'],
    ['YD-XL-05-D04','road-1086767938','road-1086767937'],['YD-XL-XLC-YX','road-972792490','road-968959560']]){
    assert.equal(surveyStoreId(district,old),store);
    assert.equal(surveyStoreId(district,store),store);
    assert.equal(surveyStoreId('elsewhere',old),old);
  }
  const {shard,rows,door,line}=sample();
  shard.specs[1].type='lodging';
  assert.throws(()=>shoppingAssignments(shard,{},rows),/unverified shopping service/);
  shard.metro.regional=[];
  rows[0][1]=[line.id,'from','to',door(4).id];
  assert.throws(()=>shoppingAssignments(shard,{},rows),/unverified shopping service/);
});

test('the public audit rejects injected routes and omitted district tables',()=>{
  const {shard}=sample(),summary={streets:{}};
  shard.metro.regional=[];
  assert.throws(()=>auditShopping(shard,{}));
  applyShopping({shard,summary},{});
  assert.deepEqual(auditShopping(shard,{}),{shoppingDoors:0,shoppingRoutes:0});
  assert.deepEqual(summary.streets,{shoppingDoors:0,shoppingRoutes:0});
  assert.throws(()=>applyShopping({shard,summary},{}));
  shard.shopping.routes.push(['line','entry','exit','shop']);
  assert.throws(()=>auditShopping(shard,{}));
});

test('a refreshed market survey retains only the five original station references',()=>{
  const district='YD-XL-05-D04',market='road-1086767937',old='road-1086767938';
  for(const suffix of ['27','57','7s','8e']){
    const source='xlb-yd-xl-05-dispersed-0011-'+suffix;
    assert.equal(surveyReferenceId(district,source,market),old);
    assert.equal(surveyReferenceId(district,source,old),old);
    assert.equal(surveyReferenceId('elsewhere',source,market),market);
    assert.equal(surveyReferenceId(district,source,'another'), 'another');
  }
  assert.equal(surveyReferenceId(district,'xlb-yd-xl-05-dispersed-0011-1o',market),market);
  assert.equal(surveyReferenceId('YD-XL-05-D03','xlb-yd-xl-05-village-0122-5a','road-1183247865'),'road-1183247866');
});
