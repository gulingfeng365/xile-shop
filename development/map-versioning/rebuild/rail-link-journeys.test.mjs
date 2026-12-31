import test from 'node:test';
import assert from 'node:assert/strict';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {metre as m} from '../../../site/city2d-grid.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {metroLine} from './metro-plan.mjs';
import {planMultiStationTrips,replayMultiStationTrip} from './rail-link-journeys.mjs';

const pin={...mapFormat,revision:'interchange-test',manifestDigest:'7'.repeat(64)};
const district='YD-TEST-X-D01';
function network(){
  function line(id,a,b,depthM){
    const gate=([x,y],i)=>({id:id+i,name:id+i,district,shaft:[x*m,y*m],point:[x*m,y*m-54]});
    return metroLine(id,id,district,[a,b].map(gate),{depthM});
  }
  const a=line('A',[0,-3000],[0,-50],18);
  const b=line('B',[0,0],[1300,0],30);
  const c=line('C',[1300,60],[1300,3200],42);
  function connect(l,r){
    const x=l.stations[1],y=r.stations[0];
    const tag=(line,s)=>({lineId:line.id,lineName:line.name,stationId:s.id,stationName:s.name,shaft:s.shaft,viaM:12});
    x.transfers=[tag(r,y)];y.transfers=[tag(l,x)];
  }
  connect(a,b);connect(b,c);
  a.stations[1].transfers[0].via=[[10*m,-20*m]];
  b.stations[0].transfers[0].via=[[10*m,-20*m]];
  return {district,metro:{lines:[a,b,c]}};
}
function host(area,lines,startMs){
  let point,now=startMs;
  const clock={read:()=>({protocol:railMotionProtocol,paused:false,rate:50,revision:1,motionMs:now,worldMs:50*now}),
    advance:ms=>{assert.ok(ms>=now);now=ms}};
  const ground={read:()=>({point}),canTransfer:()=>true,restore:(_,q)=>{point=q.pose.point},
    land:(_,p,q)=>{assert.deepEqual(p,q.point);point=p;return true}};
  return {area,pin,lines,ground,clock};
}

test('a three-line trip uses two different stations on the middle line and completes both exits',async()=>{
  const area=network(),before=structuredClone(area);
  const {rows,lines}=planMultiStationTrips(area,pin);
  assert.deepEqual(area,before);assert.equal(rows.length,1);
  const [row]=rows;
  assert.equal(row.stops,2);assert.equal(row.targets,2);assert.equal(row.center,'B');
  assert.deepEqual(row.forward.sections.map(d=>d.from),['A0','B0','C0']);
  assert.deepEqual(row.backward.sections.map(d=>d.from),['C1','B1','A1']);
  for(const trip of [row.forward,row.backward]){
    const sum=trip.sections.reduce((n,d)=>n+d.waitMs+(d.departMs-d.boardedMs)+d.rideMs+
      (d.alightMs-d.arriveMs)+d.transferMs,trip.enterMs+trip.exitMs);
    assert.equal(sum,trip.durationMs);
    await replayMultiStationTrip(trip,host(area,lines,trip.startMs));
  }
});

test('a timetable and plausible coordinates cannot authorize a closed transfer, wrong train or blocked exit',async()=>{
  const area=network(),{rows,lines}=planMultiStationTrips(area,pin);
  const trip=rows[0].forward;
  for(const modify of [
    h=>{h.ground.canTransfer=(_,l)=>l.id!=='C'},
    h=>{h.ground.land=()=>false},
    (_,q)=>{q.sections[1].runId='wrong-run'}
  ]){
    const run=structuredClone(trip),h=host(area,lines,trip.startMs);
    modify(h,run);
    await assert.rejects(replayMultiStationTrip(run,h));
  }
});
