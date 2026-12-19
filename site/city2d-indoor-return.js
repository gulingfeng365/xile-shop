// Ordinary station-hall restore. Cabin rooms are never accepted here.
import {blockCoords,coreI,coreJ,national} from './city2d-grid.js';
import {terminalAt} from './city2d-hubs.js';
import {corridor,metro2Stops} from './city2d-corridors.js';
import {wards} from './city2d-atlas.js';
import {capitals} from './city2d-cities.js';
import {blocker} from './city2d-geometry.js';

const hallRoom=/^metro-(\d+):1$/;
const cabinRoom=/^metro-ride-\d+:(?:[1-9]|[12][0-9]|3[0-6])$/;
const wardHalls=new Set([
 ...wards.map(w=>w.i+','+w.j),
 ...capitals.map(q=>q.i+','+q.j)
]);

export const isCabinRoom=room=>typeof room==='string'&&cabinRoom.test(room);

export function ordinaryStationHall(room){
 if(!national||typeof room!=='string'||isCabinRoom(room))return null;
 const match=hallRoom.exec(room);
 if(!match)return null;
 const key=Number(match[1]),at=blockCoords(key);
 if(!at)return null;
 const terminal=terminalAt(at.i,at.j);
 if(terminal)return {room,key,i:at.i,j:at.j,name:terminal.name,kind:'terminal'};
 if(wardHalls.has(at.i+','+at.j))return {room,key,i:at.i,j:at.j,name:'地铁站',kind:'subway'};
 const avenue=corridor(at.i,at.j)?.station;
 if(avenue)return {room,key,i:at.i,j:at.j,name:avenue.name,kind:'avenue'};
 if(at.i===coreI&&at.j===coreJ&&metro2Stops.length)
  return {room,key,i:at.i,j:at.j,name:metro2Stops[0],kind:'subway'};
 return null;
}

export function ordinaryIndoorWalkable(room,x,y){
 return Number.isSafeInteger(x)&&Number.isSafeInteger(y)&&x>=0&&x<840&&y>=0&&y<560&&
  !blocker(room,x,y,{},true);
}

// Client-supplied coordinates are only a candidate. Restore requires a real
// ordinary hall, integer indoor feet, and a walkable point. Cabins fail closed.
export function validateOrdinaryIndoorSpot(spot){
 if(!spot||spot.vehicle===true||spot.vehicle===1)return null;
 const hall=ordinaryStationHall(spot.room);
 if(!hall||!ordinaryIndoorWalkable(hall.room,spot.x,spot.y))return null;
 return {room:hall.room,x:spot.x,y:spot.y,floor:1,name:hall.name,kind:hall.kind,key:hall.key,i:hall.i,j:hall.j};
}

export function readOrdinaryIndoorReturn(spot){
 return validateOrdinaryIndoorSpot(spot);
}
