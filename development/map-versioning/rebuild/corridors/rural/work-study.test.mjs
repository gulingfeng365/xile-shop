import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checked} from '../evidence.mjs';
import {choosePair,scopeSummary,weeklyProfiles} from './work-walk.mjs';
import {alignProfile,stationAccess} from './work-geometry.mjs';
import {weeklyDemand,phaseBook} from './weekly.mjs';
import {passengerAPI} from './work-network.mjs';
import {firstCalls,loadedSegments,chooseSettlements,commuteStudy} from './work-commute.mjs';

test('sector-neutral catchments never silently relocate an obstructed point or substitute an unrelated home',()=>{
  const view={district:'YD-JH-01-D01',locate:()=>{throw Error('ambiguous or unrelated door')}};
  const v={origin:'YD-JH-01/town/0001',destination:'YD-JH-01/village/0006',homeBasis:'settlement-grid',
    workBasis:'housing-landing',home:[493.183822,347.748425],work:[492.760744,349.581691]};
  const g={clear:()=>false};
  const end=alignProfile(view,g,v,'home');
  assert.equal(end.reason,'blocked-projection');assert.deepEqual(end.raw,end.point);
  assert.equal(alignProfile(view,g,v,'work').correspondence,'representative-grid');
  assert.equal(alignProfile(view,g,{...v,homeBasis:'housing-landing'},'home').reason,'unresolved-legacy-door');
  assert.equal(stationAccess(g,end,{point:end.point}).reason,end.reason);
});
test('a representative approach must use the full surveyed path in both directions',()=>{
  const stop={id:'gate',point:[0,0],walkM:5.5},end={id:'grid',point:[24,0]};
  const g={walk:(p,q)=>p[0]?{mode:'walk',points:[p,q],streets:['a'],distanceM:1}:null,clear:()=>true};
  assert.equal(stationAccess(g,end,stop).reason,'unverified-two-way-walk');
  assert.equal(stationAccess(g,{...end,point:[1995*24,0]},stop).reason,'beyond-study-radius');
  const walk=stationAccess({...g,walk:(p,q)=>({mode:'walk',points:[p,q],streets:['a'],distanceM:1})},end,stop);
  assert.equal(walk.out.ms,715);assert.equal(walk.back.ms,715);assert.equal(walk.maxM,6.5);
});
test('one occurrence in the opposite direction cannot make a second copy of the same worker',()=>{
  const make=(suffix,stops,worstMs)=>({from:'A-from',to:suffix+'-to',arms:[0,1].map(()=>({segments:Array(stops)})),
    maxM:400,times:[0,1].map(()=>({fastestMs:10000,worstMs}))});
  const a=make('A',1,720000),b=make('B',2,600000);
  assert.equal(choosePair([a,b]),b);
  assert.equal(chooseSettlements([a,b]),a);
  const summary=scopeSummary([{workers:2,events:[12,12],walkMinutes:16,home:{basis:'grid'},
    work:{basis:'grid'},options:[a,b]}]);
  assert.equal(summary.workers,2);assert.equal(summary.alternatives,2);
  assert.equal(summary.pressure[0].assured,24);assert.equal(summary.pressure[1].assured,0);
});
test('through passengers consume every occupied section and their missed first call is counted once',()=>{
  const segment=(id,dockMs=9000)=>({id,slot:id+'/'+dockMs,dockMs,m:100});
  const A=segment('A',0),B=segment('B'),C=segment('C',18000);
  const a={boardMs:0,arrival:0,segments:[A,B,C],n:7,seats:8,key:'r',durationMs:500,waitMs:0,fit:true};
  const b={...a,boardMs:9000,arrival:9000,segments:[B,C],n:5};
  const c={...b,boardMs:3609000,arrival:3609000,segments:[segment('B',3609000)],fit:false};
  const {summary,rows}=firstCalls([c,b,a]);
  assert.equal(summary.plans,17);assert.equal(summary.first,13);assert.equal(summary.excess,4);
  assert.equal(summary.pressurePeak,12);assert.equal(summary.pressureRollingHour,12);
  assert.equal(summary.requestedSegmentUses,36);assert.equal(summary.firstFit,8);
  assert.equal(summary.overSections,2);assert.equal(rows[0].served,7);assert.equal(rows[2].served,8);
});
test('vehicle occupancy joins the same physical section at a cycle boundary',()=>{
  const info=new Map([['a',{id:'a',key:'g',offset:0,from:'p',to:'q',period:40001,travel:11000}],
    ['b',{id:'b',key:'g',offset:20000,from:'q',to:'p',period:40001,travel:11001}]]);
  const t={period:40001,offset:20000,travelMs:31001,service:'b'};
  const arm={timetable:t,segments:['b','a'],service:'b'};
  const run={vehicleId:'unit',phase:20000.5};
  const through=loadedSegments(arm,run,info);
  const next=loadedSegments({segments:['a'],service:'a',timetable:{...t,offset:0,travelMs:11000,service:'a'}},
    {...run,phase:40001.5},info);
  assert.equal(through[1].slot,next[0].slot);
  assert.throws(()=>loadedSegments({...arm,segments:['b','b']},run,info));
});
const {CORRIDOR_WORK_WALK:path,CORRIDOR_WORK_WALK_SHA256:digest,CORRIDOR_PHASES:phases,
  CORRIDOR_OD:od,RURAL_PRESSURE:root,RURAL_PRESSURE_SHA256:survey}=process.env;
test('real table replays one per work direction with strict mode subset',
  {skip:![path,digest,phases,od,root,survey].every(Boolean)},async()=>{
    const proof=checked(path,digest),profiles=weeklyProfiles(phaseBook(phases),proof);
    const direct=weeklyDemand({od,phases,root,digest:survey});
    assert(proof.scope.workers>=direct.summary.workers);
    const {busCall}=await passengerAPI();
    for(const rate of [1.5,50]){
      const [upper,verified,safe]=['settlement','approach','fits'].map(mode=>
        commuteStudy(proof,profiles,busCall,{rate,mode,offsetMs:0}));
      assert(upper.plans>=verified.plans&&verified.plans>=safe.plans);
      assert.equal(safe.plans,verified.fit);assert.equal(upper.fit,null);
      assert.equal(upper.plans+upper.undistributed,proof.scope.scheduled);
      assert.equal(safe.plans+safe.late,verified.plans);
    }
  });
