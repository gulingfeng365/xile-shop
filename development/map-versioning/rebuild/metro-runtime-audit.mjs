// CITY_NATIONAL=1 node development/map-versioning/rebuild/metro-runtime-audit.mjs BUNDLE
// Offline candidate only. Every physical car in both directions over one
// repeating cycle. No request to an account, booking or service owner.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {availableParallelism} from 'node:os';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {readArtifact} from './artifact.mjs';
import {siteConstraints} from './land.mjs';
import {auditMetro} from './metro-plan.mjs';
import {originalStations} from './station-baseline.mjs';
import {createMetroHost} from './metro-host.mjs';
import {createMetroSession} from '../../../site/city2d-rebuild-metro-session.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {createMetroVisit,resumeMetroVisit} from '../../../site/city2d-rebuild-metro-trip.js';
import {compileMetroLine,createRebuildMetro,metroTrainAt,nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';

const close=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,a+' versus '+b);
const gates=s=>[s,...s.exits];

function access(api,t,line,station,gate,entering) {
  const plan=api.access(line.id,station.id,gate.id);
  close(plan.distanceM,routeMetres(gate.access)+gate.depthM);
  const method=entering?api.enter:api.exit;
  const job=method(line.id,station.id,entering?gate.point:station.platform,gate.id);
  assert.ok(job);
  assert.equal(job.segments.filter(s=>s.kind==='lift').length,gate.galleryDepthM==null?1:2);
  for (const s of job.segments) {
    if (!s.durationMs) continue;
    const state=api.accessAt(job);
    assert.equal(state.status,s.kind);
    assert.deepEqual(state.point,s.a);
    close(state.depthM,s.fromM);
    t.motionMs+=s.durationMs/2;
    const mid=api.accessAt(job);
    close(mid.depthM,(s.fromM+s.toM)/2);
    close(routeMetres([s.a,mid.point]),routeMetres([mid.point,s.b]));
    t.motionMs+=s.durationMs/2;
  }
  const arrived=api.accessAt(job);
  assert.equal(arrived.status,'ready');
  assert.deepEqual(arrived.point,entering?station.platform:gate.point);
  close(arrived.depthM,entering?station.depthM:0);
  return arrived.point;
}

async function journey(pin,line,from,to,entry,exit,d) {
  const t={motionMs:0,protocol:railMotionProtocol,paused:false};
  const options={pin,lines:[line],clock:()=>t};
  const api=createRebuildMetro(options);
  t.motionMs=d.dueMs-api.access(line.id,from.id,entry.id).durationMs;
  const p=access(api,t,line,from,entry,true);
  const board=api.preview(line.id,from.id,to.id)[0];
  assert.equal(board.runId,d.runId);
  const wait=api.wait(line.id,from.id,to.id,p,d.runId);
  assert.ok(wait);
  t.motionMs=d.openMs-1;
  assert.equal(api.board(wait,p),null);
  t.motionMs++;
  const trip=api.board(wait,p);
  assert.equal(trip.runId,d.runId);
  const fleet=api.trains(line.id);
  assert.equal(fleet.filter(v=>v.atStop===from.id).length,1);
  assert.equal(fleet.find(v=>v.atStop===from.id).vehicleId,trip.vehicleId);
  t.motionMs=d.departMs+1000;
  close(api.ride(trip).train.speedKmh,2.52,.001);
  t.motionMs=d.departMs+d.rideMs/2;
  const saved=structuredClone(trip);
  const resumed=createRebuildMetro({...options,readAccepted:async()=>trip});
  const mid=await resumed.resume(saved);
  assert.equal(mid.status,'riding');
  assert.deepEqual(mid.point,api.ride(trip).point);
  assert.equal(mid.train.vehicleId,trip.vehicleId);
  // A mid-journey restore may fall inside an intermediate dwell.
  assert.ok(mid.train.speedKmh>=0&&mid.train.speedKmh<=60.000001);
  if(mid.train.docked)assert.equal(mid.train.speedKmh,0);
  assert.equal(resumed.alight(saved),null);
  t.motionMs=d.arriveMs-1000;
  close(resumed.ride(saved).train.speedKmh,2.52,.001);
  t.motionMs=d.arriveMs+399;
  assert.equal(resumed.alight(saved),null);
  t.motionMs++;
  const arrived=resumed.alight(saved);
  assert.equal(arrived.vehicleId,trip.vehicleId);
  assert.deepEqual(arrived.point,to.platform);
  assert.equal(resumed.trains(line.id).filter(v=>v.atStop===to.id).length,1);
  assert.equal(resumed.alight(saved),null);
  access(resumed,t,line,to,exit,false);
}

