import test from 'node:test';
import assert from 'node:assert/strict';
import {mapFormat,routeMetres} from '../../../site/city2d-map-contract.js';
import {metre} from '../../../site/city2d-grid.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {compileMetroLine,metroTrainAt,nextMetroDeparture,createRebuildMetro} from '../../../site/city2d-rebuild-metro.js';
import {metroLine} from './metro-plan.mjs';

const pin={...mapFormat,revision:'metro-test',manifestDigest:'a'.repeat(64)};
const other={...pin,manifestDigest:'b'.repeat(64)};
const distance=(p,q)=>routeMetres([p,q]);
const close=(x,y,tolerance=1e-6)=>assert.ok(Math.abs(x-y)<tolerance,x+' versus '+y);
function shaft(name,x,y) {
  return {id:name,name,point:[x*metre,y*metre-54],shaft:[x*metre,y*metre]};
}
function straight(id='one',x=0,y=0,length=10000) {
  return metroLine(id,'地铁'+id,'test',[shaft(id+'-a',x,y),shaft(id+'-b',x+length,y)]);
}

function withGallery() {
  const l=straight(),s=l.stations[1],gate=shaft('extra',10100,50);
  s.exits=[{...gate,platform:s.platform,depthM:18,galleryDepthM:12,
    access:[gate.point,gate.shaft,[s.shaft[0],gate.shaft[1]],s.shaft,s.platform]}];
  return l;
}

function session(lines=[straight()],options={}) {
  const t={motionMs:0,protocol:railMotionProtocol,paused:false};
  const api=createRebuildMetro({pin,lines,clock:()=>t,...options});
  return {t,api};
}

function boardFirst(api,t,l) {
  const [a,b]=l.stations;
  const d=api.preview(l.id,a.id,b.id)[0];
  const intent=api.wait(l.id,a.id,b.id,a.platform,d.runId);
  t.motionMs=Math.max(t.motionMs,d.openMs);
  const trip=api.board(intent,a.platform);
  assert.ok(trip);
  return trip;
}

function alightFirst(api,t,l) {
  const trip=boardFirst(api,t,l);
  t.motionMs=trip.arriveMs+500;
  const end=api.alight(trip);
  assert.ok(end);
  return end;
}

test('branch compilation checks strict stop order, door alignment and every opposing train pair',()=>{
  const raw=straight(),l=compileMetroLine(raw);
  assert.equal(compileMetroLine(l),l);
  assert.ok(l.vehicles.length>1);
  assert.ok(l.headwayMs>=180000);
  raw.track[0][0]=9;
  assert.equal(l.track[0][0],0);
  assert.throws(()=>l.track[0][0]=12);
  assert.throws(()=>session([l,l]),/duplicate/);
  const duplicate=straight();
  duplicate.stations[1].trackIndex=0;
  assert.throws(()=>compileMetroLine(duplicate),/order/);
  const mismatch=straight();
  mismatch.stations[1].platform[1]+=190;
  assert.throws(()=>compileMetroLine(mismatch),/platform/);
  const turnout=straight();
  turnout.returnTrack.at(-1)[0]++;
  assert.throws(()=>compileMetroLine(turnout),/turnout/);
  const conflict=straight();
  conflict.returnTrack=conflict.track;
  assert.throws(()=>compileMetroLine(conflict),/unsafe metro separation/);
  const unsupported=withGallery();
  unsupported.stations[1].exits[0].galleryDepthM=18;
  assert.throws(()=>compileMetroLine(unsupported),/gallery/);
  const disconnected=withGallery();
  disconnected.stations[1].exits[0].access.pop();
  assert.throws(()=>compileMetroLine(disconnected),/access/);
});

