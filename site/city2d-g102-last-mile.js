import {terminalFor,connections} from './city2d-hubs.js';
import {width,originY} from './city2d-region.js';
import {walkingConnectionDistance} from './city2d-traffic-clock.js';

const name='茶岭茶室',door='road-907301319',city=2,street='茶岭西路';
const streetCity=t=>t?.place?.area?.city??t?.terminal?.city??t?.urbanCity;
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const stationTile=(world,s)=>s?world?.at(s.i*width,originY(s.j)):null;

// One existing public game entrance, not an approximate result for all
// similarly named tea rooms; the current map must still have that address.
export function songzeTeaRoom(world,walkable){
 const station=terminalFor(city,'高铁');
 const tile=station&&world?.at((station.i+1)*width,originY(station.j));
 const p=tile?.stops?.[door],lot=tile?.lots?.find(l=>l.plotId===door);
 if(streetCity(tile)!==city||!tile?.area?.includes(street)||lot?.name!==name||lot.use!=='retail'||
    p?.[2]!==name||![p?.[0],p?.[1]].every(Number.isFinite)||!walkable(p[0],p[1]))return null;
 return {id:door,name:name+' · '+street,city,point:[p[0],p[1]],aliases:[name,'松泽市'+name,street+name]};
}

// This only certifies walking after a separate, manual G102 trip. It does
// not propose an automatic cross-city vehicle or move the current actor.
export function nearbySongzeRailLastMile({world,here,target,walkable}={}){
 if(!point(here)||!point(target)||typeof walkable!=='function'||streetCity(world?.at(here.x,here.y))!==0)return null;
 const place=songzeTeaRoom(world,walkable);
 if(!place||target.x!==place.point[0]||target.y!==place.point[1])return null;
 const from=terminalFor(0,'高铁'),to=terminalFor(city,'高铁');
 const line=connections.find(l=>l.name==='G102'&&l.mode==='高铁'&&l.path[0]===from?.name&&l.path[1]===to?.name);
 const a=stationTile(world,from),b=stationTile(world,to),streetExit=b?.stops?.['metro-'+b.key];
 if(!line||a?.terminal?.name!==from.name||b?.terminal?.name!==to.name||streetCity(b)!==city||
    ![streetExit?.[0],streetExit?.[1]].every(Number.isFinite))return null;
 const exit={x:streetExit[0],y:streetExit[1]},d=Math.hypot(exit.x-target.x,exit.y-target.y);
 if(d>2400)return null;
 const walk=walkingConnectionDistance(exit,target,{width:world.w,walkable});
 return Number.isFinite(walk)&&walk>=d-.00001?{fromCity:0,toCity:city,manualLine:line.name,
  fromStation:from.name,toStation:to.name,walkUnits:walk}:null;
}
