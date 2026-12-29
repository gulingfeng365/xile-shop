// Public static source verification for protected original transit cells.
// Dynamic traffic and passenger admission are checked by the original owner.
import {width,originY,region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {metro2Stops,installSilverMetro2Entrance} from '../../../site/city2d-corridors.js';
import {apricotBus,silverRightBus,compilePhysicalBus} from '../../../site/city2d-physical-bus.js';
import {blocker} from '../../../site/city2d-geometry.js';
import {lines,stops} from '../../../site/city2d-transit.js';
import {findFootPath} from '../../../site/city2d-journey-guide.js';
import {pedestrianRoadPlace} from '../../../site/city2d-streets.js';
import {expectRevision,routeMetres} from '../../../site/city2d-map-contract.js';
import {bindRebuildBus,originalTransitPlatform,originalTerminal} from '../../../site/city2d-rebuild-transit.js';
import {federalAvenueBus} from '../../../site/city2d-federal-bus.js';
import {northeastCivicBusSpecs} from '../../../site/city2d-northeast-civic-bus-specs.js';
import {southwestCityBusSpecs} from '../../../site/city2d-city-bus-southwest.js';
import {southCityBusSpecs} from '../../../site/city2d-city-bus-south.js';
import {westCityBusSpecs} from '../../../site/city2d-city-bus-west.js';
import {districtBusNetwork,districtSpokes,regionalGapCityBusSpecs} from '../../../site/city2d-city-bus-regional-gap.js';
import {linkDistrict} from '../../../site/city2d-interlined-bus.js';
import {regionalFirstRelease,regionalSeparatedRelease,interlineDistricts} from '../../../site/city2d-regional-bus.js';

function clear(a,b,open) {
  const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])));
  for (let i=0;i<=n;i++)
    if (!open(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n)) return false;
  return true;
}

export function protectedTransitSources(pin) {
  const world=expand(region(simulate(0)),0,()=>{});
  const ground=(x,y)=>!blocker('street',x,y,world,true);
  if (!installSilverMetro2Entrance(world,stops.get(metro2Stops[0]),ground))
    throw Error('missing original metro entrance');
  const terminal=(id,expected)=>{
    expectRevision(pin,expected);
    return originalTerminal(world,id);
  };
  const platform=(s,expected)=>{
    expectRevision(pin,expected);
    return originalTransitPlatform(world,s);
  };
  const buses=[silverRightBus,apricotBus].map(spec=>{
    const route=compilePhysicalBus(world,spec);
    const source=bindRebuildBus({pin,route,clearDoor:(a,b)=>clear(a,b,ground)});
    if (!source) throw Error('unverified physical bus');
    return source;
  });
  // Bounded fixture for walking in protected original blocks. This fixture
  // cannot substitute for a rebuilt district's street graph.
  function walk(from,to,expected) {
    expectRevision(pin,expected);
    const place=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
    const passable=(x,y)=>ground(x,y) && (place(x,y)!=='road' ||
      [[-6,0],[6,0],[0,6],[0,-6]].some(([a,b])=>place(x+a,y+b)==='zebra'));
    const edgePassable=(x,y,u,v)=>clear([x,y],[u,v],passable);
    if (!passable(...from)||!passable(...to)) return null;
    const path=findFootPath(from,to,{width:world.w,maxNodes:8000,cell:10,passable,edgePassable});
    if (!path?.length) return null;
    const points=[from,...path,to].filter(([x,y],i,p)=>!i||x!==p[i-1][0]||y!==p[i-1][1]);
    if (!points.every((p,i)=>!i||clear(points[i-1],p,passable))) return null;
    // These original blocks have no v1 local segment IDs.
    return {points,distanceM:routeMetres(points),streets:[]};
  }
  return {world,terminal,platform,walk,buses};
}

// Reuse the original regional opening, including its coupled circuits.
// Registry lookups are made against a private copy of the public directory.
export function originalRegionalOpening() {
  const local=new Map(stops);
  const fixed=regionalFirstRelease([federalAvenueBus,...northeastCivicBusSpecs,...southwestCityBusSpecs,
    ...southCityBusSpecs,...westCityBusSpecs,...regionalGapCityBusSpecs],local);
  const existing=regionalSeparatedRelease(fixed,local);
  const pending=districtBusNetwork(lines,local,width,originY);
  const opened=regionalSeparatedRelease({primary:existing.primary,pending},local);
  const spaced=interlineDistricts(opened,districtSpokes(lines,local,width,originY));
  const parallel=interlineDistricts({primary:spaced.primary,pending:[]},spaced.pending,true);
  return interlineDistricts(parallel,districtSpokes(lines,local,width,originY,true),true).primary.map(linkDistrict);
}
