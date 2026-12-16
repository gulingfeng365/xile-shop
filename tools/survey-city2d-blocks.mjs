// CITY_NATIONAL=1 node tools/survey-city2d-blocks.mjs
import {region,simulate,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {schools} from '../site/city2d-schools.js';
import {towns,address} from '../site/city2d-jobs.js';
import {footprint} from '../site/city2d-orbit.js';
import {inside} from '../site/city2d-geometry.js';
import {metre,national} from '../site/city2d-grid.js';
import {onRoad} from '../site/city2d-streets.js';
import assert from 'node:assert/strict';
assert(national);
const map=expand(region(simulate(0)),0,()=>{});
const seen=new Set(),groups={};
const places=[...schools,...towns.flatMap((_,city)=>Array.from({length:12},(_,i)=>address(city,i)))];
for(const {i,j} of places){
 const tile=map.at(i*840,originY(j));
 if(seen.has(tile.key))continue;
 seen.add(tile.key);
 for(const lot of tile.lots){
  if(!lot.use||lot.site)continue;
  const use=lot.schoolIndex!=null?'campus':lot.tower?'tower':lot.use;
  const group=groups[use]??={count:0,area:0,width:0,depth:0,blocked:0,overRoad:0,overTile:0,missingGround:0};
  const span=footprint(lot),left=lot.u-lot.w/2,right=lot.u+lot.w/2,top=lot.v-span;
  group.count++;group.area+=span*lot.w/metre**2;
  group.width+=lot.w/metre;group.depth+=span/metre;
  const stop=tile.stops[lot.plotId];
  if(!stop){group.missingGround++;continue}
  const [x,y,,,box]=stop;
  if(tile.boxes.some(b=>inside(x-tile.x,y-tile.y,b,8)))group.blocked++;
  if(top<0||right>840||left<0)group.overTile++;
  if(box[1]>tile.y+top||box[0]>tile.x+left||box[0]+box[2]<tile.x+right)group.missingGround++;
  let road=false;
  for(let k=0;k<=10;k++){
   const u=left+lot.w*k/10,v=top+span*k/10;
   for(const [a,b] of [[u,top],[u,lot.v],[left,v],[right,v]])if(onRoad(tile,tile.x+a,tile.y+b)){road=true;break}
   if(road)break
  }
  if(road)group.overRoad++
 }
}
for(const group of Object.values(groups))for(const field of ['width','depth','area'])group[field]=+(group[field]/group.count).toFixed(2);
console.table(groups);
assert.equal(groups.campus.count,1134);
for(const [use,group] of Object.entries(groups)){
 for(const key of ['blocked','overRoad','overTile','missingGround'])assert.equal(group[key],0,use+' '+key);
}
