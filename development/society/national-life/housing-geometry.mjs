// Recheck the supplied, already-realized map, never synthesize buildings
// on a caller's behalf here. A successful inspection still grants no rights.
import {blockCoords} from '../../../site/city2d-grid.js';
import {originY} from '../../../site/city2d-region.js';
import {districtAtKm} from '../../../site/city2d-district-infill-geography.js';
import {project} from '../../../site/city2d-nation.js';
import {planUrbanFamilyOrStudios,chooseExclusiveHousingGeometry,
 urbanFamilyGeometryAuthority as authority} from '../../../site/city2d-urban-family-interiors.js';
import {checkFrontage,connectedRoad} from './construction-roads.js';
import {supplyDigest} from './housing-source.mjs';

const xy=(p,a,b)=>Array.isArray(p)&&p[0]===a&&p[1]===b;
export async function inspectSupplyHome(selection,map,homeId){
 const u=selection.resolve(homeId);
 if(!u||!map?.at)return null;
 const n=Number(u.door.slice(5)),key=Math.floor(n/4),slot=n%4;
 const {i,j}=blockCoords(key);
 const tile=map.at(i*840+420,originY(j)+220),lot=tile?.lots?.[slot];
 if(!lot||tile.key!==key||tile.water||tile.lake||tile.roadWorks||tile.network||
    lot.plotId!==u.door||lot.use!=='residential'||lot.site||lot.closed||lot.firm!=null||lot.branch!=null||
    lot.city!==u.city||lot.facing!==u.facing||lot.levels!==u.levels)return null;
 const links=tile.initialHousing?.filter(r=>r.slot===slot);
 const route=links?.[0],stop=tile.stops?.[u.door],road=tile.initialRoad;
 if(links?.length!==1||!stop||!Array.isArray(route.path)||route.path.length<2||
    !route.path.every(p=>p.length===2&&p.every(Number.isFinite))||route.face!==u.facing||
    !checkFrontage(tile,route)||districtAtKm(project(stop[0],stop[1]))!==u.district||
    !road||![1,-1].includes(road.link)||!xy(road.from,tile.x+420,tile.y+440)||
    !xy(road.to,tile.x+420+840*road.link,tile.y+440)||connectedRoad(tile,map)!==road.link)return null;
 const options=planUrbanFamilyOrStudios(map,tile,lot,u.floor,authority);
 if(!options||options.exclusiveGroup!==u.floorKey||options.floor!==u.floor||options.door!==u.door)return null;
 const chosen=chooseExclusiveHousingGeometry(options,{exclusiveGroup:u.floorKey,kind:u.layoutKind,beds:u.beds},authority);
 if(!chosen||chosen.householdBedCapacity!==u.beds)return null;
 const whole=u.layoutKind==='whole-floor-family';
 if(whole?chosen.homeId!==homeId||!chosen.consumesAllRoomKeys:
   chosen.unitCount!==2||chosen.roomKeys?.[u.slot-1]!==homeId||!chosen.consumesWholeFloorAlternative)return null;
 const front=stop.slice(0,2),path=route.path.map(([x,y])=>[x+tile.x,y+tile.y]);
 const curb=[route.curb[0]+tile.x,route.curb[1]+tile.y],junction=road.to.slice(0,2);
 // Serialize geometry only, without occupants, market intent or pricing.
 const layoutSha=await supplyDigest(['national-floor-v1',u.floorKey,chosen]);
 const geometrySha=await supplyDigest(['national-frontage-v1',u.city,u.district,u.settlementId,
   u.homeId,u.layoutKind,u.beds,u.levels,u.facing,front,path,curb,junction,layoutSha]);
 return {...u,front,path,curb,junction,geometryChecked:true,layoutSha,geometrySha,
   supportedByFloorReader:whole};
}