// The controls follow the same departures. At each checkpoint reload the
// player's scene on an independent runtime at the same verified clock.
async function visit(pin,line,from,to,entry,exit,d) {
  const t={motionMs:0,protocol:railMotionProtocol,paused:false};
  const fresh=proof=>createRebuildMetro({pin,lines:[line],clock:()=>t,readAccepted:()=>proof});
  const metro=fresh();
  t.motionMs=d.dueMs-metro.access(line.id,from.id,entry.id).durationMs;
  let ui=createMetroVisit({metro,lineId:line.id,stationId:from.id,point:entry.point,exitId:entry.id});
  let restores=0;
  async function restore() {
    const saved=structuredClone(ui.save()),owner=ui.pose().proof;
    const next=await resumeMetroVisit({metro:fresh(owner),saved});
    assert.deepEqual(next.pose().point,ui.pose().point);
    assert.deepEqual(next.save(),saved);
    ui=next;
    restores++;
  }
  await restore();
  t.motionMs=d.dueMs;
  assert.equal(ui.step().stage,'platform');
  if(ui.pose().toId!==to.id)assert.ok(ui.act('choose:'+to.id));
  assert.ok(ui.act('wait'));
  assert.equal(ui.pose().runId,d.runId);
  await restore();
  assert.equal(ui.act('board'),false);
  t.motionMs=d.openMs;
  assert.ok(ui.act('board'));
  assert.equal(ui.pose().trip.vehicleId,d.vehicleId);
  t.motionMs=d.departMs+d.rideMs/2;
  assert.equal(ui.step().stage,'ride');
  await restore();
  t.motionMs=d.arriveMs+500;
  assert.ok(ui.act('alight'));
  assert.equal(ui.pose().stationId,to.id);
  await restore();
  assert.ok(ui.act(exit.id===to.id?'exit':'exit:'+exit.id));
  t.motionMs+=ui.pose().remainingMs/2;
  assert.equal(ui.step().stage,'exit');
  await restore();
  t.motionMs=ui.pose().proof.readyMs;
  assert.equal(ui.step().stage,'outside');
  assert.deepEqual(ui.pose().point,exit.point);
  assert.equal(ui.save(),null);
  return restores;
}

