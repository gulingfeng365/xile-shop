// Recheck the supplied, already-realized map, never synthesize buildings
// on a caller's behalf here. A successful inspection still grants no rights.
import {blockCoords,metre} from '../../../site/city2d-grid.js';
import {originY,width,height} from '../../../site/city2d-region.js';
import {districtAtKm} from '../../../site/city2d-district-infill-geography.js';
import {project} from '../../../site/city2d-nation.js';
import {planUrbanFamilyOrStudios,chooseExclusiveHousingGeometry,
 urbanFamilyGeometryAuthority as authority} from '../../../site/city2d-urban-family-interiors.js';
import {checkFrontage,connectedRoad} from './construction-roads.js';
import {supplyDigest} from './housing-source.mjs';

const xy=(p,a,b)=>Array.isArray(p)&&p[0]===a&&p[1]===b;
const point=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
const rect=(p,x,y,w,h)=>xy(p,x,y)&&p[2]===w&&p[3]===h;
// Capture the map synchronously so a catalogue can compare two reads even
// when the server reconstructs its tiles between calls.
function captureSupplyHome(selection,map,homeId){
 const u=selection.resolve(homeId);
 if(!u||!map?.at)return null;
 const n=Number(u.door.slice(5)),key=Math.floor(n/4),slot=n%4;
 const {i,j}=blockCoords(key);
 const tile=map.at(i*width+420,originY(j)+220),lot=tile?.lots?.[slot];
 if(!lot||tile.key!==key||tile.x!==i*width||tile.y!==originY(j)||tile.water||tile.lake||tile.roadWorks||tile.network||
    lot.plotId!==u.door||lot.use!=='residential'||lot.site||lot.closed||lot.firm!=null||lot.branch!=null||
    lot.city!==u.city||lot.facing!==u.facing||lot.levels!==u.levels)return null;
 const stock=lot.initialStock,floor=stock?.floors?.[u.floor-1];
 if(lot.initialResidence!==true||!stock||stock.index!==u.buildingIndex||stock.key!==key||stock.slot!==slot||
    !Array.isArray(stock.floors)||stock.floors.length!==u.levels||floor?.floor!==u.floor||
    floor.first!==u.ordinal-u.slot+1||floor.beds!==u.beds||floor.targetSize!==u.targetSize||
    floor.slots!==(u.beds===1?2:1)||
    !['door','city','locality','settlementId','district','levels','facing'].every(k=>stock[k]===u[k])||
    !Array.isArray(tile.initialHousing)||!Array.isArray(tile.boxes))return null;
 const links=tile.initialHousing.filter(r=>r?.slot===slot);
 const route=links?.[0],stop=tile.stops?.[u.door],road=tile.initialRoad;
 // Entrance collision padding is deliberately larger than the building.
 const x=lot.u-125,y=lot.v-lot.footprint;
 // Verify the original frontage template even if multiple map fields drift together.
 if(slot>1||lot.u!==(slot?714:126)||lot.v!==(u.facing==='N'?282:216)||
    links.length!==1||!Array.isArray(stop)||!Array.isArray(route.path)||
    route.path.length!==(u.facing==='N'?3:2)||![...route.path,route.curb,route.centre].every(point)||
    !xy(lot.verifiedApproach,tile.x+route.path.at(-1)[0],tile.y+route.path.at(-1)[1])||
    !(u.facing==='S'?xy(route.centre,route.curb[0],440):xy(route.centre,420,route.curb[1]))||
    ![...route.path,route.curb,route.centre].every(([a,b])=>a>=0&&a<=width&&b>=0&&b<=height)||
    !Number.isFinite(x+y)||x<0||y<0||x+250>width||y+215>height||
    !rect(route.box,x,y,250,215)||!rect(stop[4],tile.x+x,tile.y+y,250,215)||
    !tile.boxes.some(b=>rect(b,x,y,250,215))||route.face!==u.facing||stock.link!==road?.link||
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
 const footprintM2=lot.w*lot.footprint/(metre*metre);
 const building={scope:'candidate-building',footprintM2,levels:lot.levels,grossM2:footprintM2*lot.levels};
 return {u,building,front,path,curb,junction,chosen,whole};
}
// Keep a synchronous fingerprint until the catalogue reads its final map.
// The price model is deliberately excluded from the physical comparison.
function fingerprint({building,front,path,curb,junction,chosen}){
 return JSON.stringify([building,front,path,curb,junction,chosen]);
}
export async function reviewSupplyHome(selection,map,homeId){
 const captured=captureSupplyHome(selection,map,homeId);
 if(!captured)return null;
 const {u,building,front,path,curb,junction,chosen,whole}=captured;
 const snapshot=fingerprint(captured);
 // Serialize geometry only, without occupants, market intent or pricing.
 const layoutSha=await supplyDigest(['national-floor-v1',u.floorKey,chosen]);
 const geometrySha=await supplyDigest(['national-frontage-v1',u.city,u.district,u.settlementId,
   u.homeId,u.layoutKind,u.beds,u.levels,u.facing,front,path,curb,junction,layoutSha]);
 function unchanged(currentMap){
   const current=captureSupplyHome(selection,currentMap,homeId);
   return !!current&&fingerprint(current)===snapshot;
 }
 const row={...u,building,front,path,curb,junction,geometryChecked:true,layoutSha,geometrySha,
   supportedByFloorReader:whole};
 return {row,unchanged};
}
export async function inspectSupplyHome(selection,map,homeId){
 const review=await reviewSupplyHome(selection,map,homeId);
 return review?.unchanged(map)?review.row:null;
}
