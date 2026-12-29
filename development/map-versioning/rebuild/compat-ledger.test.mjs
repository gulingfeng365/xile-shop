import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {bayId,mapFormat,newBuildingId} from '../../../site/city2d-map-contract.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {housingDesign} from './housing-design.mjs';
import {reviewRegionalDistrict,reviewRegionalIdentity,regionalBaseline} from './compat-ledger.mjs';
import {hash} from './artifact.mjs';

const district='YD-BC-02-D01',place='YD-BC-02/village/0005',first=newBuildingId(place,1);
const ledger=[['rural',first,newBuildingId(place,2)]];
function fixture(station=false) {
  const row=[9011,10100,3,3,0,[0,0],[0,0],1];
  if(station)row.push(0,[0,'test-lift','示例站']);
  const design=housingDesign({type:'detached',perFloor:1,levels:2,householdSize:3,grade:2});
  return {format:mapFormat,district,city:'YD-BC-02',state:'YD-BC',specs:[design],legacy:[],
    places:[{id:place,name:'示例村',highWater:8,blocks:[row,[9020,10100,3,3,0,[0,0],[0,0],5]]}]};
}

test('measure old and new frontage by physical bay, not by added line count',()=>{
  const old=fixture(),next=fixture(true);
  assert.deepEqual(reviewRegionalDistrict(old,old,ledger),{
    district,doors:8,oldDoors:0,newDoors:8,blocks:2,anchors:2,retiredParking:[]
  });
  const report=reviewRegionalDistrict(old,next,ledger);
  assert.deepEqual(report.retiredParking,[bayId(first,openDistrict(old).locate(first).bays.length)]);
  assert.throws(()=>reviewRegionalDistrict(next,old,ledger),/prior station/);
  assert.deepEqual(next,fixture(true));
});

test('multiple side lifts keep every existing bay and retain any preexisting station',()=>{
  const prior=fixture(true),current=structuredClone(prior);
  const row=current.places[0].blocks[0];
  row[9]=[row[9],[-1,'side-a','甲'],[-4,'side-b','乙']];
  assert.deepEqual(reviewRegionalDistrict(prior,current,ledger).retiredParking,[]);
  assert.equal(openDistrict(current).at(...openDistrict(current).locate(first).point).stations.length,3);
});

test('editions with the same original doors must agree on every route and station serial',()=>{
  const original=fixture(),next=fixture(),second=newBuildingId(place,2),id='xlr-local-'+first;
  const row=['local',first,second,first,second,18,1];
  next.metro={
    regional:[{kind:'local',settlement:place,sourceDoor:first,destination:place,targetDoor:second,line:id}],
    lines:[{id,depthM:18,stations:[
      {id:id+'-from',name:'示例村居住区1号站',plotId:first},
      {id:id+'-to',name:'示例村商贸1站',plotId:second}
    ]}]
  };
  assert.equal(reviewRegionalDistrict(original,next,[row]).anchors,2);
  for(const other of [
    [row,row], [['local',second,first,first,second,18,1]],
    [['local',first,second,second,first,18,1]],[[...row.slice(0,5),24,1]],
    [[...row.slice(0,6),2]]
  ])assert.throws(()=>reviewRegionalDistrict(original,next,other),/route ledger/);
  for(const edit of [
    m=>m.regional[0].destination+='-other',
    m=>m.regional[0].line=null,
    m=>m.lines[0].stations[0].name='新站',
    m=>m.lines[0].stations.reverse(),
    m=>m.lines.push(m.lines[0]),
    m=>m.regional.pop()
  ]){
    const bad=structuredClone(next);
    edit(bad.metro);
    assert.throws(()=>reviewRegionalDistrict(original,bad,[row]),/route ledger/);
  }
});

test('unchanged anchors cannot conceal reallocation of a different block or a dwelling design',()=>{
  for(const change of [
    s=>s.places[0].blocks[1][0]++,
    s=>s.places[0].blocks[1][7]++,
    s=>s.places[0].blocks[1][5].reverse().pop(),
    s=>s.places[0].highWater++,
    s=>s.specs[0].grade++,
    s=>s.places[0].name='不同名称',
    s=>s.legacy.push(['road-123',0,'示例']),
    s=>s.state='YD-OTHER'
  ]){
    const edited=structuredClone(fixture());
    change(edited);
    assert.throws(()=>reviewRegionalDistrict(fixture(),edited,ledger),/changed/);
  }
  assert.throws(()=>reviewRegionalDistrict(fixture(),fixture(),[['rural',first,'missing']]),/anchor/);
  assert.throws(()=>regionalBaseline('',{format:1}),/required/);
});

const baseRoot=process.env.REGIONAL_BASE,root=process.env.REGIONAL_TARGET;
test('reconcile the original pinned survey against every district and actual retained bay count',
  {skip:!baseRoot||!root},()=>{
    const expected=JSON.parse(readFileSync(process.env.REGIONAL_PIN));
    const args={baseRoot,root,expected};
    const retired=[];
    const report=reviewRegionalIdentity({...args,onRetiredParking:keys=>retired.push(...keys)});
    assert.equal(report.districts,296);
    assert.equal(report.doors,report.newDoors+report.oldDoors);
    assert.equal(report.retiredParking,retired.length);
    const book=JSON.parse(readFileSync(new URL('./regional-ledger.json',import.meta.url)));
    if(book.format===2){
      assert.equal(report.retiredParking,0,'independent side lifts cannot consume any existing bay');
      const edited=structuredClone(book);
      edited.baseDigests[Object.keys(edited.baseDigests)[0]]='f'.repeat(64);
      assert.throws(()=>regionalBaseline(baseRoot,edited),/digest list/);
    }
    assert.equal(report.retiredParkingDigest,hash(retired));
    assert.equal(new Set(retired).size,retired.length);
    assert.throws(()=>reviewRegionalIdentity({...args,expected:report.basePin}),/stale/);
    assert.throws(()=>regionalBaseline(root),/stale/);
    console.log(report);
  });
