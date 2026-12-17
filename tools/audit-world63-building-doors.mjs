#!/usr/bin/env node
// Read-only footprint/interaction survey, not a full census of generated parcels.
// CITY_NATIONAL=1 node tools/audit-world63-building-doors.mjs [--full]
import assert from 'node:assert/strict';
import {cityNames,capitals} from '../site/city2d-cities.js';
import {wards,villages} from '../site/city2d-atlas.js';
import {layouts} from '../site/city2d-jobs.js';
import {schools} from '../site/city2d-schools.js';
import {terminals} from '../site/city2d-hubs.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';

assert.equal(process.env.CITY_NATIONAL,'1','requires the national map');
assert.equal(cityNames.length,63);
const tiles=new Map();
function add(q,source){
 const key=q.i+','+q.j,p=tiles.get(key);
 if(p){p.sources.add(source);p.cities.add(q.city);return}
 tiles.set(key,{i:q.i,j:q.j,cities:new Set([q.city]),sources:new Set([source])});
}
for(const q of capitals)for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)add({...q,i:q.i+i,j:q.j+j},'capital-3x3');
for(const [source,rows] of [['ward-center',wards],['village-center',villages],['school',schools],['terminal',terminals]])
 for(const q of rows)add(q,source);
for(const [city,sites] of layouts.entries())for(const [i,j] of sites)add({i,j,city},'formal-firm-block');
const world=expand(region(simulate(0)),0,()=>{});
const blank=()=>({north:0,east:0,south:0,west:0,ambiguous:0,missing:0,blocked:0,facingMetadata:0});
const national=blank(),types={},pathKinds={},byCity=cityNames.map((name,city)=>({city,name,tiles:0,...blank()}));
const exceptions={};const examples={};const known=new Set();const epsilon=0.001;
function facing(tile,lot,point){
 const [x,y]=point??[];
 if(!Number.isFinite(x)||!Number.isFinite(y))return 'missing';
 const u=x-tile.x-lot.u,v=y-tile.y-lot.v;
 if(!Number.isFinite(lot.w)||!Number.isFinite(lot.footprint))return 'ambiguous';
 const e=lot.w/2;
 if(Math.abs(u)<=e&&v>epsilon)return 'south';
 if(Math.abs(u)<=e&&v<-lot.footprint-epsilon)return 'north';
 if(v<=epsilon&&v>=-lot.footprint-epsilon&&u>e+epsilon)return 'east';
 if(v<=epsilon&&v>=-lot.footprint-epsilon&&u<-e-epsilon)return 'west';
 return 'ambiguous';
}
for(const {i,j,cities} of tiles.values()){
 const tile=world.at(i*width,originY(j));
 if(!tile)continue;
 const city=tile.place?.area?.city??tile.terminal?.city??[...cities][0];
 if(!Number.isInteger(city)||!byCity[city])continue;
 byCity[city].tiles++;
 // Terminal/metro/bridge access points are not parcel façade doors.
 for(const id of Object.keys(tile.stops)){
  const kind=id.startsWith('metro-')?(tile.terminal?'terminal-access':'metro-access'):
   /^sky[NS]-/.test(id)?'footbridge-access':id.startsWith('tram-')?'tram-access':
    id.startsWith('stop')?'bus-stop':null;
  if(kind)exceptions[kind]=(exceptions[kind]??0)+1;
 }
 for(const lot of tile.lots){
  if(!lot.use||lot.site||lot.terminal||!lot.plotId||known.has(lot.plotId))continue;
  known.add(lot.plotId);
  const point=tile.stops[lot.plotId],side=facing(tile,lot,point);
  const type=types[lot.use]??=blank(),path=pathKinds[tile.avenue?'avenue':'ordinary']??=blank();
  const field=['doorFacing','doorSide','frontFacing','orientation','facing','heading'].some(k=>Object.hasOwn(lot,k));
  const blocked=side!=='missing'&&!!blocker('street',point[0],point[1],world,true);
  for(const count of [national,type,path,byCity[city]]){
   count[side]++;if(field)count.facingMetadata++;if(blocked)count.blocked++;
  }
  const group=side==='south'&&blocked?'south-blocked':side;
  if(!examples[group])examples[group]=[];
  if(examples[group].length<8)examples[group].push({city:cityNames[city],id:lot.plotId,name:lot.name,entry:point?.slice(0,2)??null});
 }
}
const bySource={};
for(const q of tiles.values())for(const key of q.sources)bySource[key]=(bySource[key]??0)+1;
const full=process.argv.includes('--full');
console.log(JSON.stringify({coverage:{cities:byCity.filter(q=>q.tiles).length,blocks:tiles.size,parcels:known.size,bySource},
 national,types,pathKinds,exceptions,examples,
 ...(full?{byCity}:{citiesAllSampledDoorsSouth:byCity.filter(x=>x.south>0&&!x.north&&!x.east&&!x.west&&!x.ambiguous&&!x.missing).length,
 citiesWithNonSouthOrUnknown:byCity.filter(x=>x.north||x.east||x.west||x.ambiguous||x.missing).map(x=>x.name)})},null,2));
