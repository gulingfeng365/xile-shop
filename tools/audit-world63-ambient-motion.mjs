import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {coreI,coreJ,kmh} from '../site/city2d-grid.js';
import {address} from '../site/city2d-jobs.js';
import {installation,instruction} from '../site/city2d-junction.js';
import {flows,responseTraffic,junctionTraffic,createRoadClearance,roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {avenues} from '../site/city2d-corridors.js';

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const body=v=>({...roadVehicleFootprint(v),level:world.at(v.x,v.y)?.network?.tunnel&&Math.abs(Math.sin(v.angle))>.7?'underpass':'surface'});
const town=address(1,8),avenue=avenues.find(r=>r.city===0&&!r.tram);
const identities=(actors)=>Array.from(new Map(actors.map(q=>[q.route,q])).values());
const visit=([i,j])=>[world.at(i*width,originY(j)),world.at((i+1)*width,originY(j)),
 world.at(i*width,originY(j+1)),world.at((i+1)*width,originY(j+1))];
const places=[['城区街口',[coreI+7,coreJ-1]],['云埠城区',[town.i,town.j]],['乡镇道路',[town.i+28,town.j+39]],['快速大道',[avenue.left+6,avenue.j]],['城区临时管制',[coreI+7,coreJ-1],'closure'],['城区有停放车辆',[coreI+7,coreJ-1],'parked']];

const metrics=()=>({objects:0,overlaps:0,sameLaneOrOpposed:0,crossing:0,decorativeBus:0,staticHits:0,nonstationary:[],brake:0,seen:new Map()});
function observe(a,rows,time){
 const poses=rows.map(x=>({v:x,b:body(x)}));
 a.objects+=poses.length;
 a.brake+=poses.filter(q=>q.v.brake||q.v.stopped).length;
 for(let i=0;i<poses.length;i++){
  const p=poses[i],v=p.v;
  if(time%500===0&&p.b.level==='surface'&&!clearDriveHull(world,[p.b.halfLength,p.b.halfWidth],v.x,v.y,v.angle))a.staticHits++;
  const prior=a.seen.get(v.route);
  if(prior&&prior.time===time-50){
   const km=kmh(Math.hypot(v.x-prior.x,v.y-prior.y)*20);
   if(km>.01&&!v.brake&&!v.stopped)a.nonstationary.push(km);
  }
  a.seen.set(v.route,{x:v.x,y:v.y,time});
  for(let j=i+1;j<poses.length;j++){
   const q=poses[j];
   if(!stationaryRoadOverlap(p.b,q.b))continue;
   a.overlaps++;
   if(Math.abs(p.b.c*q.b.c+p.b.s*q.b.s)>.8)a.sameLaneOrOpposed++;else a.crossing++;
   if(p.v.bus||q.v.bus)a.decorativeBus++;
  }
 }
}
function finish(x){
 const v=x.nonstationary.sort((a,b)=>a-b);return {...x,seen:undefined,nonstationary:undefined,
  medianMovingKmh:Number((v[Math.floor(v.length/2)]||0).toFixed(2))};
}
for(const [label,origin,disturbance] of places){
 const tiles=visit(origin).filter(Boolean),queue=junctionTraffic(),legacy=createRoadClearance(),local=createAmbientMotion();
 const stat=metrics(),next=metrics(),node=installation(tiles[0]);
 const initial=flows(tiles[0],4250).find(v=>!v.bus&&v.axis===0);
 const parked=disturbance==='parked'&&initial?body({...initial,route:'parked:fixture'}):null;
 const start=performance.now(),limits=[tiles[0].x,tiles[0].y,tiles[0].x+2*width,tiles[0].y+1440];
 const visible=v=>v.x>limits[0]&&v.y>limits[1]&&v.x<limits[2]&&v.y<limits[3];
 for(let t=0;t<=15_000;t+=50){
  const all=identities(tiles.flatMap(z=>flows(z,t)));
  const rules=new Map(tiles.map(tile=>installation(tile)).filter(Boolean).map(node=>[node.key,{...instruction(node,t*50),node}]));
  const closure=disturbance==='closure'&&t>=2900&&t<7000&&node?
   [{l:node.x-85,r:node.x+85,t:node.y-80,b:node.y+80}]:[];
  const solid=parked?[parked]:[];
  const baseline=legacy(responseTraffic(queue(all,rules,t),[],closure),solid,t,body);
  const moved=local(baseline,t,{world,footprint:body,isVisible:visible,solid});
  observe(stat,baseline,t);observe(next,moved,t);
 }
 console.log(JSON.stringify({label,terrain:tiles.map(q=>q.avenue?'avenue':q.rural?'rural':'street'),before:finish(stat),after:finish(next),elapsedMs:Number((performance.now()-start).toFixed(1))}));
}