// Round-trip the public protocol through JSON as well. Ground authority
// lives outside the request, even in this isolated synthetic actor test.
async function hostedVisit(pin,line,from,to,entry,exit,d) {
  let foot=entry.point;
  const lines=[line],key='offline-metro-audit';
  const t={protocol:railMotionProtocol,revision:1,rate:50,paused:false,motionMs:0};
  const clock=()=>({...t,worldMs:t.motionMs*t.rate});
  const host=createMetroHost({pin,lines,clock});
  const wire=data=>JSON.parse(JSON.stringify(data));
  const client=()=>createMetroSession({pin,lines,clock,read:()=>wire(host.read(key)),
    act:request=>wire(host.act(key,wire(request),foot))});
  const plan=createRebuildMetro({pin,lines,clock}).access(line.id,from.id,entry.id);
  t.motionMs=d.dueMs-plan.durationMs;
  let session=client();
  assert.ok(await session.sync());
  assert.ok(await session.enter({lineId:line.id,stationId:from.id,exitId:entry.id}));
  t.motionMs=d.dueMs;
  assert.equal(session.step().stage,'platform');
  // A platform with a real interchange first obtains confirmation of
  // the connected lines from the owner. No command can precede that ack.
  if(session.pending()){
    assert.ok(from.transfers?.length);
    assert.ok(await session.sync());
    assert.equal(session.pose().stage,'platform');
    assert.equal(session.pose().stationId,from.id);
  }
  if(session.pose().toId!==to.id&&!await session.act('choose:'+to.id)){
    assert.fail(JSON.stringify({line:line.id,from:from.id,to:to.id,entry:entry.id,
      status:session.pose()?.status,stage:session.pose()?.stage,error:session.lastError(),
      allowed:session.actions().filter(q=>q.id==='choose:'+to.id),vehicle:d.vehicleId,due:d.dueMs}));
  }
  assert.ok(await session.act('wait'));
  t.motionMs=d.openMs;
  assert.equal(session.step().status,'ready-to-board');
  assert.ok(await session.act('board'));
  t.motionMs=d.departMs+Math.floor(d.rideMs/2);
  session=client();
  assert.ok(await session.sync());
  assert.equal(session.pose().trip.vehicleId,d.vehicleId);
  t.motionMs=d.arriveMs+500;
  assert.equal(session.step().status,'ready-to-alight');
  assert.ok(await session.act('alight'));
  assert.ok(await session.act(exit.id===to.id?'exit':'exit:'+exit.id));
  t.motionMs=session.pose().proof.readyMs;
  assert.ok(await session.sync());
  assert.equal(session.pose().stage,'outside');
  assert.deepEqual(session.pose().point,exit.point);
  foot=exit.point;
  assert.ok(await session.acknowledge());
  session=client();
  assert.ok(await session.sync());
  assert.equal(session.pose(),null);
  assert.ok(session.settled());
}

// Every tested stop has to be the scheduled door on the same vehicle.
function intermediateStops(line,from,to,d){
  const order=d.direction>0?line.stations:line.stations.toReversed();
  let last=d.departMs;
  for(const s of order.slice(1,-1)){
    const arrival=nextMetroDeparture(line,from.id,s.id,d.openMs);
    assert.equal(arrival.vehicleId,d.vehicleId);
    assert.equal(arrival.runId,d.runId);
    assert.ok(arrival.arriveMs>last);
    const depart=nextMetroDeparture(line,s.id,to.id,arrival.arriveMs);
    assert.equal(depart.runId,d.runId);
    assert.equal(depart.vehicleId,d.vehicleId);
    assert.equal(depart.dueMs,arrival.arriveMs);
    assert.equal(depart.arriveMs,d.arriveMs);
    const t=metroTrainAt(line,depart.openMs,d.vehicleId);
    assert.equal(t.atStop,s.id);
    assert.equal(t.speedKmh,0);
    assert.ok(t.canBoard);
    assert.ok(routeMetres([t.door,s.platform])<44/24);
    last=depart.departMs;
  }
  assert.ok(last<d.arriveMs);
  return order.length-2;
}

