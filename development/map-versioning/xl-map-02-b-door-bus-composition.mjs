// Existing street-door / authored local bus geometry composite. No service,
// actor, fare, seat, entry, dynamic traffic or formal arrival authorization.
import {createHash} from 'node:crypto';
import {mapCities} from '../../site/city2d-cities.js';
import {territories} from '../../site/city2d-territories.js';
import {width,originY} from '../../site/city2d-region.js';
import {pixelsPerKm,metre,blockCoords} from '../../site/city2d-grid.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {physicalBusWork,surveyBusBerth} from '../../site/city2d-physical-bus.js';
import {readCityBusSourceSpecs} from './xl-map-02-b-transit-transfer.mjs';
import {existingStationFootways} from './xl-map-02-b-transit-footway.mjs';
const sha=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const eq=(a,b)=>{try{return a!==undefined&&b!==undefined&&hash(a)===hash(b)}catch{return false}};
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&a[0]===b[0]&&a[1]===b[1];
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const district=p=>districtAtKm(p.map(v=>v/pixelsPerKm));
const cityByDistrict=new Map(territories.filter(t=>t.tier==='district').map(t=>[t.id,t.parentId]));
const category=x=>['residential','education','healthcare','retail','office','civic','industrial','transport'].includes(x)?x:'other';
const fixedPoint=p=>({type:'Point',frame:'world-units',coordinates:p});
export function routeSourceDigest(spec){return hash([spec.key,spec.name,spec.mode,spec.stops,spec.bounds,spec.turns,spec.corridor??null]);}
function originalSources(world,spec){
 return spec.stops.map(s=>{
  const tile=world.at(s.i*width+300,originY(s.j)+200),id='stop'+tile?.key,marker=tile?.stops?.[id],berth=surveyBusBerth(world,s);
  if(!tile||!berth||marker?.[2]!=='公交站'||marker?.[3]!=='查看公交站牌'||!point(marker.slice(0,2))||world.at(berth.footX,berth.footY)?.key!==tile.key||cityByDistrict.get(district(marker.slice(0,2)))!==mapCities[s.city]?.id)return null;
  const doors=(tile.lots??[]).filter(l=>l.use&&point(tile.stops?.[l.plotId]?.slice(0,2))).map(l=>({id:l.plotId,point:tile.stops[l.plotId].slice(0,2),tileKey:tile.key,use:l.use})).filter(d=>world.at(...d.point)?.key===tile.key&&cityByDistrict.get(district(d.point))===mapCities[s.city]?.id&&!blocker('street',...d.point,world,true)&&pedestrianRoadPlace(tile,...d.point)!=='road').map(d=>({...d,districtId:district(d.point)})).sort((a,b)=>dist(a.point,[berth.footX,berth.footY])-dist(b.point,[berth.footX,berth.footY])||a.id.localeCompare(b.id));
  return {name:s.name,id,marker:marker.slice(0,2),districtId:district(marker.slice(0,2)),tileKey:tile.key,point:[berth.footX,berth.footY],vehiclePoint:[berth.x,berth.y],vehicleDoor:[berth.doorX,berth.doorY],heading:berth.angle,surveyedCurbId:s.busCurb?.id??null,doors};
 });
}
export function scanLocalBusSourceSamples(world,{maxRoutesPerCity=2}={}){
 if(!Number.isSafeInteger(maxRoutesPerCity)||maxRoutesPerCity<1||maxRoutesPerCity>4)throw RangeError('bounded local route sample required');
 return mapCities.map((c,city)=>{
  const specs=readCityBusSourceSpecs(city).sort((a,b)=>Math.abs(a.stops[0].i-a.stops[1].i)+Math.abs(a.stops[0].j-a.stops[1].j)-Math.abs(b.stops[0].i-b.stops[1].i)-Math.abs(b.stops[0].j-b.stops[1].j)||a.key.localeCompare(b.key));
  const records=specs.slice(0,maxRoutesPerCity).map(spec=>({routeKey:spec.key,routeSourceDigest:routeSourceDigest(spec),stations:originalSources(world,spec)}));
  return {city,cityId:c.id,stateId:c.parentId,availableSourceSpecs:specs.length,samples:records};
 });
}
// Source catalogue over actual public markers from the exact original map.
// This does not claim C/D building identity, rights, occupancy or route operation.
export function localBusDoorSourceCatalogue(rows,{sourceRevision,sourceCommit=sourceRevision}={}){
 if(!Array.isArray(rows)||rows.length!==63||!sourceRevision||!sourceCommit)throw Error('national source sample required');
 const records=new Map();
 for(const row of rows)for(const sample of row.samples)for(const station of sample.stations){
  if(!station)continue;
  const list=[{id:station.id,kind:'bus-stop',category:'bus',districtIds:[station.districtId],geometry:fixedPoint(station.marker),districtCoverage:'mapped-district',evidenceStatus:'source-map-marker'},...station.doors.map(d=>({id:d.id,kind:'public-entrance',category:category(d.use),districtIds:[d.districtId],geometry:fixedPoint(d.point),districtCoverage:'mapped-district',evidenceStatus:'source-map-marker'}))];
  for(const r of list){const key=r.kind+'\0'+r.id;if(records.has(key)&&!eq(records.get(key),r))throw Error('ambiguous original route endpoint');records.set(key,r);}
 }
 return {owner:'B-local-bus-source',scope:'existing-original-local-bus-endpoint-markers-and-doors',sourceCommit,sourceRevision,records:[...records.values()]};
}
function sweep(a,b,visit){const n=Math.max(1,Math.ceil(dist(a,b)));for(let i=0;i<=n;i++)if(!visit(a.map((v,k)=>v+(b[k]-v)*i/n)))return false;return true;}
function walk(world,station,door,cityId,maxNodes,allowAdjacent=false,corridorKeys=null,maxAprons=8){
 const stationTile=world.at(...station.point),doorTile=world.at(...door.point),keys=new Set(corridorKeys??[station.tileKey]);
 if(corridorKeys){if(!keys.has(stationTile?.key)||!keys.has(doorTile?.key))return null;}
 else if(doorTile?.key!==stationTile?.key){if(!allowAdjacent||!stationTile||!doorTile||!(Math.abs(stationTile.x-doorTile.x)===width&&stationTile.y===doorTile.y||stationTile.x===doorTile.x&&[560,720,880].includes(Math.abs(stationTile.y-doorTile.y))))return null;keys.add(doorTile.key);}
 const candidates=existingStationFootways(world,station,cityId,door.point).sort((a,b)=>Number(a.roadSamples>0)-Number(b.roadSamples>0)||dist(a.point,door.point)-dist(b.point,door.point));
 const seen=new Set(),groundCache=new Map(),costCache=new Map();let attempts=0;
 // Same original source map and door only: reuse the exact static geometric
 // point checks across multiple real apron searches, not a route or permission.
 const passable=(x,y)=>{const k=x+','+y;if(groundCache.has(k))return groundCache.get(k);const t=world.at(x,y),ok=!!(t&&keys.has(t.key)&&district([x,y])===door.districtId&&!blocker('street',x,y,world,true)&&pedestrianRoadPlace(t,x,y)!=='road');if(groundCache.size>=50000)groundCache.clear();groundCache.set(k,ok);return ok;};
 for(const a of candidates){
  const key=a.point.map(v=>Math.round(v/12)).join(',');if(seen.has(key))continue;seen.add(key);if(attempts++>=maxAprons)break;
  if(!passable(...door.point)||!passable(...a.point))continue;
  const costAt=(x,y)=>{const k=x+','+y;if(!costCache.has(k)){if(costCache.size>=50000)costCache.clear();costCache.set(k,pedestrianWalkingPenalty(world.at(x,y),x,y));}return costCache.get(k)};
  const path=findFootPath(door.point,a.point,{width:world.w,cell:8,maxNodes,passable,edgePassable:(x,y,u,v)=>sweep([x,y],[u,v],p=>passable(...p)),costAt,lazySweep:allowAdjacent||!!corridorKeys});
  if(!path?.length)continue;
  const offRoad=[door.point,...path,a.point].filter((p,i,l)=>!i||!same(p,l[i-1]));
  if(offRoad.slice(1).some((p,i)=>!sweep(offRoad[i],p,v=>passable(...v))))continue;
  if(!same(a.path[0],station.point)||!same(a.path.at(-1),a.point)||a.path.slice(1).some((p,i)=>!sweep(a.path[i],p,v=>world.at(...v)?.key===station.tileKey&&district(v)===door.districtId&&!blocker('street',...v,world,true))))continue;
  const steps=[...offRoad,...a.path.slice(0,-1).reverse()];
  return {doorId:door.id,doorPoint:door.point,stationId:station.id,stationPoint:station.point,apronKind:a.kind,apronRoadSamples:a.roadSamples,path:steps,pathDigest:hash(steps),distanceMetres:steps.slice(1).reduce((n,p,i)=>n+dist(steps[i],p),0)/metre,formalArrival:false,...(corridorKeys?{originalOffRoadPath:offRoad,originalApronPath:a.path}:{} )};
 }
 return null;
}
// Existing public source station marker (not an assumed vehicle berth).
// Intercity bus signs and rail terminal gates remain distinct actual IDs.
export function proveOriginalDoorToMappedStation(world,{station,door,cityId,maxNodes=1600,allowAdjacent=true}={}){
 if(!station||!door||!point(station.point)||!point(door.point)||!Number.isSafeInteger(maxNodes)||maxNodes<1||maxNodes>5000)return null;
 const a=world.at(...station.point),b=world.at(...door.point),m=a?.stops?.[station.id];
 const bus=station.id==='stop'+a?.key&&m?.[2]==='公交站'&&m?.[3]==='查看公交站牌',rail=station.id==='metro-'+a?.key&&['进入高铁候车厅','进入铁路候车厅'].includes(m?.[3]),air=station.id==='metro-'+a?.key&&m?.[3]==='进入航站楼';
 if(!a||!b||a.key!==station.tileKey||b.key!==door.tileKey||(!bus&&!rail&&!air)||!same(m.slice(0,2),station.point)||!b.lots?.some(l=>l.plotId===door.id&&l.use)||!same(b.stops?.[door.id]?.slice(0,2),door.point)||district(station.point)!==door.districtId||cityByDistrict.get(door.districtId)!==cityId)return null;
 const r=walk(world,station,door,cityId,maxNodes,allowAdjacent);
 return r?{...r,sourceStationKind:bus?'original-mapped-bus-stop-marker':air?'original-mapped-airport-terminal-gate':'original-mapped-rail-terminal-gate',stationMarkerOnly:true,boardingBerthVerified:false,indoorAdmission:null,actualAccessPermission:null}:null;
}
// New bounded multi-block ground source proof. All corridor tile keys must
// identify actual original mapped cardinal-connected blocks. The same native
// original foot planner/apron and independent unit sweeps are used; arbitrary
// caller points, diagonal jumps or unmarked-road fallback are never accepted.
export function proveOriginalDoorToMappedStationAcrossBlocks(world,{station,door,cityId,corridorTileKeys,corridorTileFrames=null,maxNodes=5000,maxAprons=3}={}){
 if(!station||!door||!point(station.point)||!point(door.point)||!Number.isSafeInteger(maxNodes)||maxNodes<1||maxNodes>5000||!Number.isSafeInteger(maxAprons)||maxAprons<1||maxAprons>8||!Array.isArray(corridorTileKeys)||corridorTileKeys.length<1||corridorTileKeys.length>9||new Set(corridorTileKeys).size!==corridorTileKeys.length||corridorTileKeys.some(k=>!Number.isSafeInteger(k)))return null;
 const a=world.at(...station.point),b=world.at(...door.point),m=a?.stops?.[station.id],bus=station.id==='stop'+a?.key&&m?.[2]==='公交站'&&m?.[3]==='查看公交站牌';
 if(!a||!b||a.key!==station.tileKey||b.key!==door.tileKey||!bus||!same(m.slice(0,2),station.point)||!b.lots?.some(l=>l.plotId===door.id&&l.use)||!same(b.stops?.[door.id]?.slice(0,2),door.point)||district(station.point)!==door.districtId||cityByDistrict.get(door.districtId)!==cityId||same(door.point,station.point))return null;
 if(corridorTileFrames!==null&&(!Array.isArray(corridorTileFrames)||corridorTileFrames.length!==corridorTileKeys.length))return null;
 const tiles=corridorTileKeys.map((k,i)=>{const c=corridorTileFrames?.[i]??blockCoords(k);
  if(!c||!Number.isSafeInteger(c.i)||!Number.isSafeInteger(c.j)||corridorTileFrames&&c.tileKey!==k)return null;
  return world.at(c.i*width+300,originY(c.j)+200);});
 if(tiles.some((t,i)=>t?.key!==corridorTileKeys[i])||!corridorTileKeys.includes(a.key)||!corridorTileKeys.includes(b.key))return null;
 const adjacent=(x,y)=>Math.abs(x.x-y.x)===width&&x.y===y.y||x.x===y.x&&[560,720,880].includes(Math.abs(x.y-y.y)),seen=new Set([a.key]);
 for(let old=-1;old!==seen.size;){old=seen.size;for(const x of tiles.filter(t=>seen.has(t.key)))for(const y of tiles)if(adjacent(x,y))seen.add(y.key)}
 if(seen.size!==tiles.length)return null;
 const r=walk(world,station,door,cityId,maxNodes,true,corridorTileKeys,maxAprons);
 if(!r||!r.originalOffRoadPath?.length||r.distanceMetres<=0)return null;
 let offRoadSamples=0,zebraSamples=0;const tileTrace=[];
 for(let i=1;i<r.originalOffRoadPath.length;i++)if(!sweep(r.originalOffRoadPath[i-1],r.originalOffRoadPath[i],p=>{const t=world.at(...p);if(!t)return false;const place=pedestrianRoadPlace(t,...p);if(!corridorTileKeys.includes(t.key)||district(p)!==door.districtId||blocker('street',...p,world,true)||place==='road')return false;offRoadSamples++;if(place==='zebra')zebraSamples++;if(tileTrace.at(-1)!==t.key)tileTrace.push(t.key);return true}))return null;
 if(tileTrace[0]!==b.key||tileTrace.at(-1)!==a.key)return null;
 return {...r,sourceStationKind:'original-mapped-bus-stop-marker',stationMarkerOnly:true,boardingBerthVerified:false,indoorAdmission:null,actualAccessPermission:null,corridorSourceOnly:true,originalCorridorTileKeys:corridorTileKeys,sourceTileTrace:tileTrace,originalOffRoadSamples:offRoadSamples,markedZebraSamples:zebraSamples,originalOffRoadUnmarkedRoadSamples:0};
}
export function createDoorBusComposition(world,{index,registry,registryPin,expectedBaseDigest,readCurrentPins,maxCompilerWork=30000,maxNodes=1600,maxCachedRoutes=32}={}){
 if(index?.shards?.length!==296||!registry?.summary(registryPin)||registryPin.revision!==index.pin.sourceRevision||registryPin.manifestDigest!==index.pin.manifestDigest||!sha(expectedBaseDigest)||typeof readCurrentPins!=='function'||!Number.isSafeInteger(maxCompilerWork)||maxCompilerWork<1||maxCompilerWork>80000||!Number.isSafeInteger(maxNodes)||maxNodes<1||maxNodes>5000||!Number.isSafeInteger(maxCachedRoutes)||maxCachedRoutes<1||maxCachedRoutes>64)throw Error('exact A source/base pins and bounded work required');
 const shards=new Map(index.shards.map(s=>[s.districtId,s])),sourcePin={...index.pin},compiledCache=new Map();
 const failure=(reason,partial={})=>({status:'unverified',reason,...partial,recommendationEligible:false,formalArrival:false,boardingPermission:null,operatingTransit:null,seat:null,fares:null,actualDuration:null});
 function frame(q){try{const p=readCurrentPins();return q?.expectedBaseDigest===expectedBaseDigest&&p.baseDigest===expectedBaseDigest&&p.registryPin.registryDigest===registryPin.registryDigest&&eq(p.index.pin,sourcePin)?p:null}catch{return null}}
 function current(q){return !!frame(q)}
 function read(id,kind,expected){return sha(expected)?registry.readObject({...registryPin,id,kind,expectedRecordDigest:expected}):null;}
 function prove(q){
  if(!current(q)||q.registryDigest!==registryPin.registryDigest||!Number.isSafeInteger(q.city)||!mapCities[q.city]||![0,1].includes(q.direction)||!sha(q.routeSourceDigest))return failure('candidate-base-or-source-pin-unverified');
  const spec=readCityBusSourceSpecs(q.city).find(s=>s.key===q.routeKey);
  if(!spec||routeSourceDigest(spec)!==q.routeSourceDigest)return failure('original-bus-source-unverified');
  const station=originalSources(world,spec),from=station[q.direction],to=station[1-q.direction];
  if(!from||!to||from.id===to.id||q.from?.stationId!==from.id||q.to?.stationId!==to.id)return failure('original-station-unverified');
  const ends=[{q:q.from,station:from},{q:q.to,station:to}];
  for(const e of ends){
   const d=e.station.doors.find(d=>d.id===e.q.doorId),a=read(e.station.id,'bus-stop',e.q.stationRecordDigest),b=read(e.q.doorId,'public-entrance',e.q.doorRecordDigest);
   if(!d||a?.status!=='source-record'||b?.status!=='source-record'||!same(a.geometry.coordinates,e.station.marker)||!same(b.geometry.coordinates,d.point)||!a.districtIds.includes(e.station.districtId)||!b.districtIds.includes(d.districtId)||d.districtId!==e.station.districtId)return failure('original-door-or-station-registry-pin-unverified');
   e.door=d;
  }
  const first=walk(world,from,ends[0].door,mapCities[q.city].id,maxNodes),last=walk(world,to,ends[1].door,mapCities[q.city].id,maxNodes);
  if(!first||!last)return failure('door-to-original-apron-path-unverified',{originWalkVerified:!!first,destinationWalkVerified:!!last,sourceRouteKey:spec.key});
  const cacheKey=spec.key+'\0'+q.routeSourceDigest;
  if(!compiledCache.has(cacheKey)){
   const work=physicalBusWork(world,spec);let n=0,r=work.next();while(!r.done&&n++<maxCompilerWork)r=work.next();if(!r.done)work.return();while(compiledCache.size>=maxCachedRoutes)compiledCache.delete(compiledCache.keys().next().value);compiledCache.set(cacheKey,r.done?r.value:null);
  }
  const compiled=compiledCache.get(cacheKey),leg=compiled?.legs?.[q.direction];
  if(!leg?.poses?.length||!same([compiled.stations[q.direction].footX,compiled.stations[q.direction].footY],from.point)||!same([compiled.stations[1-q.direction].footX,compiled.stations[1-q.direction].footY],to.point)||dist([leg.poses[0].x,leg.poses[0].y],from.vehiclePoint)>.01||dist([leg.poses.at(-1).x,leg.poses.at(-1).y],to.vehiclePoint)>.01)return failure('original-compiled-static-hull-unverified',{originWalkVerified:true,destinationWalkVerified:true,sourceRouteKey:spec.key});
  // Original compiler verifies every vehicle pose and intermediate hull.
  // Collect all observed district dependencies (including segment midpoint).
  const trace=[];for(const [i,v] of leg.poses.entries()){
   const prev=leg.poses[i-1],points=[...(prev?[[(prev.x+v.x)/2,(prev.y+v.y)/2]]:[]),[v.x,v.y]];
   for(const p of points){const id=district(p);if(!shards.has(id)||cityByDistrict.get(id)!==mapCities[q.city].id)return failure('original-route-admin-scope-unverified',{originWalkVerified:true,destinationWalkVerified:true,staticBusHullVerified:true,sourceRouteKey:spec.key});if(trace.at(-1)!==id)trace.push(id);}
  }
  const allDistricts=[...new Set([ends[0].door.districtId,...trace,ends[1].door.districtId])].sort(),pins=allDistricts.map(id=>({districtId:id,shardDigest:shards.get(id).digest}));
  const transitions=[];for(let i=1;i<trace.length;i++){const a=trace[i-1],b=trace[i],id=JSON.stringify([a,b].sort()),x=shards.get(a).seamDependencies?.find(s=>s.seamId===id),y=shards.get(b).seamDependencies?.find(s=>s.seamId===id);if(!x||!y||x.revision!==y.revision)return failure('original-route-shared-boundary-pin-unverified',{originWalkVerified:true,destinationWalkVerified:true,staticBusHullVerified:true,sourceRouteKey:spec.key});transitions.push({seamId:id,revision:x.revision,exactCrossingVerified:false});}
  const now=frame(q);if(!now||pins.some(p=>now.index.shards.find(s=>s.districtId===p.districtId)?.digest!==p.shardDigest))return failure('original-route-local-pin-changed');
  const geometryDigest=hash(leg.poses.map(p=>[p.x,p.y,p.angle]));
  const body={status:first.apronRoadSamples||last.apronRoadSamples||transitions.length?'static-composite-review-required':'static-composite-geometry-only',reason:first.apronRoadSamples||last.apronRoadSamples?'original-road-lip-dynamic-review-required':transitions.length?'shared-boundary-exact-crossing-unverified':null,sourceRouteKey:spec.key,routeSourceDigest:q.routeSourceDigest,sourcePin,registryDigest:registryPin.registryDigest,candidateBaseDigest:expectedBaseDigest,shardPins:pins,transitions,
   originWalk:first,transport:{sourceRouteKey:spec.key,from:{stationId:from.id,sourceBerth:from.point,sourceMarker:from.marker,vehiclePoint:from.vehiclePoint,vehicleDoor:from.vehicleDoor,surveyedCurbId:from.surveyedCurbId},to:{stationId:to.id,sourceBerth:to.point,sourceMarker:to.marker,vehiclePoint:to.vehiclePoint,vehicleDoor:to.vehicleDoor,surveyedCurbId:to.surveyedCurbId},geometryDigest,poseCount:leg.poses.length,staticHullVerified:true,boardingAndAlightingGapVerified:false,distanceMetres:leg.length/metre},destinationWalk:{...last,path:[...last.path].reverse(),pathDigest:hash([...last.path].reverse())},recommendationEligible:false,formalArrival:false,boardingPermission:null,operatingTransit:null,seat:null,fares:null,actualDuration:null};
  return {...body,compositeDigest:hash(body)};
 }
 return Object.freeze({prove});
}

export function summarizeDoorBusDistrictEvidence(index,results){
 if(index?.shards?.length!==296||!Array.isArray(results))throw Error('national district index required');
 const groups=new Map(index.shards.map(s=>[s.districtId,[]]));
 for(const r of results){if(!r?.compositeDigest)continue;for(const p of r.shardPins??[]){const target=groups.get(p.districtId);if(!target||index.shards.find(s=>s.districtId===p.districtId)?.digest!==p.shardDigest)throw Error('stale original route district pin');target.push({sourceRouteKey:r.sourceRouteKey,compositeDigest:r.compositeDigest,status:r.status,originDoorId:r.originWalk.doorId,destinationDoorId:r.destinationWalk.doorId});}}
 return [...groups].map(([districtId,samples])=>({districtId,status:samples.length?'original-static-composite-sample-only':'original-door-bus-composite-unverified',samples,completeDistrictCoverage:false,formalArrival:false,recommendationEligible:false}));
}
