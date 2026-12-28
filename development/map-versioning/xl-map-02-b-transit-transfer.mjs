// Existing surveyed bus-spec curb to original mapped metro entrance, source
// inventory only. No vehicle is instantiated and no route/line is created.
import {capitals,mapCities} from '../../site/city2d-cities.js';
import {wards} from '../../site/city2d-atlas.js';
import {stops,lines} from '../../site/city2d-transit.js';
import {federalAvenueBus} from '../../site/city2d-federal-bus.js';
import {northeastCivicBusSpecs} from '../../site/city2d-northeast-civic-bus-specs.js';
import {southwestCityBusSpecs} from '../../site/city2d-city-bus-southwest.js';
import {southCityBusSpecs} from '../../site/city2d-city-bus-south.js';
import {westCityBusSpecs} from '../../site/city2d-city-bus-west.js';
import {regionalGapCityBusSpecs} from '../../site/city2d-city-bus-regional-gap.js';
import {certifiedCityBusSpecs} from '../../site/city2d-city-bus-certified.js';
import {registerRegionalStops} from '../../site/city2d-regional-bus.js';
import {surveyBusBerth} from '../../site/city2d-physical-bus.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {width,originY} from '../../site/city2d-region.js';
import {territories} from '../../site/city2d-territories.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm,metre} from '../../site/city2d-grid.js';

