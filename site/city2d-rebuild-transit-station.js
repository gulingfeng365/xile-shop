// A terminal has an original passenger entrance and a separate city waiting
// hall. Its transport key belongs to the original rail/flight owner. An
// identically numbered measured lot cannot substitute for this entrance.
import {serviceFloor} from './city2d-rebuild-services.js';
import {verifyLot} from './city2d-map-contract.js';
import {fromFloor} from './city2d-rebuild-block.js';
import {floorClear} from './city2d-rebuild-physics.js';
import {blockKey,pixelsPerKm} from './city2d-grid.js';
import {width,originY} from './city2d-region.js';
import {districtAtKm} from './city2d-district-infill-geography.js';
import {terminals,hasOrdinaryRail,ordinaryRailGate} from './city2d-hubs.js';
import {metro2Gate} from './city2d-corridors.js';
import {flightGate} from './city2d-aviation.js';
import {blocker} from './city2d-geometry.js';
import {pedestrianRoadPlace} from './city2d-streets.js';

const registry=new Map(terminals.map(t=>['metro-'+blockKey(t.i,t.j),t]));
const localExit=[420,499],inside=[420,470];
const same=(a,b)=>a?.length===b.length&&b.every((x,i)=>x===a[i]);

// The raw room includes a common passage from exit A past the ordinary-rail
// gate to the transport desk. Sweep it against the legacy collision owner.
export function originalTerminal(world,id) {
  const t=registry.get(id);
  if (!t||typeof world?.at!=='function') return null;
  const {i,j,slot,name,city,mode}=t;
  const tile=world.at(i*width+300,originY(j)+200);
  const lot=tile?.lots?.[slot],marker=tile?.stops?.[id];
  if (!tile?.terminal||tile.key!==blockKey(i,j)||tile.x!==i*width||tile.y!==originY(j)||
      ['i','j','slot','name','city','mode'].some(k=>tile.terminal[k]!==t[k])||
      lot?.plotId!==id||lot.terminal!==mode||lot.closed||lot.site||lot.facing!=='S'||
      !Array.isArray(marker)||marker[2]!==name) return null;
  const point=[tile.x+lot.u,tile.y+lot.v+30];
  const rect=[point[0]-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint];
  if (!same(marker.slice(0,2),point)||!same(marker[4],[rect[0]-9,rect[1],rect[2]+18,rect[3]+7])||
      pedestrianRoadPlace(tile,...point)!==null||blocker('street',...point,world,true)) return null;
  const district=districtAtKm(point.map(n=>n/pixelsPerKm));
  if (!district) return null;
  const gate=mode==='航空'?flightGate:metro2Gate,room=id+':1';
  if (gate.x!==localExit[0]||gate.y>inside[1]) return null;
  for (let y=gate.y;y<=localExit[1];y++) if (blocker(room,gate.x,y,null,true)) return null;
  return {kind:'station',id,name,mode,city,i,j,district,point,rect,room};
}

export function originalTerminalGate(station,mode) {
  const t=registry.get(station?.id);
  if (!t||station.kind!=='station'||station.name!==t.name||station.mode!==t.mode||
      station.room!==station.id+':1'||!Array.isArray(station.point)||station.point.length!==2||
      !station.point.every(Number.isFinite)) return null;
  const ordinary=mode==='普通铁路';
  if (ordinary?!hasOrdinaryRail(t.name):mode!=='地铁'&&mode!==t.mode) return null;
  const gate=ordinary?ordinaryRailGate:mode==='航空'?flightGate:metro2Gate;
  const local=[gate.x,gate.y],street=[...station.point];
  const path=[localExit,inside];
  if (!ordinary&&hasOrdinaryRail(t.name)) path.push([ordinaryRailGate.x,ordinaryRailGate.y]);
  path.push(local);
  const access=path.map(p=>p.map((n,k)=>street[k]+n-localExit[k]));
  return {kind:'station',name:t.name,id:station.id,mode,level:1,room:station.room,local,street,
    checkpoint:ordinary?'ordinaryRail':mode==='地铁'?'transfer':'service',point:access.at(-1),access};
}

// City-hall door aliases are for the flat UI namespace only. The physical
// building, parking ordinals and the directory retain the permanent plot ID.
export function terminalHall(lot) {
  const t=registry.get(lot?.id);
  if(!t||lot.source?.terminalMode!==t.mode||lot.spec?.type!==(t.mode==='航空'?'airport':'terminal'))return null;
  verifyLot(lot);
  const floor=serviceFloor(lot.spec,1),room=floor.rooms.find(r=>r.kind==='lounge');
  if(!room)return null;
  const [x]=room.point;
  const path=[floor.entry,floor.corridor,[x,floor.corridor[1]],room.door,room.point];
  if(!path.every((p,i)=>!i||floorClear(lot.spec,floor,path[i-1],p)))return null;
  const access=[[...lot.point],[...lot.threshold],...path.map(p=>fromFloor(lot,p))];
  const name=t.name+(t.mode==='航空'?'城市候机厅':'城市候车厅');
  return {kind:'door',name,id:'hall/'+lot.id,plotId:lot.id,district:lot.district,
    point:access[0],local:[...room.point],access,level:1,checkpoint:null};
}
