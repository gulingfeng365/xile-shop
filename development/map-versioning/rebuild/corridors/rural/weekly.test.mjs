import {test} from 'node:test';
import assert from 'node:assert/strict';
import {workEvents,week,districtPhases} from './phases.mjs';
import {openingFixture} from './opening.mjs';
import {applyEvents,rolling,direction,serviceCohorts,weeklyDemand,phaseBook} from './weekly.mjs';

test('recover only actual planned work transitions, including a shift ending after midnight',()=>{
  const begin=(week.day-1)*86400000,walk=20;
  const bounds=Array(26).fill(null).concat([1410,1430,410,430]);
  const phase=(day,minute,t)=>{
    assert.equal(t,(day-1)*86400000+minute*60000);
    if(minute>=1410&&minute<1430)return 1;
    if(minute>=1430)return day===32?4:2;
    if(minute<410)return day===33?4:2;
    if(minute<430)return 3;
    return 0;
  };
  const out=[],back=[];
  workEvents(phase,bounds,walk,0,begin-60001,(i,m)=>(i?back:out).push(m));
  assert.deepEqual(out,[0,2,3,4,5,6].map(day=>day*1440+1410));
  assert.deepEqual(back,[0,1,3,4,5,6].map(day=>day*1440+410));
  assert.throws(()=>workEvents(phase,bounds,walk,0,begin,()=>{}));
  assert.throws(()=>workEvents(phase,bounds,walk+1,0,0,()=>{}));
});

test('motion hours are half-open with no repeated day or fractional departure capacity',()=>{
  const rows=[[0,1],[1,4],[89,2],[90,3],[10079,5]];
  assert.deepEqual(rolling(rows,90),{peak:9,from:1});
  assert.deepEqual(rolling(rows,3000),{peak:10,from:0});
  assert.deepEqual(rolling(rows,1),{peak:5,from:10079});
  assert.throws(()=>rolling(rows,10081));
  assert.throws(()=>rolling(rows.slice().reverse(),2));
  const stream=new Map();
  applyEvents(stream,rows);applyEvents(stream,[[0,1],[10079,2]]);
  const d=direction(stream,{seats:4,headwayMs:1200001});
  assert.equal(d.weekPlans,18);
  assert.deepEqual(d.hours.map(h=>[h.rate,h.peak,h.seats,h.exceeds]),[[1.5,9,8,true],[50,11,8,true]]);
  assert.throws(()=>applyEvents(stream,[[10080,1]]));
});

test('one matching pair is necessary for attribution and the return competes with opposite commuters',()=>{
  const a={line:'a',district:'D',protect:[],pairs:[{from:'A',to:'B',entry:'i',exit:'j'}],stops:[{id:'i'},{id:'j'}]};
  const b={...a,line:'b'};
  const source={a:{manifest:{districts:[{id:'D'}]}},rows:[a,b]};
  const plain={origin:'A',destination:'B',workers:3,out:[[1,3]],back:[[128,3]]};
  const reverse={origin:'B',destination:'A',workers:2,out:[[128,2]],back:[[1,2]]};
  const model={district:()=>({entries:[plain,reverse,{...plain,origin:'C'}]})};
  const cohort=serviceCohorts(source,model,new Set(['a']));
  assert.equal(cohort.noMatch,3);assert.equal(cohort.ambiguous,0);
  const e=cohort.evidence.get('a');
  assert.equal(e.workers,5);assert.equal(e.events[0].get(1),5);assert.equal(e.events[1].get(128),5);
  const two=serviceCohorts(source,model,new Set(['a','b']));
  assert.equal(two.noMatch,3);assert.equal(two.ambiguous,5);
  assert.equal(two.evidence.get('a').workers,0);assert.equal(two.evidence.get('b').workers,0);
});

const {MODEL_FIXTURE:fixture,CORRIDOR_PHASES:phases,CORRIDOR_OD:od,
  RURAL_PRESSURE:root,RURAL_PRESSURE_SHA256:digest}=process.env;
test('the first anonymous opening reproduces its full weekly aggregate',{skip:!fixture||!phases},async()=>{
  const input=await openingFixture(fixture);
  const result=districtPhases(await input.district(0));
  assert.deepEqual(result,phaseBook(phases).district(result.district));
});
test('a complete v6590 week reconciles every projected worker including unassigned pairs',
  {skip:!phases||!od||!root||!digest},()=>{
    const q=weeklyDemand({od,phases,root,digest});
    assert.equal(q.summary.workers+q.summary.noMatch+q.summary.ambiguous,121212);
    assert.equal(q.summary.planned,12*q.summary.workers);
    assert.equal(q.actualPassengers,null);assert.equal(q.actualFares,null);
  });
