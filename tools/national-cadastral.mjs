// Shared deterministic parcel order for the initial housing and public
// service layers. Existing settlement and road keys remain unchanged.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pixelsPerKm,blockKey} from '../site/city2d-grid.js';
import {originY,column,row} from '../site/city2d-region.js';
import {districtAtKm} from '../site/city2d-district-infill-geography.js';
const read=file=>JSON.parse(readFileSync('design/world/'+file));
const zones=read('settlement-footprints.geojson');
const places=new Map(read('settlements.json').map(s=>[s.id,s]));
for(const f of zones.features){
 const a=places.get(f.id);
 assert.ok(a&&f.geometry.type==='Polygon'&&f.geometry.coordinates.length===1&&a.districtId===f.properties.districtId);
 a.bounds=f.geometry.coordinates[0].map(([x,y])=>[x*pixelsPerKm,y*pixelsPerKm]);
}
function inside(ring,x,y){
 let inRing=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const [a,b]=ring[i],[u,v]=ring[j];
   if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)inRing=!inRing;
 }
 return inRing;
}
function* rings(i,j,limit){
 yield [i,j];
 for(let d=1;d<=limit;d++){
   for(let x=-d;x<=d;x++){yield [i+x,j-d];yield [i+x,j+d]}
   for(let y=1-d;y<d;y++){yield [i-d,j+y];yield [i+d,j+y]}
 }
}
function* candidates(place,extension){
 const [x,y]=place.center.map(n=>n*pixelsPerKm);
 const size=Math.sqrt(place.areaKm2/Math.PI)*pixelsPerKm;
 const radius=Math.ceil(size/720*1.8)+2;
 // The inner high-density main settlement is usually already built. Search
 // towards the existing edge first, then the remaining blocks.
 const sources=[];
 if(!extension&&place.kind==='main'){
   for(let k=0;k<8;k++){
     const a=k*Math.PI/4;
     sources.push([x+size*.78*Math.cos(a),y+size*.78*Math.sin(a),Math.ceil(radius*.14)]);
   }
 }
 sources.push([x,y,extension?radius+160:radius]);
 const tried=new Set();
 for(const [u,v,r] of sources){
   for(const [i,j] of rings(column(u),row(v),r)){
     const key=blockKey(i,j);
     if(tried.has(key))continue;
     tried.add(key);
     const x=i*840,y=originY(j);
     if(!extension){
       if(!inside(place.bounds,x,y)||!inside(place.bounds,x+840,y)||
          !inside(place.bounds,x+840,y+720)||!inside(place.bounds,x,y+720))continue;
     }else{
       if(inside(place.bounds,x+420,y+440))continue;
       if(![[0,0],[840,0],[0,720],[840,720]].every(([a,b])=>
         districtAtKm([(x+a)/pixelsPerKm,(y+b)/pixelsPerKm])===place.districtId))continue;
     }
     yield {key,x,y};
   }
 }
}
export {places,candidates,inside,rings};
