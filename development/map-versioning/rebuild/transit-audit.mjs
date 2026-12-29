// CITY_NATIONAL=1 node development/map-versioning/rebuild/transit-audit.mjs BUNDLE
// Sealed candidate geometry, public service registries and offline schedule
// samples only. No person, ticket, booking, vehicle assignment or live call.
import {blockKey,metre} from '../../../site/city2d-grid.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {createRebuildTransit,bindRegionalTransitBus,originalTerminal,terminalHall} from '../../../site/city2d-rebuild-transit.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {width,originY} from '../../../site/city2d-region.js';
import {lines,stops} from '../../../site/city2d-transit.js';
import {metro2Name,metro2Stops,stations} from '../../../site/city2d-corridors.js';
import {wards} from '../../../site/city2d-atlas.js';
import {capitals} from '../../../site/city2d-cities.js';
import {terminals} from '../../../site/city2d-hubs.js';
import {aircraft} from '../../../site/city2d-aviation.js';
import {regionalCityBuses} from '../../../site/city2d-regional-bus.js';
import {protectedTransitSources,originalRegionalOpening} from './transit-sources.mjs';
import {readArtifact} from './artifact.mjs';

function ensure(ok,reason) {
  if (!ok) throw Error(reason);
}

// Measure the public lounge separately from the station. Only the original
// native site, checked against the passenger owner's registry, may board.
function stationBuildings(artifact,world) {
  const index=new Map(),lots=new Map();
  for (const district of artifact.directory()) for (const id of district.doors) {
    if (!id.startsWith('metro-')) continue;
    ensure(!index.has(id),'duplicate station');
    index.set(id,district.id);
  }
  let maxDoorShiftM=0,maxHallOffsetM=0;
  for (const t of terminals) {
    const id='metro-'+blockKey(t.i,t.j);
    const old=world.at(t.i*width+300,originY(t.j)+200);
    ensure(old?.terminal?.name===t.name && index.has(id),'missing station');
    const view=openDistrict(artifact.district(index.get(id)));
    const lot=view.locate(id),station=originalTerminal(world,id),hall=terminalHall(lot);
    const record=view.metro?.terminals?.find(s=>s.id===id);
    ensure(station&&hall&&hall.id==='hall/'+id&&station.district===lot.district,'missing terminal entrance');
    if(record)ensure(record.name===station.name&&routeMetres([record.point,station.point])===0,
      'original passenger gate shifted');
    ensure(lot?.id===id && lot.source?.terminalMode===t.mode,'unmatched station use');
    const [x,y]=old.stops[id];
    const shift=Math.hypot(station.point[0]-x,station.point[1]-y)/metre;
    maxHallOffsetM=Math.max(maxHallOffsetM,routeMetres([station.point,hall.point]));
    maxDoorShiftM=Math.max(maxDoorShiftM,shift);
    lots.set(id,lot);
  }
  ensure(index.size===lots.size && lots.size===30,'unaccounted terminal');
  ensure(maxDoorShiftM===0,'ticketing station moved');
  return {lots,maxDoorShiftM,maxHallOffsetM};
}

function auditRegional(pin,world) {
  const specs=originalRegionalOpening();
  const original=specs.flatMap(g=>g.runs??[g]);
  const keys=new Set(original.map(s=>s.key));
  ensure(keys.size===original.length,'duplicate original timetable');
  const groups=Object.groupBy(specs,s=>s.stops[0].city);
  const dispatcher=regionalCityBuses({specs});
  let sampledCities=0,directions=0;
  for (const rows of Object.values(groups)) {
    // Pump the original dispatcher for one released group per city. It
    // validates all coupled legs of this group before admitting either end.
    const row=rows[0],{west,east,north,south}=row.bounds;
    const x=(west+east)/2,y=(north+south)/2;
    while (dispatcher.state(world,x,y)==='validating') {
      if (!dispatcher.pump(world,{x,y})) throw Error('stalled regional validation');
    }
    const legs=dispatcher.services(world).filter(l=>l.line.route===row.key);
    ensure(legs.length===2,'unverified regional service '+row.key);
    const binding=bindRegionalTransitBus({pin,dispatcher,world,line:legs[0].line});
    ensure(binding,'unverified regional boarding point');
    const transit=createRebuildTransit({pin,buses:[binding]});
    for (const leg of legs) {
      const path=transit.resolve(leg);
      const due=dispatcher.nextArrival(world,0,row.key,leg.from);
      const vehicle=transit.sample(row.key,due+1);
      ensure(path && vehicle?.stopped && vehicle.atStop===leg.from &&
        vehicle.nextStop===leg.to && vehicle.vehicleId && vehicle.arrivalPhase>due,'unverified original run');
      directions++;
    }
    sampledCities++;
  }
  ensure(sampledCities===63,'missing regional system');
  return {groups:specs.length,registeredRoutes:keys.size,sampledCities,directions};
}

