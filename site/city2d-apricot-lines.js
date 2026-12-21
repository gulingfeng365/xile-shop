import {wards} from './city2d-atlas.js';
import {originY,width} from './city2d-region.js';
import {metre} from './city2d-grid.js';

// Explicit transfer stops on different streets of the same city.
// Distance checks use the original map scale. Never enlarge a trip by a timer.
const paths=[
 [24,25,13,6,1],
 [24,25,13,12,0],
 [24,26,14,2],
 [24,25,20,15,16,4],
 [24,25,26,27,28,23],
 [24,25,20,8,3],
 [24,26,21,9,10,5],
 [24,26,28,16,11]
];
const pads=[null,null,null,null,null,112,108,136,110,133,113,null,112,134,109,136,107,137,128,118,122,124,118,129,137,107,136,109,133,113];
function station(n){
 const s=wards[n];
 if(s.city!==0||s.n!==n)throw Error('invalid city index');
 return pads[n]?{...s,surveyedFoot:[pads[n],n>=12&&n<=17?206:366]}:{...s}
}
// Junction columns and rows relative to the main terminus, separately
// surveyed for each direction. No repeated approach to add mileage.
const streets={"24-25":[[[-1,0],[-1,-1],[13,-1],[13,0]],[]],
 "25-13":[[[10,0],[10,-25],[13,-25],[13,-24]],[[11,-24],[11,-25],[13,-25],[13,0]]],
 "13-6":[[[7,-24],[7,-36]],[[-1,-36],[-1,-37],[16,-37],[16,-24]]],
 "6-1":[[[-2,-36],[-2,-49],[13,-49],[13,-48]],[[11,-48],[11,-36]]],
 "13-12":[[],[[-1,-24],[-1,-26],[14,-26],[14,-24]]],
 "12-0":[[[-2,-24],[-2,-49],[1,-49],[1,-48]],[[-2,-48],[-2,-49],[1,-49],[1,-24]]],
 "24-26":[[[-1,0],[-1,-1],[25,-1],[25,0]],[]],
 "26-14":[[[23,0],[23,-25],[25,-25],[25,-24]],[[23,-24],[23,-25],[26,-25],[26,0]]],
 "14-2":[[[22,-24],[22,-49],[25,-49],[25,-48]],[[23,-48],[23,-49],[25,-49],[25,-24]]],
 "25-20":[[[11,0],[11,-13],[25,-13],[25,-12]],[[23,-12],[23,0]]],
 "20-15":[[[23,-12],[23,-25],[37,-25],[37,-24]],[[26,-24],[26,-12]]],
 "15-16":[[[35,-24],[35,-26],[49,-26],[49,-24]],[]],
 "16-4":[[[47,-24],[47,-49],[49,-49],[49,-48]],[[47,-48],[47,-49],[50,-49],[50,-24]]],
 "25-26":[[[11,0],[11,1],[25,1],[25,0]],[]],
 "26-27":[[[23,0],[23,-1],[37,-1],[37,0]],[]],
 "27-28":[[[35,0],[35,1],[49,1],[49,0]],[]],
 "28-23":[[[47,0],[47,-13],[61,-13],[61,-12]],[[58,-12],[58,0]]],
 "20-8":[[[23,-12],[23,-37],[25,-37],[25,-36]],[[23,-36],[23,-37],[25,-37],[25,-12]]],
 "8-3":[[[23,-36],[23,-35],[38,-35],[38,-48]],[[35,-48],[35,-36]]],
 "26-21":[[[23,0],[23,-13],[37,-13],[37,-12]],[[35,-12],[35,-13],[25,-13],[25,0]]],
 "21-9":[[[35,-12],[35,-11],[37,-11],[37,-36]],[[35,-36],[35,-11],[37,-11],[37,-12]]],
 "9-10":[[[35,-36],[35,-37],[49,-37],[49,-36]],[]],
 "10-5":[[[47,-36],[47,-49],[61,-49],[61,-48]],[[58,-48],[58,-36]]],
 "26-28":[[[23,0],[23,1],[49,1],[49,0]],[]],
 "28-16":[[[47,0],[47,-25],[49,-25],[49,-24]],[[47,-24],[47,-25],[50,-25],[50,0]]],
 "16-11":[[[46,-24],[46,-37],[61,-37],[61,-36]],[[58,-36],[58,-24]]]};
function turns(a,b,corners){
 const origin=wards[24];
 const points=[[a.i,a.j],...corners.map(([i,j])=>[origin.i+i,origin.j+j]),[b.i,b.j]];
 const bearing=k=>{
  const [x,y]=points[k],[u,v]=points[k+1];
  if((x===u)===(y===v))throw Error('invalid street');
  return [Math.sign(u-x),Math.sign(v-y)]
 };
 return corners.map((_,k)=>[...points[k+1],bearing(k),bearing(k+1)])
}
export const apricotLines=paths.map((path,k)=>{
 const number=k+1,stops=path.map(station),name='杏花北苑 '+number+' 路';
 const bounds={west:(Math.min(...stops.map(s=>s.i))-3)*width,east:(Math.max(...stops.map(s=>s.i))+4)*width,
  north:originY(Math.min(...stops.map(s=>s.j))-3),south:originY(Math.max(...stops.map(s=>s.j))+4)};
 const key='apricot-city-v1/'+number;
 const runs=stops.slice(1).map((b,i)=>{
  const a=stops[i];
  if(Math.hypot((a.i-b.i)*width,originY(a.j)-originY(b.j))<400*metre)throw Error('stops too close');
  return {key:key+'/'+i,name,mode:'公交',color:'#25836c',corridor:true,bounds,stops:[a,b],turns:streets[a.n+'-'+b.n].map((t,d)=>d?turns(b,a,t):turns(a,b,t))}
 });
 return {number,key,bounds,name,runs,stops}
});

// Keep roads and door coordinates intact. The old, dense poles remain
// street landmarks and do not advertise passenger service.
export function apricotMarker(i,j){
 return Math.abs(i-wards[24].i)<=5&&Math.abs(j-wards[24].j)<=5
}