async function auditRows(root,pin,districts) {
  const artifact=readArtifact(root,pin);
  const review=originalStations(artifact);
  const totals=artifact.manifest.summary.streets;
  const world=name=>JSON.parse(readFileSync(new URL('../../../design/world/'+name,import.meta.url)));
  const places=Object.groupBy(world('settlements.json'),s=>s.districtId);
  const bounds=new Map(world('administrative-boundaries.geojson').features.map(f=>[f.id,f.geometry]));
  const constraints=siteConstraints(world('hydrology.json'),world('transport-network.json'));
  const stats={lines:0,regional:0,singleTracks:0,undersea:0,stations:0,entrances:0,galleries:0,intermediateCalls:0,
    vehicles:0,runs:0,resumedTrips:0,visitRestores:0,hostedVisits:0,
    metroDoors:0,walkDoors:0,maxAccessM:0,trackM:0,minHeadwayMs:Infinity,maxHeadwayMs:0,
    minRideMs:Infinity,maxRideMs:0};
  const runs=new Set(),vehicles=new Set(),stations=new Set(),hubs=new Set(),entrances=new Set();
  const selected=new Set(districts);
  for (const row of artifact.manifest.districts) {
    if(!selected.delete(row.id))continue;
    const input={settlements:places[row.id],boundary:bounds.get(row.id)};
    const shard=artifact.district(row.id);
    assert.deepEqual(row.lines,shard.metro?.lines.map(l=>l.id)??[]);
    if(!shard.metro){
      assert.ok(!row.summary.streets.extraBlocks&&!row.summary.streets.terminalDoors&&
        !row.summary.streets.cityMetroStations);
      if(totals.cityMetroPlanned)assert.ok(!input.settlements.some(s=>s.facilities.metro>0));
      continue;
    }
    // The original ordered clearance survey validates the unchanged
    // retained tracks. Run every visit below on the child services only.
    const audit=auditMetro(review?.before(shard)??shard,input,constraints);
    stats.metroDoors+=audit.metroDoors;
    stats.walkDoors+=audit.walkDoors;
    stats.maxAccessM=Math.max(stats.maxAccessM,audit.maxWalkM);
    for (const source of shard.metro.lines) {
      const line=compileMetroLine(source);
      assert.equal(line.district,row.id);
      const regional=line.id.startsWith('xlr-');
      if(regional)stats.regional++;
      if(source.undersea){assert.ok(regional);stats.undersea++}
      close(line.lengthM,source.lengthM);
      if(line.returnTrack)close(line.returnLengthM,source.returnLengthM);
      else{
        assert.ok(regional&&line.vehicles.length===1&&source.returnTrack===null);
        assert.equal(source.returnLengthM,0);
        close(line.returnLengthM,line.lengthM);
        stats.singleTracks++;
      }
      if(source.id.startsWith('xlu-')||source.id.startsWith('xlr-through-'))assert.ok(line.stations.length>=3);
      else assert.equal(line.stations.length,2);
      stats.lines++;
      stats.trackM+=line.lengthM+(line.returnTrack?line.returnLengthM:0);
      for (const s of line.stations) {
        stations.add(s.id);hubs.add(s.hub??s.id);entrances.add(s.hub??s.id);
        for(const exit of s.exits)entrances.add(exit.id);
        stats.stations++;
        stats.entrances+=gates(s).length;
        stats.galleries+=gates(s).filter(g=>g.galleryDepthM!=null).length;
      }
      stats.vehicles+=line.vehicles.length;
      for (const v of line.vehicles) vehicles.add(v.id);
      const ends=[line.stations[0],line.stations.at(-1)];
      for (const [from,to] of [ends,ends.toReversed()]) {
        let now=line.cycleMs*2;
        const served=new Set();
        for (let i=0;i<line.vehicles.length;i++) {
          const d=nextMetroDeparture(line,from.id,to.id,now);
          const next=nextMetroDeparture(line,from.id,to.id,d.closeMs+1);
          const spacing=next.dueMs-d.dueMs;
          stats.intermediateCalls+=intermediateStops(line,from,to,d);
          assert.ok(spacing>=source.headwayMs&&spacing>=line.headwayMs&&spacing<=line.headwayMs+1);
          stats.minHeadwayMs=Math.min(stats.minHeadwayMs,spacing);
          stats.maxHeadwayMs=Math.max(stats.maxHeadwayMs,spacing);
          stats.minRideMs=Math.min(stats.minRideMs,d.rideMs);
          stats.maxRideMs=Math.max(stats.maxRideMs,d.rideMs);
          for (const a of gates(from)) for (const b of gates(to)) {
            await journey(pin,line,from,to,a,b,d);
            stats.visitRestores+=await visit(pin,line,from,to,a,b,d);
            stats.resumedTrips++;
            await hostedVisit(pin,line,from,to,a,b,d);
            stats.hostedVisits++;
          }
          served.add(d.vehicleId);
          runs.add(d.runId);
          stats.runs++;
          now=d.closeMs+1;
        }
        assert.equal(served.size,line.vehicles.length);
      }
    }
  }
  assert.equal(selected.size,0);
  return {stats,ids:{runs,vehicles,stations,hubs,entrances}};
}

