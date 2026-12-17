import assert from 'node:assert/strict';
import test from 'node:test';
import {lines,stops} from '../site/city2d-transit.js';
import {roads} from '../site/city2d-nation-data.js';
import {coachFinderRead,beginCoachWait,coachWaitView} from '../site/city2d-intercity-coach.js';

test('the actual nationwide T0087 road and its city directory do not offer a passenger coach',()=>{
 const row=roads.find(l=>l[3]==='T0087'),line=lines.find(l=>l.name==='城际 T0087');
 assert.deepEqual(row.slice(0,2),[0,1]);
 assert.equal(line.mode,'大巴');
 assert.ok(line.path.every(name=>stops.has(name)));
 const [from,to]=line.path,request={route:row[3],from,to};
 assert.equal(coachFinderRead({request,walkable:()=>true}),null);
 assert.equal(coachFinderRead({request,walkable:()=>true,readService:()=>line}),null);
});

const from='隔离甲站',to='隔离乙站',route='isolate-coach:1',geometryRevision='fixture-berths-v1';
const request={route,from,to},scope='1'.repeat(64),clock=t=>({worldMs:t+t/2,protocol:'world63-dual-phase-v1',motionMs:t,rate:1.5,paused:false,revision:3});
const board={kind:'coach-berth',name:from,id:'berth:a',city:0,x:-42,y:40};
const exit={kind:'coach-berth',name:to,id:'berth:b',city:1,x:200,y:450};
const service={...request,board,exit,status:'operating',mode:'大巴',geometryRevision};
const walkable=(x,y)=>Number.isFinite(x+y);
const readService=()=>service;
const option=coachFinderRead({request,readService,walkable});
const wait=beginCoachWait(option,scope,{clock:clock(1000),readService,walkable});
const coach={bus:true,mode:'大巴',model:'v-coach',route,vehicleId:'isolated-coach:alpha',clockRevision:3,
 cycle:8,atStop:from,nextStop:to,berthId:board.id,groundRevision:geometryRevision,observedPhase:1500,boardUntil:3500,
 x:0,y:0,angle:Math.PI/2,stopped:true,doorsOpen:true,doorX:-30,doorY:40,footX:board.x,footY:board.y};
const view=(patch={})=>coachWaitView(wait,{scope,clock:clock(1600),readService,readActor:()=>coach,rendered:coach,
 rider:{x:board.x,y:board.y},walkable,...patch});

test('same role reaches actual same coach and door, without issuing any seat, price or payment',()=>{
 assert.ok(wait);
 assert.deepEqual(view(),{state:'at-boarding-door',route,from,to,vehicle:coach.vehicleId,cycle:8,expiresAtMotion:3500});
 const before=JSON.stringify([wait,service,coach]);
 assert.deepEqual(view(),view());
 assert.equal(JSON.stringify([wait,service,coach]),before);
 assert.equal(view({scope:'2'.repeat(64)}).state,'changed-role');
 assert.equal(view({scope:null}).state,'pending-identity');
 assert.equal(view({scope:null,authRejected:true}).state,'changed-role');
 assert.equal(view({rider:{x:0,y:0}}).state,'walk-to-berth');
 assert.equal(view({readService:()=>({...service,status:'suspended'})}).state,'not-operating');
 assert.equal(view({readService:()=>({...service,exit:{...exit,id:'different'}})}).state,'not-operating');
 assert.equal(view({clock:{...clock(1600),rate:0,paused:true}}).state,'clock-unavailable');
 assert.equal(view({clock:clock(900)}).state,'clock-unavailable');
 assert.equal(view({clock:{...clock(1600),revision:2}}).state,'clock-unavailable');
 assert.equal(beginCoachWait(option,scope,{clock:clock(1000),readService:()=>null,walkable}),null);
});

test('wrong direction, other vehicle, stale render and non-coach cannot open the waiting gate',()=>{
 const samples=[
  {...coach,nextStop:from},{...coach,doorsOpen:false},{...coach,model:'v-city'},
  {...coach,vehicleId:null},{...coach,atStop:null},{...coach,observedPhase:998},
  {...coach,observedPhase:1602},{...coach,boardUntil:1598},{...coach,footX:42}
 ];
 for(const b of samples)assert.equal(view({readActor:()=>b,rendered:b}).state,'waiting');
 const stale={...coach,observedPhase:1000,boardUntil:5000};
 assert.equal(view({clock:clock(3600),readActor:()=>stale,rendered:stale}).state,'waiting');
 for(const rendered of [null,{...coach,vehicleId:'wrong-coach'},{...coach,cycle:9},{...coach,observedPhase:1400},
  {...coach,model:'v-night'},{...coach,doorsOpen:false},{...coach,stopped:false}])
  assert.equal(view({rendered}).state,'waiting');
});
