import {test} from 'node:test';
import assert from 'node:assert/strict';
import {designService} from '../../services.mjs';
import {positions,projectedDoors} from './work-door-data.mjs';
import {ceiling,capacityBounds,doorRanges,checkVehicleWalk} from './work-door-ranges.mjs';
import {approved} from '../evidence.mjs';
import {phaseBook,phaseDigest} from './weekly.mjs';
import {readSectors} from './work-sectors.mjs';

test('industry compatibility is independent of a name, a bed, a classroom seat or sales capacity',()=>{
  const box=name=>positions(designService(name));
  assert.equal(box('office'),null);
  assert.equal(box('lodging').sector,11);assert.equal(box('shop').sector,6);
  assert.equal(box('shop').capacity,2);assert.equal(box('clinic').sector,4);
  assert(box('clinic').capacity<designService('clinic').capacity.amount);
  assert(box('school').capacity<designService('school').capacity.amount);
  assert(box('manufacturing-workshop').desks>0);
  assert.equal(box('manufacturing-workshop').sector,7);
  assert.equal(box('construction-service').sector,9);
  assert.equal(box('freight-logistics-terminal').sector,8);
});
test('a real legacy housing receipt has priority over nearby frontages',()=>{
  const a={id:'A',point:[2399.9,0]},b={id:'B',point:[20500,0]};
  const keys=q=>q.map(r=>r.id);
  assert.deepEqual(keys(projectedDoors([a,b],{raw:[0,0]})),['A']);
  const end={raw:[0,0],door:'B',basis:'housing-landing'};
  const doors=projectedDoors([a,b],end);
  assert.deepEqual(keys(doors),['B']);assert.equal(doors[0].offsetM,0);assert(doors[0].receipt);
});
const h=(id,capacity=1,outMs=1000,backMs=1000)=>({id,capacity,offsetM:20,outMs,backMs});
const record=(key,home,work,workers=1)=>({key,workers,home,work,local:0,stock:7,sector:6,
  district:'D',destination:'Y',walkMinutes:20,
  arms:[0,1].map(()=>({fastestMs:3000,worstMs:300000}))});
test('shared dormitory and same workplace slots cannot be spent on two simulated links',()=>{
  const a=h('a'),b=h('b'),x=h('x'),y=h('y');
  const p=record('p',[a,b],[x,y]),q=record('q',[a],[x]);
  assert.equal(ceiling([p,q]),2); // reverse an initially greedy A to X
  assert.equal(ceiling([p,record('q',[a,b],[x,y],9)]),2);
  assert.equal(ceiling([q,record('p',[a],[y])]),1);
  assert.equal(ceiling([q,record('p',[b],[x])]),1);
  assert.equal(ceiling([{...p,local:6},{...q,local:6}],{reserveLocal:true}),1);
  assert.throws(()=>ceiling([p,p]));
  assert.throws(()=>ceiling([p,{...q,sector:7}]));
});
test('the fastest projection and a guaranteed bound over a door range remain separate',()=>{
  const q=record('q',[h('a'),h('b',1,900000)],[h('x')]);
  const report=capacityBounds([q],100);
  assert.equal(report.both.atMost,1);
  assert.equal(report.conditions[0].optimistic.atMost,1);
  assert.equal(report.conditions[0].allMeasured.atMost,0);
  assert.equal(capacityBounds([q],10).both.atMost,0);
});
test('changed curb locations invalidate the previous approach survey',()=>{
  const make=x=>({pin:approved,phaseDigest,records:[{options:[{from:'a',to:'b',arms:[x,2]
    .map(v=>({timetable:{origin:{platform:[v,0]}}}))}]}]});
  assert.doesNotThrow(()=>checkVehicleWalk(make(1),make(1)));
  assert.throws(()=>checkVehicleWalk(make(1),make(2)));
});

const {CORRIDOR_PHASES:phases,CORRIDOR_SECTORS:sectors,CORRIDOR_SECTOR_SHA256:sectorDigest,
  CORRIDOR_DOOR_PROBE:doors,CORRIDOR_DOOR_PROBE_SHA256:doorDigest,
  CORRIDOR_WORK_WALK:walk,CORRIDOR_WORK_WALK_SHA256:walkDigest}=process.env;
test('all anonymous sector files reconcile with the exact model phase totals',
  {skip:!phases||!sectors||!sectorDigest},()=>{
    const model=phaseBook(phases),study=readSectors(sectors,sectorDigest);
    const sums=Array(12).fill(0);
    for(const {district} of study.head.districts){
      const actual=study.district(district),expected=model.district(district);
      assert.equal(actual.entries.length,expected.entries.length);
      assert.equal(actual.workers.reduce((s,n)=>s+n,0),expected.counts.available);
      actual.workers.forEach((n,i)=>sums[i]+=n);
    }
    assert.deepEqual(sums,study.head.workers);assert.equal(sums[10],0);
  });
test('disjoint measured doors bound every participating post in the four-district diagnostic',
  {skip:![doors,doorDigest,walk,walkDigest].every(Boolean)},async()=>{
    const report=await doorRanges({doors,doorDigest,walk,walkDigest,diagnostic:true});
    assert.equal(report.workers,72);
    let last=0;
    for(const r of report.results){
      assert(r.both.atMost>=last&&r.both.atMost<=r.both.workers);
      last=r.both.atMost;
    }
    assert.equal(report.actualTrips,null);
  });
