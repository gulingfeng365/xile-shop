// Run inside a staged copy using CITY_NATIONAL=1.
import assert from 'node:assert/strict';
import test from 'node:test';
import {connections} from '../site/city2d-hubs.js';
import {railPosition,railRunProfile,travelSeconds,durationText} from '../site/city2d-rail-time.js';
import {expressLines,expressPlan,dwellMs} from '../site/city2d-rail-express.js';
import {railwayPassage,railMotionProtocol,legacyRailArrival} from '../site/city2d-rail-resume.js';
import {stops,lines,itinerary,legSeconds,officialCivilCharter} from '../site/city2d-transit.js';
import {metro2SampleAtMotion,metro2Name,railClock} from '../site/city2d-corridors.js';
import {aircraft,flightGate,flightPlan,dispatchFlight,pilot} from '../site/city2d-aviation.js';
import {instruction,vanPosition} from '../site/city2d-junction.js';
import {trafficAction,capture,issue,junctionAt} from '../development/society/traffic.mjs';
import {coreX,coreY} from '../site/city2d-grid.js';
import {fixture,command} from './xl32-fixture.mjs';

test('every train respects line speed including acceleration and braking at 1.5x',()=>{
 const rail=connections.filter(l=>['高铁','普通铁路'].includes(l.mode));
 assert.ok(rail.length>=11);
 for(const line of rail){
  const limit=line.mode==='高铁'?240:100;
  const worldSeconds=line.seconds*1.5;
  assert.ok(worldSeconds>line.km*3600/limit);
  assert.equal(railPosition(line,0),0);assert.equal(railPosition(line,1),1);
  let previous=0;
  for(let i=1;i<=1000;i++){
   const ratio=railPosition(line,i/1000);
   assert.ok(ratio>=previous);
   assert.ok((ratio-previous)*1000*line.km*3600/worldSeconds<=limit+1e-6,line.name);
   previous=ratio;
  }
  assert.ok(railPosition(line,.01)<.01&&railPosition(line,.99)>.99);
 }
 const short=railRunProfile(.05);
 assert.ok(short.peak<240/3.6);
 assert.throws(()=>travelSeconds(30,0));
});
test('through durations equal actual section runs plus intermediate dwell, both ways',()=>{
 assert.equal(dwellMs*1.5,120000);
 for(const {path,tracks,forward,reverse} of expressLines){
  const plan=expressPlan(path[0],path.at(-1),forward);
  const km=tracks.reduce((s,t)=>s+t.km,0);
  assert.equal(plan.duration,expressPlan(path.at(-1),path[0],reverse).duration);
  assert.equal(plan.duration,tracks.reduce((s,t)=>s+t.seconds*1000,0)+(tracks.length-1)*80000);
  assert.ok(plan.duration>km*3600000/240/1.5);
  if(forward==='G901'){
   assert.ok(km>1005&&km<1007);
   assert.equal(durationText(plan.duration/1000),'3 小时 10 分 10 秒');
  }
 }
});
test('legacy receipt cannot shorten new journey',()=>{
 const line=connections.find(t=>t.name==='G102'),[from,to]=line.path;
 const ms=(24+Math.ceil(line.km*3600/(240*50)))*1000;
 const old={line:line.name,from,to,departedAt:1000,until:1000+ms*50};
 const ready=legacyRailArrival(old,line,{protocol:railMotionProtocol,paused:false,worldMs:old.until});
 assert.equal(ready.ready,true);
 const dual={...old,generation:2,id:'issued',motionProtocol:railMotionProtocol,departMotion:100,arriveMotion:100+ms};
 assert.ok(railwayPassage(dual,line,2));
 assert.equal(railwayPassage({...dual,timing:'distance-v2'},line,2),null);
 assert.equal(railwayPassage({...dual,arriveMotion:dual.arriveMotion-1},line,2),null);
});
test('scheduled ground and air links use real kilometres, not the old calendar scale',()=>{
 for(const mode of ['大巴','航空']){
  const rows=connections.filter(q=>q.mode===mode&&q.km>0);
  assert.ok(rows.length);
  for(const q of rows)assert.equal(q.seconds,Math.ceil((q.km*3600/(mode==='航空'?720:80)+(mode==='航空'?600:0))/1.5));
 }
 const from='银杏路',to='喜乐市政厅';
 assert.ok(stops.has(from)&&stops.has(to));
 assert.equal(legSeconds({from,to,line:{name:metro2Name,mode:'地铁',seconds:3}}),150);
 assert.ok(legSeconds({from,to,line:{mode:'公交',seconds:3}})>170);
 const q=metro2SampleAtMotion(0);
 assert.equal((q.until-q.depart)/50,150000);
 for(const dir of [1,-1])for(let ms=0;ms<12800;ms+=17){
  const t=railClock(ms,dir),gate=railClock(ms+1000*t.boardWait,dir);
  const next=railClock(ms+1000*(t.boardWait+t.runSeconds),dir);
  assert.ok(gate.phase>=.29999&&gate.phase<=3.70001);
  assert.equal(next.cycle,gate.cycle+2);
  assert.ok(Math.abs(next.phase-.3)<.00001);
 }
});
test('aircraft, server deadline and paid receipt use the same flight duration',()=>{
 const a={origin:0,destination:1,model:0},leg=flightPlan(0,1,0),s={now:100000,treasury:0},p={};
 const [delta]=dispatchFlight(s,p,a,{room:leg.gate,...flightGate},assert.ok,{rate:1.5});
 assert.equal(p.flight.until-s.now,leg.line.seconds*1500);
 assert.ok(leg.line.seconds*1.5>=leg.line.km*3600/aircraft[0].speed+300);
 const reply={now:s.now,me:p,ledger:[{delta,world_ms:s.now}]};
 assert.ok(officialCivilCharter(reply,a));
 assert.equal(officialCivilCharter({...reply,ledger:[]},a),null);
 const plane=pilot(leg);
 plane.step(leg.line.seconds/2);
 assert.ok(plane.state.speed<=aircraft[0].speed);
 assert.ok(Math.abs(plane.state.remaining/leg.line.km-.5)<.001);
});
test('traffic orders last 30 real seconds and capture matches the displayed physical signal',()=>{
 const node=junctionAt(coreX+160,coreY+200),start=3600000;
 const p={firm:0,work:{elapsed:0}},s={firms:[{sector:1}],now:start};
 trafficAction(s,'test',p,{op:'东西放行'},{...node,room:'street'},assert.ok,{rate:1.5});
 assert.equal(p.work.post.until-start,45000);
 assert.equal(instruction(node,start+2999,s.trafficOrders).mode,'清空路口');
 assert.equal(instruction(node,start+3000,s.trafficOrders).mode,'东西放行');
 assert.equal(instruction(node,start+45000,s.trafficOrders).mode,'自动');
 const run={node,style:'van',arrive:start,go:start,rate:1.5,arrivalMotion:1100};
 const a=vanPosition(run,start+1650),b=vanPosition(run,start+1950);
 const event=capture(a,b);
 assert.equal(event.startMotion,2200);
 assert.equal(capture(a,{...b,revision:4}),undefined);
 assert.equal(instruction(node,event.at,[],[],2300).lights[0],0);
 assert.equal(issue({now:b.at},{history:[]},event).fine,60);
});
test('old 37-second cutoff and a paused clock cannot settle G102',async t=>{
 const {db,req,gate,clock}=await fixture();
 t.after(()=>db.close());
 const line=connections.find(t=>t.name==='G102'),[from,to]=line.path;
 gate(from);
 const r=await req(command('board',{type:'railLife',line:line.name,from,to}));
 assert.equal(r.status,200,r.error);
 const j=r.me.railJourney;
 assert.equal(j.arriveMotion-j.departMotion,503000);
 const arrival=()=>command('arrive',{type:'railLife',line:line.name,journey:j.id});
 for(const ms of [37000,502999]){
  clock.worldMs+=Math.floor((j.departMotion+ms-clock.motionMs)*1.5);
  clock.motionMs=j.departMotion+ms;
  assert.equal((await req(arrival())).status,409);
 }
 clock.paused=true;clock.rate=0;
 assert.notEqual((await req(arrival())).status,200);
 clock.paused=false;clock.rate=1.5;clock.motionMs++;clock.worldMs+=2;
 assert.equal((await req(arrival())).status,200);
});