const fixedSpecs=[federalAvenueBus,...northeastCivicBusSpecs,...southwestCityBusSpecs,...southCityBusSpecs,...westCityBusSpecs,...regionalGapCityBusSpecs,...certifiedCityBusSpecs];
const lookup=(world,q)=>world.at(q.i*width+300,originY(q.j)+200);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const same=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
const cityByDistrict=new Map(territories.filter(t=>t.tier==='district').map(t=>[t.id,t.parentId]));
const cityAt=p=>cityByDistrict.get(districtAtKm(p.map(v=>v/pixelsPerKm)));
const failed=reason=>({status:'unverified',reason,path:null,formalArrival:false,busOperation:null,metroOperation:null,boardingPermission:null,fares:null});
function candidateSources(city){
  const known=new Map(stops);
  registerRegionalStops(known,fixedSpecs); // private copy; original catalogue is untouched
  const bus=[];
  for(const spec of fixedSpecs)for(const station of spec.stops){
    const source=known.get(station.name);
    if(station.city===city&&source?.i===station.i&&source?.j===station.j)bus.push({spec,station});
  }
  const metro=[capitals[city],...wards.filter(q=>q.city===city)].filter(q=>{
    const source=known.get(q.name);
    return source?.i===q.i&&source?.j===q.j&&lines.some(l=>l.mode==='地铁'&&l.path.includes(q.name));
  });
  return {bus,metro};
}
// Existing owner specs only; each endpoint must match the same registered
// stop catalogue. Local bus composition consumes this rather than another
// generated route directory.
export function readCityBusSourceSpecs(city){
 if(!Number.isSafeInteger(city)||!mapCities[city])return [];
 const {bus}=candidateSources(city),groups=new Map();
 for(const {spec,station} of bus){const row=groups.get(spec.key)??{spec,stations:new Set()};if(row.spec!==spec)throw Error('ambiguous original route key');row.stations.add(station);groups.set(spec.key,row);}
 return [...groups.values()].filter(({spec,stations})=>spec.stops.length===2&&spec.stops.every(s=>stations.has(s))).map(({spec})=>spec);
}
export function readTransferEndpoints(world,city,routeKey,stopName,metroName){
  if(!Number.isSafeInteger(city)||!mapCities[city])return null;
  const {bus,metro}=candidateSources(city);
  const m=metro.find(q=>q.name===metroName),entry=bus.find(q=>q.spec.key===routeKey&&q.station.name===stopName);
  if(!m||!entry)return null;
  const s=entry.station,a=lookup(world,s),b=lookup(world,m),gateId='metro-'+b?.key,gate=b?.stops?.[gateId];
  if(!a||!b||b.subway?.name!==m.name||b.subway?.city!==city||!Array.isArray(gate)||gate[2]!==m.name+'地铁站'||gate[3]!=='进站乘地铁')return null;
  const berth=surveyBusBerth(world,s);
  if(!berth)return null;
  const from=[berth.footX,berth.footY],to=gate.slice(0,2);
  if(!point(from)||!point(to)||world.at(...from)?.key!==a.key||world.at(...to)?.key!==b.key||
    cityAt(from)!==mapCities[city].id||cityAt(to)!==mapCities[city].id)return null;
  return {cityId:mapCities[city].id,bus:{routeKey,name:s.name,city,i:s.i,j:s.j,point:from,tileKey:a.key,
      surveyedCurbId:s.busCurb?.id??null,vehicleDoor:[berth.doorX,berth.doorY],heading:berth.d},metro:{name:m.name,i:m.i,j:m.j,id:gateId,point:to,tileKey:b.key}};
}
export function proveStaticTransfer(world,{city,routeKey,stopName,metroName,maxNodes=3500}){
  if(!Number.isSafeInteger(maxNodes)||maxNodes<1||maxNodes>5000)throw new RangeError('transfer budget');
  const ends=readTransferEndpoints(world,city,routeKey,stopName,metroName);
  if(!ends)return failed('original-station-or-berth-unverified');
  return transferPath(world,ends,ends.bus.point,ends.metro.point,maxNodes,true);
}
// A footway-to-footway candidate does not stand in for either real stop.
// Both points must stay on the exact original stop blocks and be nearby.
export function proveTransferFootways(world,{city,routeKey,stopName,metroName,from,to,maxNodes=3500}){
  if(!Number.isSafeInteger(maxNodes)||maxNodes<1||maxNodes>5000)throw new RangeError('transfer budget');
  const ends=readTransferEndpoints(world,city,routeKey,stopName,metroName);
  if(!ends||!point(from)||!point(to)||world.at(...from)?.key!==ends.bus.tileKey||world.at(...to)?.key!==ends.metro.tileKey||
     Math.hypot(from[0]-ends.bus.point[0],from[1]-ends.bus.point[1])>192||Math.hypot(to[0]-ends.metro.point[0],to[1]-ends.metro.point[1])>192)
    return failed('original-footway-scope-unverified');
  const proof=transferPath(world,ends,from,to,maxNodes,false,8);
  return proof.status==='static-transfer-walking'?{...proof,status:'static-between-footways-only'}:proof;
}
function transferPath(world,ends,from,to,maxNodes,allowRoadFallback,cell=12){
  const {bus,metro,cityId}=ends;
  if(Math.abs(bus.i-metro.i)+Math.abs(bus.j-metro.j)>2)return failed('bounded-neighborhood-exceeded');
  const keys=new Set();
  for(let i=Math.min(bus.i,metro.i);i<=Math.max(bus.i,metro.i);i++)for(let j=Math.min(bus.j,metro.j);j<=Math.max(bus.j,metro.j);j++){
    const tile=lookup(world,{i,j});if(tile)keys.add(tile.key);
  }
  function sweep(a,b,visit){
    const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));
    for(let i=0;i<=n;i++)if(!visit(a.map((v,k)=>v+(b[k]-v)*i/n)))return false;
    return true;
  }
  function attempt(allowRoad){
    const cache=new Map();
    const passable=(x,y)=>{
      const key=x+','+y;
      if(!cache.has(key)){const t=world.at(x,y);cache.set(key,!!(t&&keys.has(t.key)&&!blocker('street',x,y,world,true)&&(allowRoad||pedestrianRoadPlace(t,x,y)!=='road')))}
      return cache.get(key);
    };
    if(!passable(...from)||!passable(...to))return failed('entrance-ground-unverified');
    const edgePassable=(x,y,u,v)=>sweep([x,y],[u,v],p=>passable(...p));
    const guide=findFootPath(from,to,{width:world.w,cell,maxNodes,passable,edgePassable,costAt:(x,y)=>Math.max(0,pedestrianWalkingPenalty(world.at(x,y),x,y)||0)});
    if(!guide?.length)return failed('bounded-path-unverified');
    const path=[from,...guide,to].filter((p,i,a)=>!i||!same(p,a[i-1])),tileTrace=[];
    let roadSamples=0,length=0;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      if(!sweep(a,b,p=>{
        if(!passable(...p)||cityAt(p)!==cityId)return false;
        const t=world.at(...p);
        if(tileTrace.at(-1)!==t.key)tileTrace.push(t.key);
        if(pedestrianRoadPlace(t,...p)==='road')roadSamples++;
        return true;
      }))return failed('swept-city-boundary-unverified');
      length+=Math.hypot(a[0]-b[0],a[1]-b[1]);
    }
    return {...ends,status:roadSamples?'static-transfer-geometry-road-review-required':'static-transfer-walking',path,tileTrace,roadSamples,distanceMetres:length/metre,
      formalArrival:false,busOperation:null,metroOperation:null,boardingPermission:null,fares:null};
  }
  const strict=attempt(false);
  return strict.status==='static-transfer-walking'||!allowRoadFallback?strict:attempt(true);
}
export function scanCityTransfers(world,{maxPairs=4,maxNodes=3500}={}){
  if(!Number.isSafeInteger(maxPairs)||maxPairs<1||maxPairs>12)throw new RangeError('transfer pair budget');
  return mapCities.map((c,city)=>{
    const {bus,metro}=candidateSources(city);
    const pairs=bus.flatMap(b=>metro.map(m=>({city,routeKey:b.spec.key,stopName:b.station.name,metroName:m.name,d:Math.abs(b.station.i-m.i)+Math.abs(b.station.j-m.j)}))).filter(p=>p.d<=2);
    pairs.sort((a,b)=>a.d-b.d||a.routeKey.localeCompare(b.routeKey)||a.stopName.localeCompare(b.stopName));
    const seen=new Set(),attempts=[];
    for(const p of pairs){
      const key=JSON.stringify([p.routeKey,p.stopName,p.metroName]);if(seen.has(key))continue;
      if(attempts.length>=maxPairs)break;seen.add(key);
      const result=proveStaticTransfer(world,{...p,maxNodes});
      attempts.push({source:p,result});
      if(result.status==='static-transfer-walking')break;
    }
    const best=attempts.find(a=>a.result.status==='static-transfer-walking')??attempts.find(a=>a.result.status==='static-transfer-geometry-road-review-required');
    return {city,cityId:c.id,stateId:c.parentId,attempts,busSpecCandidates:bus.length,mappedMetroCandidates:metro.length,...(best?{status:best.result.status,transfer:best.result}:{...failed(attempts.length?'no-proved-transfer':'no-nearby-source-pair'),transfer:null})};
  });
}