export async function auditTransit(root) {
  const artifact=readArtifact(root),{pin}=artifact;
  const sources=protectedTransitSources(pin);
  const {lots,maxDoorShiftM,maxHallOffsetM}=stationBuildings(artifact,sources.world);
  const api=createRebuildTransit({pin,...sources,lot:id=>lots.get(id)});
  const summary={stations:stops.size,lines:lines.length,terminals:lots.size,maxDoorShiftM,maxHallOffsetM,
    metroDoors:0,tramDoors:0,relocatedBypassDoors:0,railDirections:0,charterDirections:0,
    liveTrips:null,operatingSeats:null};
  function nativeGates(leg){
    for(const gate of [leg.boarding,leg.alighting]){
      const station=sources.terminal(gate.id,pin);
      ensure(station&&station.room===gate.room&&routeMetres([station.point,gate.street])===0&&
        routeMetres([api.cityHall(gate.id).point,gate.street])>0,'wrong passenger endpoint');
    }
  }
  for (const [name] of stops) ensure(api.station(name)?.id===name,'lost stop');
  for (const l of lines) {
    ensure(api.line(l.name)?.mode===l.mode && l.path.every(n=>stops.has(n)),'lost route');
    if (!['高铁','普通铁路'].includes(l.mode)) continue;
    for (const [from,to] of [l.path,l.path.toReversed()]) {
      const leg=api.resolve({line:l,from,to});
      ensure(leg && leg.boarding.room!==leg.alighting.room,'unresolved train gates');
      nativeGates(leg);summary.railDirections++;
    }
  }
  const air=terminals.filter(t=>t.mode==='航空');
  for (const from of air) for (const to of air) if (from!==to) {
    const leg=api.resolve({line:aircraft[0].name,from:from.name,to:to.name});
    ensure(leg && leg.boarding.room!==leg.alighting.room,'unresolved charter gates');
    nativeGates(leg);summary.charterDirections++;
  }
  for (const mode of ['地铁','有轨电车']) {
    const registry=mode==='地铁'?[...wards,...capitals,stops.get(metro2Stops[0]),...stations]:stations;
    for (const t of registry) {
      const s=api.station(t.name);
      const id=(mode==='地铁'?'metro-':'tram-')+s.key;
      const access=sources.platform({...s,id,mode},pin);
      ensure(access?.id===id && access.name===t.name,'unresolved station approach');
      summary[mode==='地铁'?'metroDoors':'tramDoors']++;
      if (access.relocated) summary.relocatedBypassDoors++;
    }
  }
  const transfer=await api.transfer({line:'silver-bus:01',from:'大学路',to:metro2Stops[0]},
    {line:metro2Name,from:metro2Stops[0],to:metro2Stops[1]});
  ensure(transfer && transfer.distanceM===routeMetres(transfer.points),'unverified walking transfer');
  summary.walkingTransferM=transfer.distanceM;
  summary.regional=auditRegional(pin,sources.world);
  readArtifact(root,pin);
  return {pin,summary};
}

if (import.meta.main) console.log(JSON.stringify(await auditTransit(process.argv[2]),null,2));
