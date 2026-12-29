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

import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {assemble,plan} from './schedule.mjs';
import {stagger} from './retime.mjs';
import {reserveOwners,intersectionPlan} from './conflicts.mjs';

const input=process.env.RURAL_INPUT;
test('redistribute drive slack without adding a vehicle or exceeding the original speed profile',
  {skip:!input},()=>{
    const read=name=>JSON.parse(readFileSync(join(input,name+'.json'))).rows;
    const od=read('od'),round=read('round'),manager=intersectionPlan(reserveOwners());
    for(const line of ['xlr-yd-sy-02-village-0128','xlr-yd-fy-02-hamlet-0047','xlr-yd-bc-03-village-0082']){
      const row={...od.find(q=>q.line===line),...round.find(q=>q.line===line)};
      const p=plan([row],[],15),draft=assemble(p,'测试',s=>s);
      assert.equal(manager.find(draft).reason,'own-traffic');
      const {draft:next,candidate}=stagger(draft,p,15,manager);
      assert.deepEqual(next.vehicles,draft.vehicles);
      assert.deepEqual(next.stations,draft.stations);
      assert(Number.isSafeInteger(candidate.phaseMs));
      assert(next.period/next.vehicles.length<=900_000);
      for(const [i,c] of next.calls.entries()){
        assert(c.travel>=row.legs[i].travel);
        assert.deepEqual(c.rows.map(q=>q.slice(1)),draft.calls[i].rows.map(q=>q.slice(1)));
      }
    }
  });