test('one motion clock controls timetables, door threshold, turnaround, speed and braking',()=>{
  const l=compileMetroLine(straight()),[a,b]=l.stations;
  const d=nextMetroDeparture(l,a.id,b.id,0);
  assert.equal(d.openMs,5000);
  assert.equal(d.departMs,20000);
  assert.equal(d.closeMs,19600);
  assert.equal(d.arriveMs-d.departMs,d.rideMs);
  const sample=ms=>metroTrainAt(l,ms,d.vehicleId);
  assert.ok(sample(1000).turning);
  assert.equal(sample(1000).canBoard,false);
  assert.equal(sample(d.openMs).canBoard,true);
  assert.equal(sample(d.closeMs).canBoard,true);
  assert.equal(sample(d.closeMs+.001).canBoard,false);
  assert.notEqual(nextMetroDeparture(l,a.id,b.id,d.closeMs+1).runId,d.runId);
  assert.equal(sample(d.departMs).doors,0);
  assert.equal(sample(d.departMs).docked,false);
  close(sample(d.departMs+1000).speedKmh,2.52,.001);
  close(distance(sample(d.departMs).point,sample(d.departMs+1000).point),.35,.001);
  close(sample(d.departMs+d.rideMs*.5).speedKmh,60,.001);
  close(sample(d.arriveMs-1000).speedKmh,2.52,.001);
  assert.equal(sample(d.arriveMs).atStop,b.id);
  assert.equal(sample(d.arriveMs).speedKmh,0);
  assert.equal(sample(d.arriveMs).doors,0);
  assert.equal(sample(d.arriveMs+400).doors,.8);
  assert.equal(sample(d.arriveMs+400).canBoard,false);
  assert.equal(sample(d.arriveMs+5000).canBoard,true);
  assert.equal(sample(d.arriveMs+5000).direction,-1);
  assert.equal(sample(l.cycleMs).atStop,a.id);
  assert.deepEqual(sample(0).carCenter,sample(l.cycleMs).carCenter);
  assert.equal(sample(d.arriveMs).door[0],b.platform[0]);
  assert.equal(metroTrainAt(l,NaN),null);
  assert.equal(metroTrainAt(l,0,'unknown'),null);
});

test('no boarding by marker, stale run, closed door, wrong side, pause or stale revision',()=>{
  const l=straight(),[a,b]=l.stations;
  let current=pin;
  const {api,t}=session([l],{currentPin:()=>current});
  const d=api.preview(l.id,a.id,b.id)[0];
  assert.deepEqual(api.preview('gone',a.id,b.id),[]);
  assert.deepEqual(api.preview(l.id,a.id,a.id),[]);
  assert.equal(api.wait(l.id,a.id,b.id,a.point),null);
  assert.equal(api.wait(l.id,a.id,b.id,a.platform,'other'),null);
  const w=api.wait(l.id,a.id,b.id,a.platform,d.runId);
  assert.equal(api.board(w,a.platform),null);
  t.motionMs=d.openMs;
  t.paused=true;
  assert.equal(api.board(w,a.platform),null);
  assert.equal(api.preview(l.id,a.id)[0].canBoard,false);
  assert.equal(api.train(l.id).canBoard,false);
  t.paused=false;
  assert.equal(api.board({...w},a.platform),null);
  assert.equal(api.board(w,b.platform),null);
  assert.equal(api.board(w,[a.platform[0],a.platform[1]+16]),null);
  t.motionMs=d.closeMs+1;
  assert.equal(api.board(w,a.platform),null);
  const replacement=api.preview(l.id,a.id)[0];
  t.motionMs=replacement.openMs;
  assert.equal(api.board(w,a.platform),null);
  const trip=boardFirst(api,t,l);
  assert.equal(trip.vehicleId,replacement.vehicleId);
  assert.equal(trip.ticketId,null);
  assert.equal(trip.seatId,null);
  assert.equal(api.board(w,a.platform),null);
  assert.equal(api.alight(trip),null);
  assert.equal(api.wait(l.id,a.id,b.id,a.platform),null);
  assert.equal(api.enter(l.id,b.id,b.point),null);
  t.motionMs--;
  assert.equal(api.ride(trip),null);
  t.motionMs=trip.arriveMs+399;
  assert.equal(api.alight(trip),null);
  t.motionMs++;
  assert.equal(api.ride(trip).status,'ready-to-alight');
  const end=api.alight(trip);
  assert.deepEqual(end.point,b.platform);
  assert.equal(api.alight(trip),null);
  t.protocol='wrong';
  assert.equal(api.train(l.id),null);
  current=other;
  assert.throws(()=>api.preview(l.id,a.id),/stale/);
});

