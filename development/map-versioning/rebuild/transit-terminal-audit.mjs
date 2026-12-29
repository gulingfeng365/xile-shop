// CITY_NATIONAL=1 node development/map-versioning/rebuild/transit-terminal-audit.mjs BUNDLE [TRIPS.json]
// Replan both directions on the pinned graph. Intercity admission remains
// outside the audit. A city lounge must never resolve as a passenger gate.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {readArtifact} from './artifact.mjs';
import {itineraryWorld,replay} from './itinerary-audit.mjs';
import {hallId,hallName,stationId} from '../../../site/city2d-rebuild-native.js';
import {terminals} from '../../../site/city2d-hubs.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {originalTerminal,originalTerminalGate,terminalHall} from '../../../site/city2d-rebuild-transit-station.js';
import {compileMetroLine,createRebuildMetro} from '../../../site/city2d-rebuild-metro.js';
import {planItinerary} from '../../../site/city2d-rebuild-itinerary.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' versus '+b);
const startMs=17982110634;

export function terminalJourneys({pin,shards,world}){
  const routes=[],seen=new Set(),served=new Set();
  let terminalLines=0;
  const clock=()=>({protocol:railMotionProtocol,paused:false,revision:1,rate:50,motionMs:startMs,worldMs:startMs*50});
  const summary={terminals:0,walk:0,metro:0,verifiedDirections:0,metroTrips:0,maxGateShiftM:0,
    maxHallOffsetM:0,maxFootRouteM:0,maxActualWalkingM:0,maxShuttleWalkingM:0,maxWaitMs:0};
  for(const shard of shards){
    const lines=shard.metro.lines.map(compileMetroLine);
    const metro=createRebuildMetro({pin,clock,lines});
    terminalLines+=lines.filter(l=>l.id.startsWith('xlt-')).length;
    const view=openDistrict(shard),ground=streetGround(view,world);
    for(const record of shard.metro.terminals??[]){
      const {id}=record,lot=view.locate(id),hall=terminalHall(lot),station=originalTerminal(world,id);
      const gate=originalTerminalGate(station,station.mode);
      assert.equal(seen.has(id),false);
      seen.add(id);
      assert.equal(lot.spec.cityHall,true);
      assert.equal(hall.id,hallId(id));
      assert.equal(hall.name,hallName(lot));
      assert.equal(hall.checkpoint,null);
      assert.notDeepEqual(hall.point,station.point);
      assert.equal(station.district,hall.district);
      assert.equal(gate.room,id+':1');
      assert.deepEqual(gate.street,station.point);
      const indoorM=routeMetres(hall.access)+routeMetres(gate.access);
      close(record.indoorM,indoorM);
      summary.maxGateShiftM=Math.max(summary.maxGateShiftM,routeMetres([gate.street,record.point]));
      summary.maxHallOffsetM=Math.max(summary.maxHallOffsetM,routeMetres([hall.point,station.point]));
      // Re-evaluate each current foot path. Removing a retired building may
      // allow a shorter valid route. Never derive a fare or add a teleport.
      const passenger={...station,id:stationId(id),access:gate.access};
      for(const [from,to] of [[hall,passenger],[passenger,hall]]){
        const foot=ground.walk(from.point,to.point,{limit:24000});
        assert.ok(foot&&foot.points.every((p,i)=>!i||ground.clear(foot.points[i-1],p)),'broken route '+record.name);
        assert.deepEqual(foot.points[0],from.point);
        assert.deepEqual(foot.points.at(-1),to.point);
        close(foot.distanceM,routeMetres(foot.points));
        const directM=foot.distanceM+indoorM;
        summary.maxFootRouteM=Math.max(summary.maxFootRouteM,directM);
        const plan=planItinerary({pin,metro,lines,from,to,ground,walkLimitM:800-indoorM});
        assert.ok(plan,'no station itinerary '+record.name);
        assert.equal(plan.mode,record.line?'metro':'walk');
        assert.deepEqual(plan.from.point,from.access[0]);
        assert.deepEqual(plan.to.point,to.access[0]);
        if(plan.mode==='metro'){
          assert.equal(plan.entry.lineId,record.line);
          assert.equal(plan.legs.filter(q=>q.kind==='ride').length,1);
          assert.equal(plan.legs.find(q=>q.kind==='ride').lineId,record.line);
          summary.maxWaitMs=Math.max(summary.maxWaitMs,plan.legs.find(q=>q.kind==='wait').durationMs);
          summary.metroTrips++;
          summary.maxShuttleWalkingM=Math.max(summary.maxShuttleWalkingM,indoorM+plan.walkM);
          served.add(record.line);
        }else{
          assert.equal(plan.entry,null);
          close(plan.distanceM,foot.distanceM);
        }
        replay(plan,lines,ground);
        const approach=from.access.toReversed(),arrival=to.access;
        const totalM=indoorM+plan.distanceM,walkingM=indoorM+plan.walkM;
        summary.maxActualWalkingM=Math.max(summary.maxActualWalkingM,walkingM);
        assert.ok(walkingM<=800);
        routes.push({terminal:id,directM,indoorM,walkingM,totalM,approach,plan,arrival});
        summary.verifiedDirections++;
      }
      summary.terminals++;
      summary[record.line?'metro':'walk']++;
    }
  }
  assert.equal(summary.maxGateShiftM,0);
  assert.equal(summary.terminals,terminals.length);
  assert.equal(summary.verifiedDirections,2*summary.terminals);
  assert.equal(summary.metroTrips,2*summary.metro);
  assert.equal(served.size,terminalLines);
  return {pin,mode:'offline-candidate',startMs,summary,routes};
}

export function auditTerminalJourneys(root,output){
  const artifact=readArtifact(root),{pin}=artifact;
  const shards=artifact.manifest.districts.filter(r=>r.summary.streets.terminalDoors||r.lines.some(id=>id.startsWith('xlt-')))
    .map(row=>artifact.district(row.id));
  const data=terminalJourneys({pin,shards,world:itineraryWorld(artifact)}),totals=artifact.manifest.summary.streets;
  assert.equal(data.summary.terminals,totals.terminalDoors);
  assert.equal(data.summary.metro,totals.terminalMetroDoors);
  assert.equal(data.summary.walk,totals.terminalWalkDoors);
  readArtifact(root,pin);
  if(output)writeFileSync(output,JSON.stringify(data)+'\n',{flag:'wx',mode:0o600});
  return {pin,startMs,summary:data.summary};
}

if(import.meta.main)console.log(JSON.stringify(auditTerminalJourneys(process.argv[2],process.argv[3]),null,2));
