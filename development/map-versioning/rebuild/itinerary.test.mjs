import test from 'node:test';
import assert from 'node:assert/strict';
import {mapFormat,routeMetres} from '../../../site/city2d-map-contract.js';
import {metre} from '../../../site/city2d-grid.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {compileMetroLine,createRebuildMetro,metroTrainAt} from '../../../site/city2d-rebuild-metro.js';
import {planItinerary} from '../../../site/city2d-rebuild-itinerary.js';
import {metroLine} from './metro-plan.mjs';

const pin={...mapFormat,revision:'itinerary',manifestDigest:'a'.repeat(64)};
const other={...pin,revision:'changed'};
const clock=motionMs=>({motionMs,protocol:railMotionProtocol,paused:false});
const gate=(id,x,y=0)=>({id,name:id,point:[x*metre,y*metre-54],shaft:[x*metre,y*metre]});
const line=(id,x,y)=>metroLine(id,id,'test',[gate(id+'1',x),gate(id+'2',y)]);
const door=(id,s,dx=3)=>({id,point:[s.point[0]+dx*metre,s.point[1]]});
const key=(a,b)=>JSON.stringify([a,b]);

// A synthetic directed street registry. A link exists only when explicitly
// measured. The planner must not infer a reverse link or a road by distance.
function streets() {
  const paths=new Map();
  return {pin,connect(a,b,...via) {
    const points=[a.point,...via,b.point];
    paths.set(key(a.point,b.point),{mode:'walk',points,distanceM:routeMetres(points),streets:['street']});
  },walk(a,b){return paths.get(key(a,b))??null;}};
}
function plan(lines,ground,from,to,opts={}) {
  const metro=createRebuildMetro({pin,lines,clock:()=>clock(0)});
  return planItinerary({pin,lines,ground,metro,from,to,...opts});
}
const kinds=q=>q.legs.map(s=>s.kind);

test('selects a measured pedestrian path when faster and refuses a missing or distorted walk',()=>{
  const ground=streets(),l=compileMetroLine(line('A',0,600)),[a,b]=l.stations;
  const x=door('a',a),y=door('b',a,153);
  const route=opts=>plan([l],ground,x,y,opts);
  assert.equal(route(),null);
  ground.connect(x,a);ground.connect(b,y);
  assert.equal(route().mode,'metro');
  ground.connect(x,y,[x.point[0],50],[y.point[0],50]);
  const direct=route();
  assert.equal(direct.mode,'walk');
  assert.equal(route({requireMetro:true}).mode,'metro');
  assert.equal(direct.entry,null);
  assert.deepEqual(kinds(direct),['walk']);
  assert.ok(direct.distanceM>150);
  assert.equal(route({walkLimitM:150}),null);
  assert.equal(plan([l],ground,y,x),null);
  const path=ground.walk(x.point,y.point);
  for (const corrupt of [{distanceM:0},{mode:'drive'},{streets:[null]},
    {points:[[0,0],...path.points]},{points:path.points.toReversed()}])
    assert.equal(route({ground:{walk:()=>({...path,...corrupt})}}),null);
  assert.equal(route({ground:{...ground,clear:()=>false}}),null);
});

test('arrival at a platform changes the selected run exactly at the closing threshold',()=>{
  const ground=streets(),l=compileMetroLine(line('B',0,2000)),[a,b]=l.stations;
  const x=door('from',a,-2.8),y=door('to',b);
  ground.connect(x,a);ground.connect(b,y);
  const t=clock(0),metro=createRebuildMetro({pin,lines:[l],clock:()=>t});
  const itinerary=()=>planItinerary({pin,lines:[l],ground,metro,from:x,to:y});
  const first=itinerary(),ride=first.legs.find(s=>s.kind==='ride');
  assert.deepEqual(kinds(first),['walk','enter','wait','board','ride','alight','exit','walk']);
  assert.equal(first.mode,'metro');
  assert.equal(first.entry.stationId,a.id);
  assert.equal(ride.durationMs,ride.arriveMs-ride.departMs);
  assert.equal(ride.distanceM,l.lengthM);
  assert.equal(first.liftM,36);
  for(const [i,leg] of first.legs.entries()) {
    if (i) {
      assert.equal(leg.startMs,first.legs[i-1].endMs);
      assert.deepEqual(leg.points[0],first.legs[i-1].points.at(-1));
    }
    assert.equal(leg.durationMs,leg.endMs-leg.startMs);
  }
  assert.ok(metroTrainAt(l,ride.boardingMs,ride.vehicleId).canBoard);
  assert.equal(metroTrainAt(l,ride.alightMs,ride.vehicleId).atStop,b.id);
  t.motionMs=ride.closeMs-ride.boardingMs;
  assert.equal(itinerary().legs[4].runId,ride.runId);
  t.motionMs++;
  const next=itinerary();
  assert.notEqual(next.legs[4].runId,ride.runId);
  assert.ok(next.legs[2].durationMs>0);
  assert.throws(()=>first.legs[0].points[0][0]=0);
  assert.ok(metro.enter(l.id,a.id,a.point)); // planning created no queue or trip
});

