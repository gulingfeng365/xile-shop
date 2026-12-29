// CITY_NATIONAL=1 node development/map-versioning/rebuild/metro-city-audit.mjs BUNDLE [TRIPS.json]
// Survey each public lobby and run real trains against an isolated clock.
// This writes no actor, itinerary, ridership, seat or ticket to the world.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {readArtifact} from './artifact.mjs';
import {itineraryWorld,replay} from './itinerary-audit.mjs';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {cityEntrance} from '../../../site/city2d-rebuild-metro-city.js';
import {compileMetroLine,createRebuildMetro} from '../../../site/city2d-rebuild-metro.js';
import {planItinerary} from '../../../site/city2d-rebuild-itinerary.js';

const startMs=17982110634;
const tick=motionMs=>({protocol:railMotionProtocol,paused:false,rate:50,revision:1,worldMs:motionMs*50,motionMs});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' versus '+b);

// Every ordered pair, not just terminal runs. Wait for a specific departure,
// reject premature exits, and meet the actual door again at the destination.
function testLine(pin,line){
  const time=tick(startMs);
  const api=createRebuildMetro({pin,lines:[line],clock:()=>time});
  let journeys=0,intermediateBoardings=0,intermediateArrivals=0;
  const middle=s=>s!==line.stations[0]&&s!==line.stations.at(-1);
  for(const a of line.stations)for(const b of line.stations){
    if(a===b)continue;
    const entry=api.enter(line.id,a.id,a.point);
    assert.ok(entry);
    assert.equal(api.wait(line.id,a.id,b.id,a.platform),null);
    time.motionMs=entry.readyMs;
    const start=api.accessAt(entry);
    assert.equal(start.status,'ready');assert.deepEqual(start.point,a.platform);
    const [row]=api.preview(line.id,a.id,b.id);
    assert.equal(row.direction,Math.sign(b.trackIndex-a.trackIndex));
    const wait=api.wait(line.id,a.id,b.id,start.point,row.runId);
    assert.ok(wait);
    time.motionMs=Math.max(row.openMs,time.motionMs);
    const vehicle=api.train(line.id,row.vehicleId);
    assert.ok(vehicle.canBoard&&vehicle.atStop===a.id);
    const trip=api.board(wait,start.point);
    assert.equal(trip.runId,row.runId);
    assert.equal(trip.vehicleId,row.vehicleId);
    time.motionMs=row.alightMs-1;
    assert.equal(api.alight(trip),null);
    time.motionMs++;
    const arrival=api.alight(trip);
    assert.equal(arrival.to,b.id);assert.deepEqual(arrival.point,b.platform);
    assert.equal(arrival.vehicleId,trip.vehicleId);
    assert.equal(api.alight(trip),null);
    const exit=api.exit(line.id,b.id,arrival.point);
    time.motionMs=exit.readyMs;
    const outside=api.accessAt(exit);
    assert.equal(outside.status,'ready');assert.deepEqual(outside.point,b.point);
    journeys++;intermediateBoardings+=Number(middle(a));intermediateArrivals+=Number(middle(b));
  }
  assert.equal(journeys,line.stations.length*(line.stations.length-1));
  return {journeys,intermediateBoardings,intermediateArrivals};
}

function survey(view,ground,lines,station){
  const home=view.locate(station.home.door),host=view.locate(station.plotId);
  assert.ok(home.spec.people>0&&host.spec.kind==='service');
  assert.deepEqual(host.point,station.point);
  let outdoor=0,access=0;
  for(const [from,to] of [[home,host],[host,home]]){
    const walk=ground.walk(from.point,to.point,{limit:6000});
    assert.ok(walk,'no physical route to station '+station.id);
    assert.deepEqual(walk.points[0],from.point);assert.deepEqual(walk.points.at(-1),to.point);
    for(let i=1;i<walk.points.length;i++)assert.ok(ground.clear(walk.points[i-1],walk.points[i]));
    close(routeMetres(walk.points),walk.distanceM);
    outdoor=Math.max(outdoor,walk.distanceM);
  }
  const gates=[];
  for(const id of station.lines){
    const line=lines.find(l=>l.id===id),s=line.stations.find(q=>q.hub===station.id);
    const gate=cityEntrance(view,id,s.id);
    assert.equal(gate.hub,station.id);
    assert.deepEqual(gate.point,station.point);
    assert.deepEqual(gate.access,s.access);
    assert.deepEqual(gate.access.at(-1),s.platform);
    access=Math.max(access,routeMetres(gate.access)+gate.depthM);
    gates.push({line,stop:s});
  }
  assert.ok(outdoor+access<=800,'station beyond physical access limit '+station.id);
  return {home,host,gates,outdoor,access};
}

// Use the furthest actual stop on each corridor to isolate both directions
// of one interchange. Feed only measured building doors to the planner.
function endOf({line,stop}){
  const a=line.stations[0],b=line.stations.at(-1);
  return stop.atM-a.atM>b.atM-stop.atM?a:b;
}