import {railConnections} from '../site/city2d-rail-express.js';
import {timedConnections} from '../site/city2d-rail-timetable.js';
import {tramAction} from '../development/society/tram.mjs';
import {calendarSpan} from '../site/city2d-rail-time.js';

test('all 600 station pairs include actual waits, stops and motion once',()=>{
 let pairs=0;
 for(const origin of new Set(expressLines.flatMap(l=>l.path))){
  for(const [,plan] of railConnections(origin)){
   const start=1234567+ ++pairs*77777;
   const timed=timedConnections(plan.rides,start);
   let t=start;
   for(const [i,ride] of plan.rides.entries()){
    const {train,wait,arrival}=timed.legs[i];
    assert.ok(wait>=(i?80000:1));
    t+=wait;
    assert.equal(t,train.depart);
    for(const [j,leg] of ride.legs.entries()){
     if(j)t+=80000;
     assert.equal(t,train.depart+leg.depart);
     t+=railRunProfile(leg.line.km).seconds*1000;
     assert.equal(t,train.depart+leg.arrive);
    }
    assert.equal(t,arrival);
   }
   assert.equal(t-start,timed.elapsed);
  }
 }
 assert.equal(pairs,600);
});

test('tram driver uses accepted travel time, pause and heartbeat',()=>{
 const p={energy:30},s={now:1e6,tick:1,firms:Array.from({length:9},()=>({open:true})),
  districts:[{}],npcs:Array.from({length:60},()=>({funds:0})),treasury:100};
 const send=(a,ms,paused=false)=>{
  s.now=1e6+ms*1.5;
  return tramAction(s,p,a,assert.ok,()=>{},{rate:1.5,motionMs:ms,paused});
 };
 send({type:'takeLine',city:0},0);
 const door={type:'openDoors',number:1,leg:1};
 assert.throws(()=>send(door,16000),/尚未到站/);
 p.tram.last=s.now;
 assert.throws(()=>send(door,16000,true),/尚未到站/);
 send(door,16000);
 p.tram.last+=15000;
 assert.throws(()=>send({...door,leg:2},31749),/尚未到站/);
 send({...door,leg:2},31750);
 assert.equal(p.tram.leg,2);
 assert.equal(s.treasury,86);
});

test('world deadlines identify real countdowns and paused game durations',()=>{
 assert.equal(calendarSpan(900000,{trafficClock:{rate:1.5}}),'现实约 10 分 0 秒');
 assert.equal(calendarSpan(900000,{trafficClock:{rate:50}}),'现实约 18 秒');
 assert.equal(calendarSpan(900000,{trafficClock:{rate:1.5,paused:true}}),'游戏内 15 分 0 秒');
 assert.equal(calendarSpan(900000,{}),'游戏内 15 分 0 秒');
});

test('a faster planned intercity leg cannot hide the operating metro in either direction',()=>{
 for(const [a,b] of [['喜乐市政厅','银杏路'],['银杏路','喜乐市政厅']]){
  const [metro]=itinerary(a,b);
  assert.equal(metro.line.name,metro2Name);
  assert.equal(legSeconds(metro),150);
  const [alt]=itinerary(a,b,lines.filter(l=>l.name==='三城快线'));
  assert.equal(alt.line.name,'三城快线');
  assert.ok(legSeconds(alt)<legSeconds(metro));
 }
});
