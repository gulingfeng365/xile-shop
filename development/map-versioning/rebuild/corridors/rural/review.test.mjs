// CITY_NATIONAL=1 node corridors/rural/review.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {domains,oldDependency} from './verify.mjs';
import {candidate} from './build.mjs';

test('sweep grouping spans district edges, touching limits and transitive intersections',()=>{
  const paths=[{left:35,right:40,top:10,bottom:15,id:'D'},
    {left:10,right:20,top:0,bottom:10,id:'B'},{left:20,right:30,top:10,bottom:15,id:'C'},
    {left:10,right:20,top:-12,bottom:-2,id:'E'},{left:0,right:10,top:0,bottom:10,id:'A'}];
  const clusters=domains(paths).map(group=>group.map(q=>q.id).sort().join('')).sort();
  assert.deepEqual(clusters,['ABC','D','E']);
  assert.deepEqual(domains([]),[]);
});
test('preserved shafts, trains and doors lose eligibility when another line starts feeding them',()=>{
  const q={line:'old',protect:[],pairs:[{from:'town'}],transferHomes:0,transferUnits:0};
  const prior={places:[{id:'town',blocks:[[1,2]]}],
    metro:{regional:[{line:'old',targetDoor:'shop'}],lines:[
      {id:'old',periodMs:60_000,stations:[{id:'a',point:[1,2]},{id:'b',point:[4,5]}]},
      {id:'other',stations:[{id:'c'},{id:'d'}]}]}};
  oldDependency(q,prior,structuredClone(prior));
  assert.throws(()=>oldDependency({...q,protect:['protected']},prior,prior));
  assert.throws(()=>oldDependency({...q,transferHomes:1},prior,prior));
  for(const edit of [m=>m.places[0].blocks[0][1]++,m=>m.metro.regional[0].targetDoor='market',
    m=>m.metro.lines[0].periodMs++,m=>m.metro.lines[0].stations[1].point[0]++,
    m=>m.metro.lines[1].stations[0].transfers=[{lineId:'old',stationId:'a'}]]){
    const target=structuredClone(prior);edit(target);
    assert.throws(()=>oldDependency(q,prior,target));
  }
});
test('the rebuild gate accepts public original rural line IDs only',async()=>{
  const data={source:{rows:[{line:'xlr-village-3'}]}};
  for(const v of [['unknown'],['xlr-village-3','xlr-village-3'],[{}],{},'xlr-village-3']){
    await assert.rejects(candidate(data,30,v),/unique original rural line IDs/);
  }
  await assert.rejects(candidate(data,31),/select 15, 30 or 45/);
});