test('gallery access uses both real shafts, timed lift doors, measured walk and reverse exit',()=>{
  const l=withGallery(),[a,b]=l.stations,gate=b.exits[0];
  const {api,t}=session([l]);
  const access=api.access(l.id,b.id,gate.id);
  assert.equal(api.access(l.id,b.id,'unknown'),null);
  assert.equal(api.access('none',b.id),null);
  assert.equal(api.enter(l.id,b.id,b.point,gate.id),null);
  assert.equal(api.exit(l.id,b.id,gate.point),null);
  close(access.distanceM,routeMetres(gate.access)+18);
  const job=api.enter(l.id,b.id,gate.point,gate.id);
  const lifts=job.segments.filter(s=>s.kind==='lift');
  assert.deepEqual(lifts.map(s=>s.a),[gate.shaft,b.shaft]);
  assert.deepEqual(lifts.map(s=>s.durationMs),[10000,7000]);
  assert.equal(api.accessAt({...job}),null);
  for (const s of job.segments) {
    const at=api.accessAt(job);
    assert.equal(at.status,s.kind);
    assert.deepEqual(at.point,s.a);
    close(at.depthM,s.fromM);
    if (s.kind==='lift') {
      t.motionMs+=s.durationMs/2;
      close(api.accessAt(job).depthM,(s.fromM+s.toM)/2);
      t.motionMs+=s.durationMs/2;
    } else t.motionMs+=s.durationMs;
  }
  assert.equal(t.motionMs,job.readyMs);
  assert.equal(api.accessAt(job).status,'ready');
  assert.deepEqual(api.accessAt(job).point,b.platform);
  const exit=api.exit(l.id,b.id,b.platform,gate.id);
  assert.equal(api.wait(l.id,b.id,a.id,b.platform),null);
  assert.equal(api.accessAt(job),null);
  t.motionMs=exit.readyMs;
  assert.deepEqual(api.accessAt(exit),{status:'ready',point:gate.point,depthM:0,remainingMs:0});
  assert.equal(api.wait(l.id,b.id,a.id,b.platform),null);
  assert.ok(api.enter(l.id,b.id,gate.point,gate.id));
});

test('multiple stops retain the same run, pass intermediate doors and require the correct destination',()=>{
  const track=[[0,0],[600*metre,0],[900*metre,0],[900*metre,600*metre]];
  const stations=[0,1,3].map((i,j)=>{
    const [x,y]=track[i],p=j===2?[x+50.4,y]:[x,y-50.4];
    return {id:'s'+j,name:'stop'+j,trackIndex:i,platform:p,point:p};
  });
  const l={id:'three',name:'三站',district:'test',mode:'地铁',track,stations};
  const {api,t}=session([l]);
  const [a,b,c]=stations;
  assert.equal(api.trains(l.id).length,1);
  assert.equal(api.preview(l.id,b.id).length,2);
  const d=api.preview(l.id,a.id,c.id)[0],mid=api.preview(l.id,a.id,b.id)[0];
  assert.equal(d.runId,mid.runId);
  const w=api.wait(l.id,a.id,c.id,a.platform,d.runId);
  t.motionMs=d.openMs;
  const r=api.board(w,a.platform);
  t.motionMs=mid.arriveMs+500;
  const q=api.ride(r);
  assert.equal(q.train.atStop,b.id);
  assert.equal(q.train.runId,d.runId);
  assert.equal(q.train.canBoard,true);
  assert.equal(api.alight({...r,to:b.id}),null);
  assert.equal(api.alight(r),null);
  t.motionMs=d.arriveMs+500;
  assert.deepEqual(api.alight(r).point,c.platform);
});

test('resume requires original independent acceptance, including revision, vehicle, stop, run and open door time',async()=>{
  const l=straight();
  const {api,t}=session([l]);
  const r=boardFirst(api,t,l);
  t.motionMs=r.departMs+15000;
  assert.equal((await api.resume(structuredClone(r))).status,'riding');
  assert.equal(await api.resume({...r,boardedMs:0}),null);
  assert.equal(await session([l]).api.resume(r),null);
  const reload=live=>{
    const controller=session([l],{readAccepted:async()=>live});
    controller.t.motionMs=t.motionMs;
    return controller;
  };
  for (const wrong of [{vehicleId:'other'},{boardedMs:r.closeMs+1},{runId:'invented'},
    {to:r.from},{departMs:0},{manifestDigest:other.manifestDigest},{seatId:'fake'},{ticketId:'fake'}]) {
    const altered={...r,...wrong};
    assert.equal(await reload(r).api.resume(altered),null);
    assert.equal(await reload(altered).api.resume(altered),null);
  }
  const saved=structuredClone(r),fresh=reload(r);
  const resumed=await fresh.api.resume({...saved,point:[999,999],motionMs:r.arriveMs+10000});
  assert.deepEqual(resumed.point,api.ride(r).point);
  fresh.t.motionMs=r.arriveMs+25000;
  assert.equal(fresh.api.ride(saved).status,'riding');
  assert.equal(fresh.api.alight(saved),null);
  fresh.t.motionMs=r.arriveMs+fresh.api.line(l.id).cycleMs+500;
  assert.ok(fresh.api.alight(resumed));
  assert.equal(await fresh.api.resume(r),null);
});