test('a secondary entrance keeps two independent lift legs and the real mezzanine distance',()=>{
  const raw=line('B',0,4000),[a,b]=raw.stations;
  const outer=gate('outer',4050,60);
  b.exits=[{...outer,platform:b.platform,galleryDepthM:12,depthM:18,
    access:[outer.point,outer.shaft,[b.shaft[0],outer.shaft[1]],b.shaft,b.platform]}];
  const l=compileMetroLine(raw),ground=streets(),x=door('source',outer),y=door('target',a);
  ground.connect(x,outer);ground.connect(a,y);
  const trip=plan([l],ground,x,y),entry=trip.legs[1];
  assert.deepEqual(trip.entry,{lineId:l.id,stationId:b.id,exitId:outer.id});
  assert.equal(entry.segments.filter(q=>q.kind==='lift').length,2);
  assert.equal(entry.distanceM,routeMetres(b.exits[0].access)+18);
  assert.ok(Math.abs(trip.rideM-l.returnLengthM)<1e-6);
  assert.equal(plan([l],ground,x,y,{walkLimitM:100}),null);
});

test('street and shared-platform transfers use verified paths and later real departures',()=>{
  const lines=[line('A',0,2000),line('B',2070,4070),line('C',4070,6070)].map(compileMetroLine);
  const [[a,b],[c],[,f]]=lines.map(l=>l.stations);
  const x=door('source',a),y=door('destination',f),ground=streets();
  ground.connect(x,a);ground.connect(f,y);
  assert.equal(plan(lines,ground,x,y),null);
  ground.connect(b,c,[b.point[0],100],[c.point[0],100]);
  const route=plan(lines,ground,x,y);
  assert.equal(route.transfers,2);
  const changes=route.legs.filter(q=>q.kind==='transfer');
  assert.equal(changes.length,2);
  assert.deepEqual(changes[0].points,ground.walk(b.point,c.point).points);
  assert.ok(changes[0].distanceM>70);
  assert.equal(changes[1].distanceM,0);
  assert.equal(changes[1].durationMs,0);
  const rides=route.legs.filter(q=>q.kind==='ride');
  assert.deepEqual(rides.map(q=>q.lineId),['A','B','C']);
  for (const [i,ride] of rides.entries()) {
    assert.ok(ride.boardingMs>=ride.openMs&&ride.boardingMs<=ride.closeMs);
    assert.equal(metroTrainAt(lines[i],ride.boardingMs,ride.vehicleId).runId,ride.runId);
    if(i) assert.ok(ride.boardingMs>=rides[i-1].alightMs);
  }
  const all=plan(lines.toReversed(),ground,x,y);
  assert.equal(all.arriveMs,route.arriveMs);
  const slow=plan(lines,ground,x,y,{walkMps:.2});
  assert.ok(slow.arriveMs>route.arriveMs);
});

test('no cross-revision result or guessed timetable from a paused or missing clock',()=>{
  const l=compileMetroLine(line('A',0,2000)),[a,b]=l.stations;
  const ground=streets(),x=door('x',a),y=door('y',b);
  ground.connect(x,a);ground.connect(b,y);
  let current=pin;
  const changing={walk(p,q){current=other;return ground.walk(p,q);}};
  assert.throws(()=>plan([l],changing,x,y,{currentPin:()=>current}),/stale/);
  assert.throws(()=>plan([l],ground,{...x,pin:other},y),/stale/);
  assert.throws(()=>plan([l],{...ground,pin:other},x,y),/stale/);
  const stale=createRebuildMetro({pin:other,lines:[l],clock:()=>clock(0)});
  assert.throws(()=>plan([l],ground,x,y,{metro:stale}),/stale/);
  for (const c of [null,{...clock(0),paused:true}]) {
    const metro=createRebuildMetro({pin,lines:[l],clock:()=>c});
    assert.equal(plan([l],ground,x,y,{metro}),null);
  }
});

test('one reversible car uses the same physical rail for both short-shuttle directions',()=>{
  const a=gate('left',0),b=gate('right',255);
  const stations=[a,b].map((g,trackIndex)=>{
    const platform=[g.point[0],96];
    return {...g,trackIndex,depthM:18,platform,access:[g.point,g.shaft,platform]};
  });
  const raw={id:'xlr-short',name:'短接驳线',mode:'地铁',district:'test',stations,
    track:stations.map(s=>[s.point[0],96+2.1*metre]),returnTrack:null,returnLengthM:0,headwayMs:360000};
  const l=compileMetroLine(raw);
  assert.equal(l.vehicles.length,1);
  const ground=streets();
  for(const [from,to] of [[a,b],[b,a]]){
    const source=door('a',from),target=door('b',to);
    ground.connect(source,from);ground.connect(to,target);
    const q=plan([l],ground,source,target,{requireMetro:true});
    assert.equal(q.mode,'metro');assert.equal(q.rideM,255);
    const ride=q.legs.find(x=>x.kind==='ride');
    assert.equal(ride.vehicleId,l.vehicleId);
    assert.equal(metroTrainAt(l,ride.alightMs,l.vehicleId).atStop,to.id);
  }
});
