// Rebuild with CITY_NATIONAL=1 node tools/xl32-route.mjs --write
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {compilePhysicalBus,silverRightBus,silverRightRunAt} from '../site/city2d-physical-bus.js';
import {streetBusStandingPoint} from '../site/city2d-traffic.js';
import {installation,overLine} from '../site/city2d-junction.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const route=compilePhysicalBus(world,silverRightBus);
const legs=route.legs.map(({poses,travel},i)=>{
 const station=route.stations[i],point=streetBusStandingPoint(silverRightRunAt(i?9001+route.legs[0].travel:1,route));
 assert.ok(!blocker('street',point.x,point.y,world,true));
 const nodes=new Map(),signals=[];
 for(const p of poses){
  const n=installation(world.at(p.x,p.y));
  if(n?.signal)nodes.set(n.key,n);
 }
 for(let j=1;j<poses.length;j++){
  const a=poses[j-1],b=poses[j];
  const nose=p=>({x:p.x+45*Math.cos(p.angle),y:p.y+45*Math.sin(p.angle),at:p.travel});
  for(const {key,x,y,bars,widths,median} of nodes.values()){
   const crossing=overLine({key,x,y,bars,widths,median},nose(a),nose(b));
   if(crossing)signals.push({at:Math.max(0,crossing.at-15),axis:crossing.axis,node:{key,x,y,signal:true}});
  }
 }
 const path=poses.map(p=>[Math.round(p.travel),Math.round(p.x*10)/10,Math.round(p.y*10)/10]);
 assert.ok(path.every(([t],i)=>!i||t>path[i-1][0]));
 return {name:station.name,point,duration:Math.round(travel),signals,path};
});
const file=new URL('../site/city2d-cab-route.js',import.meta.url);
const output='// Generated from the surveyed Silver road circuit by tools/xl32-route.mjs\nexport const cabLegs='+JSON.stringify(legs)+';\n';
console.log(legs.map(({name,point,duration,signals})=>[name,point,duration,signals.length]));
if(process.argv.includes('--write'))writeFileSync(file,output);
else assert.equal(readFileSync(file,'utf8'),output);