test('same-platform transfer still waits for the departing car, verified walking links include both lifts',async()=>{
  const l=straight(),o=straight('next',10000,0),p=straight('outside',10000,100);
  const {api,t}=session([l,o,p],{walk:(a,b,bound)=>{
    assert.deepEqual(bound,pin);
    return {points:[a,b],distanceM:distance(a,b),streets:['surveyed']};
  }});
  const end=alightFirst(api,t,l);
  const [a,b]=o.stations;
  assert.equal(await api.transfer({...end},o.id,a.id,b.id),null);
  const change=await api.transfer(end,o.id,a.id,b.id);
  assert.equal(change.durationMs,0);
  assert.equal(api.transferAt(change).status,'ready-to-wait');
  const w=api.wait(o.id,a.id,b.id,a.platform,change.departure.runId);
  assert.equal(api.board(w,a.platform),null);
  t.motionMs=change.departure.openMs;
  const ride=api.board(w,a.platform);
  t.motionMs=ride.arriveMs+500;
  const next=api.alight(ride);
  const [c,d]=p.stations;
  const leg=await api.transfer(next,p.id,c.id,d.id);
  assert.equal(leg.segments.filter(s=>s.kind==='lift').length,2);
  close(leg.outdoorM,distance(b.point,c.point));
  assert.deepEqual(leg.streets,['surveyed']);
  assert.equal(api.transferAt(leg).status,'transferring');
  t.motionMs=leg.readyMs-1;
  assert.equal(api.wait(p.id,c.id,d.id,c.platform),null);
  t.motionMs++;
  const state=api.transferAt(leg);
  assert.deepEqual(state.point,c.platform);
  assert.equal(state.status,'ready-to-wait');
  assert.equal(state.departure.runId,leg.departure.runId);
  assert.ok(api.wait(p.id,c.id,d.id,state.point,state.departure.runId));
});

test('an unresolved footpath, false distance or a map swap cannot create a transfer',async()=>{
  const l=straight(),o=straight('next',10000,100),[a,b]=o.stations;
  let current=pin,path=null;
  const {api,t}=session([l,o],{currentPin:()=>current,walk:async()=>path});
  const arrival=alightFirst(api,t,l);
  const attempt=()=>api.transfer(arrival,o.id,a.id,b.id);
  assert.equal(await attempt(),null);
  path={points:[l.stations[1].point,a.point],distanceM:15,streets:['bad']};
  assert.equal(await attempt(),null);
  path.distanceM=100;
  const pending=attempt();
  current=other;
  await assert.rejects(pending,/stale/);
});

test('short shuttle holds both turnbacks until the advertised minimum headway',()=>{
  const short=straight('shuttle',0,0,565),l=compileMetroLine(short);
  assert.equal(l.vehicles.length,1);
  assert.equal(l.cycleMs,short.headwayMs);
  for(const [a,b] of [l.stations,l.stations.toReversed()]){
    const d=nextMetroDeparture(l,a.id,b.id,0);
    const next=nextMetroDeparture(l,a.id,b.id,d.closeMs+1);
    assert.equal(next.departMs-d.departMs,short.headwayMs);
    assert.ok(d.departMs>d.dueMs+20000);
    const held=metroTrainAt(l,d.dueMs+20000);
    assert.equal(held.atStop,a.id);
    assert.equal(held.canBoard,true);
    assert.equal(held.speedKmh,0);
    assert.equal(metroTrainAt(l,d.arriveMs).atStop,b.id);
  }
});
