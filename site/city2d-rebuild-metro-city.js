// Public entrances in existing measured lobbies. The only surface travel is
// through the street door, public ground-floor aisle and the elevator. Never
// grant access to a private floor or reassign a bay to reach a platform.
import {metre} from './city2d-grid.js';
import {fromFloor} from './city2d-rebuild-block.js';
import {floorClear} from './city2d-rebuild-physics.js';
import {serviceFloor} from './city2d-rebuild-services.js';
import {routeMetres,verifyLot} from './city2d-map-contract.js';

const publicTypes=new Set(['office','clinic','hospital-outpatient-and-ward','public-reception',
  'multi-tenant-shopping-centre','civic','culture','public-library','shop','postal-service',
  'finance-service','municipal-service','produce-market-agricultural-service','bus-terminal']);

// Amenities retain their programme. Neither a residence nor a restricted
// work floor can become an entrance just because it is close to a line.
export function cityLobbyEligible(lot){
  return lot?.spec?.kind==='service'&&lot.spec.levels>1&&publicTypes.has(lot.spec.type)&&
    !lot.source?.terminalMode&&!lot.source?.officeCode&&!lot.spec.cityHall;
}

const cabins=new WeakMap();
function cabin(spec){
  if(cabins.has(spec))return cabins.get(spec);
  const floor=serviceFloor(spec,1),lift=floor.fixtures.find(f=>f.kind==='lift');
  if(!lift)return null;
  const [x,y,w,h]=lift.rect,centre=[x+w/2,y+h/2];
  const local=[floor.entry,floor.corridor,[centre[0],floor.corridor[1]],[centre[0],y+h+12]];
  if(!local.every((q,i)=>!i||floorClear(spec,floor,local[i-1],q)))return null;
  const opened={...floor,fixtures:floor.fixtures.filter(f=>f!==lift)};
  if(!floorClear(spec,opened,local.at(-1),centre))return null;
  const row={local:[...local,centre],corners:[[x,y],[x+w,y+h]]};
  cabins.set(spec,row);
  return row;
}

export function cityLobby(lot){
  return cityLobbyEligible(lot)?serviceLift(lot):null;
}

// Geometry only. The caller checks the original terminal or public-lobby
// register before using a service lift as a transfer entrance.
export function serviceLift(lot){
  const fixture=cabin(verifyLot(lot).spec);
  if(!fixture)return null;
  const [a,b]=fixture.corners.map(q=>fromFloor(lot,q));
  const rect=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])];
  const path=[lot.point,lot.threshold,...fixture.local.map(q=>fromFloor(lot,q))];
  return {plotId:lot.id,district:lot.district,point:lot.point,facing:lot.facing,rect,shaft:path.at(-1),path};
}

// The vertical connector ends at a gallery 6 m above rail level. A second
// lift lands on the central island 14 m along the platform from the boarding
// position. The tracks flank this island. No access leg traverses live rails.
export function cityPlatform(lot,axis,offset,depthM){
  const landing=cityLobby(verifyLot(lot));
  if(!landing||![0,1].includes(axis)||!Number.isFinite(offset)||![30,42].includes(depthM))return null;
  const {path,...gate}=landing;
  const platform=[...gate.shaft];
  platform[1-axis]=offset;
  const lift=[...platform];
  lift[axis]+=14*metre;
  const access=[...path,lift,platform];
  return {...gate,depthM,galleryDepthM:depthM-6,platform,access};
}

// Resolve a station only against this district's immutable station table,
// line, physical shaft and measured first-floor door.
export function cityEntrance(district,lineId,stationId){
  const metro=district?.metro;
  const line=metro?.lines.find(l=>l.id===lineId);
  const gate=line?.stations.find(s=>s.id===stationId);
  if(!gate?.hub)return null;
  const hub=metro.city?.stations.find(h=>h.id===gate.hub);
  if(!hub?.lines.includes(lineId)||hub.plotId!==gate.plotId||line.district!==district.district)return null;
  const lot=district.locate(hub.plotId);
  if(!lot)return null;
  const entrance=cityPlatform(lot,line.axis,line.offset,line.depthM);
  if(!entrance||routeMetres([entrance.point,hub.point,gate.point])>0)return null;
  for(const key of Object.keys(entrance))if(JSON.stringify(entrance[key])!==JSON.stringify(gate[key]))return null;
  return gate;
}