// Split by district, never by a subset of cars. Preserve the identity sets
// across workers so an accidental cross-district alias still fails the run.
function dispatch(root,pin,districts){
  const worker=new Worker(new URL(import.meta.url),{workerData:{task:'metro-runtime',root,pin,districts}});
  return new Promise((resolve,reject)=>{
    let report;
    worker.once('message',result=>{report=result});
    worker.once('error',reject);
    worker.once('exit',code=>code||!report?reject(Error('incomplete metro audit worker '+code)):resolve(report));
  });
}

export async function auditMetroRuntime(root,{workers}={}){
  const artifact=readArtifact(root),{pin}=artifact;
  const totals=artifact.manifest.summary.streets;
  const count=workers??(totals.metroLines>500?Math.min(2,availableParallelism()):1);
  assert.ok(Number.isSafeInteger(count)&&count>0&&count<=artifact.manifest.districts.length);
  const groups=Array.from({length:count},()=>[]);
  const ordered=artifact.manifest.districts.toSorted((a,b)=>b.bytes-a.bytes);
  for(const [i,row] of ordered.entries())groups[i%count].push(row.id);
  const parts=await Promise.all(groups.map(rows=>count===1?auditRows(root,pin,rows):dispatch(root,pin,rows)));
  const stats={livePassengers:null,admissions:null},ids={};
  for(const part of parts){
    for(const [key,value] of Object.entries(part.stats)){
      if(key.startsWith('max'))stats[key]=Math.max(stats[key]??0,value);
      else if(key.startsWith('min'))stats[key]=Math.min(stats[key]??Infinity,value);
      else stats[key]=(stats[key]??0)+value;
    }
    for(const [key,keys] of Object.entries(part.ids)){
      const all=ids[key]??=new Set();
      for(const id of keys)all.add(id);
    }
  }
  const {runs,vehicles,stations,hubs,entrances}=ids;
  // Line-specific platforms can share a measured lobby and public shaft.
  stats.physicalStations=hubs.size;
  stats.publicEntrances=entrances.size;
  assert.equal(stats.stations-stats.physicalStations,totals.cityMetroTransfers??0);
  assert.equal(stats.entrances-stats.publicEntrances,totals.cityMetroTransfers??0);
  assert.equal(stats.stations,stations.size);
  assert.equal(stats.vehicles,vehicles.size);
  assert.equal(stats.runs,runs.size);
  assert.equal(stats.runs,2*stats.vehicles);
  assert.equal(stats.lines,totals.metroLines);
  assert.equal(stats.regional,totals.regionalLines??0);
  assert.equal(stats.singleTracks,totals.regionalSingleTracks??0);
  assert.equal(stats.undersea,totals.underseaLines??0);
  assert.equal(stats.entrances,totals.stationLifts);
  assert.equal(stats.metroDoors,totals.metroDoors);
  assert.equal(stats.walkDoors,totals.walkDoors);
  assert.equal(stats.metroDoors+stats.walkDoors,totals.extraBuildings);
  close(stats.trackM,totals.railLengthM,1e-5);
  readArtifact(root,pin);
  return {pin,stats};
}

if(!isMainThread&&workerData?.task==='metro-runtime'){
  const {root,pin,districts}=workerData;
  parentPort.postMessage(await auditRows(root,pin,districts));
}else if(import.meta.main){
  const workers=process.argv[3]==null?undefined:Number(process.argv[3]);
  console.log(JSON.stringify(await auditMetroRuntime(process.argv[2],{workers}),null,2));
}