export function auditCityJourneys({pin,shards,world,routes}){
  const stats={cities:0,lines:0,stations:0,platforms:0,walks:0,interchanges:0,journeys:0,
    intermediateBoardings:0,intermediateArrivals:0,transferJourneys:0,networkJourneys:0,
    maxStreetM:0,maxAccessM:0,maxInterchangeM:0,maxWaitMs:0,longestRideM:0};
  const allHubs=new Set(),allGates=new Set();
  for(const shard of shards){
    const view=openDistrict(shard),city=view.metro.city,ground=streetGround(view,world);
    const lines=view.metro.lines.map(compileMetroLine);
    const urban=lines.filter(l=>l.id.startsWith('xlu-'));
    const stations=new Map();
    stats.cities++;stats.lines+=urban.length;
    assert.equal(city.stations.length,city.planned);
    for(const station of city.stations){
      assert.ok(!allHubs.has(station.id));
      allHubs.add(station.id);stats.stations++;stats.walks+=2;
      const info=survey(view,ground,urban,station);
      stations.set(station.id,info);
      stats.maxStreetM=Math.max(stats.maxStreetM,info.outdoor);
      stats.maxAccessM=Math.max(stats.maxAccessM,info.access+info.outdoor);
      for(const {stop} of info.gates){
        assert.ok(!allGates.has(stop.id));allGates.add(stop.id);
      }
    }
    for(const line of urban){
      const proof=testLine(pin,line);
      for(const key of Object.keys(proof))stats[key]+=proof[key];
      for(const s of line.stations){assert.ok(allGates.has(s.id));stats.platforms++}
    }
    const metro=createRebuildMetro({pin,lines,clock:()=>tick(startMs)});
    function itinerary(from,to,choices){
      const plan=planItinerary({pin,metro,ground,from,to,lines:choices});
      assert.ok(plan,'unserved '+from.id+' to '+to.id);
      assert.equal(plan.mode,'metro');
      replay(plan,lines,ground);
      stats.longestRideM=Math.max(stats.longestRideM,plan.rideM);
      for(const leg of plan.legs){
        if(leg.kind==='wait')stats.maxWaitMs=Math.max(stats.maxWaitMs,leg.durationMs);
        if(leg.kind==='transfer'){
          const i=plan.legs.indexOf(leg),a=plan.legs[i-1],b=plan.legs[i+1];
          if(leg.actionId){
            assert.equal(a.kind,'alight');assert.equal(b.kind,'wait');
            assert.equal(leg.viaM,12);assert.equal(leg.outdoorM,0);
            assert.ok(leg.liftM>0&&leg.durationMs>0);
          }else{
            assert.equal(a.kind,'exit');assert.equal(b.kind,'enter');
            assert.ok(a.durationMs>0&&b.durationMs>0);
          }
          const length=leg.actionId?leg.distanceM:a.distanceM+leg.distanceM+b.distanceM;
          assert.ok(length<=800);stats.maxInterchangeM=Math.max(stats.maxInterchangeM,length);
        }
      }
      routes?.push(plan);
      return plan;
    }
    let first=true;
    for(const {gates} of stations.values()){
      if(gates.length===1)continue;
      assert.equal(gates.length,2);stats.interchanges++;
      for(const [a,b] of [gates,gates.toReversed()]){
        const origin=stations.get(endOf(a).hub).home,destination=stations.get(endOf(b).hub).host;
        const plan=itinerary(origin,destination,[a.line,b.line]);
        assert.equal(plan.transfers,1);
        const transfer=plan.legs.find(l=>l.kind==='transfer');
        assert.equal(transfer.from.stationId,a.stop.id);
        assert.equal(transfer.to.stationId,b.stop.id);
        const marked=a.stop.transfers?.some(t=>t.lineId===b.line.id&&t.stationId===b.stop.id);
        if(marked){
          assert.equal(transfer.actionId,'transfer:'+b.line.id+':'+b.stop.id);
          const half=s=>routeMetres(s.access.slice(s.access.findIndex(p=>
            p[0]===s.shaft[0]&&p[1]===s.shaft[1])))+s.depthM-12;
          close(transfer.distanceM,half(a.stop)+half(b.stop));
          assert.equal(transfer.liftM,a.stop.depthM+b.stop.depthM-24);
          assert.equal(transfer.segments.filter(s=>s.kind==='lift').length,4);
        }else assert.equal(transfer.distanceM,0);
        stats.transferJourneys++;
        // Also route an unfiltered ordinary trip in each direction per city.
        if(first){itinerary(origin,destination,lines);stats.networkJourneys++}
      }
      first=false;
    }
    assert.ok(!first);
  }
  assert.equal(stats.platforms,allGates.size);
  assert.equal(stats.platforms,stats.stations+stats.interchanges);
  assert.equal(stats.transferJourneys,stats.interchanges*2);
  assert.equal(stats.networkJourneys,stats.cities*2);
  return stats;
}

export function auditCityBundle(root,output){
  const artifact=readArtifact(root),{pin}=artifact;
  const settlements=JSON.parse(readFileSync(new URL('../../../design/world/settlements.json',import.meta.url)))
    .filter(s=>s.facilities.metro>0);
  const shards=settlements.map(s=>{
    const shard=artifact.district(s.districtId);
    assert.equal(shard.metro?.city?.settlement,s.id);
    assert.equal(shard.metro.city.planned,s.facilities.metro);
    return shard;
  });
  const routes=output?[]:null;
  const stats=auditCityJourneys({pin,shards,world:itineraryWorld(artifact),routes});
  const totals=artifact.manifest.summary.streets;
  assert.equal(stats.stations,totals.cityMetroPlanned);
  assert.equal(stats.stations,totals.cityMetroStations);
  assert.equal(stats.interchanges,totals.cityMetroTransfers);
  readArtifact(root,pin);
  if(output)writeFileSync(output,JSON.stringify({pin,startMs,mode:'offline-candidate',stats,routes})+'\n',
    {flag:'wx',mode:0o600});
  return {pin,startMs,stats};
}

if(import.meta.main)console.log(JSON.stringify(auditCityBundle(process.argv[2],process.argv[3]),null,2));
