// The clock and road geometry are shared by the map, witnesses and settlement.
// No client-reported time or vehicle speed participates in release decisions.
import {across} from './city2d-grid.js';
import {avenues,corridor,section,railY,laneOffset,rail} from './city2d-corridors.js';
import {address} from './city2d-jobs.js';
import {spines} from './city2d-network.js';
const second=50000;
const origin=j=>j*720-(j>0?160:0);
const row=y=>Math.floor((y+(y<0?0:160))/720);
export function encounterPoint(e,now){
 const tram=e.model==null,dir=e.dir||1;
 const stop=tram?avenues[e.city*2].stops[e.station]:null;
 const x0=tram?stop.i*840+631:e.roadX;
 const y=tram?origin(stop.j)+railY(dir):e.roadY;
 const seconds=e.stage==='warning'?0:Math.max(0,((e.escortAt??now)-e.start)/second);
 const progress=Math.min(1,seconds/(tram?5:3));
 // Integrate the extra traction from the server-confirmed instant.
 // The stopping deadline stays fixed. Reconnecting cannot restart the boost.
 const powered=tram&&e.powerAt!=null?Math.max(0,progress-(e.powerAt-e.start)/(5*second)):0;
 const boost=140*powered*powered*(3-2*powered);
 const x=Math.max(32,Math.min(across*840-32,x0+dir*((tram?375:122)*(2*progress-progress*progress)+boost)));
 const approach=e.escortAt!=null?0:Math.max(0,1-progress*1.25);
 const policeX=Math.max(45,Math.min(across*840-45,x+dir*((tram?190:123)+330*approach**2)));
 return {x,y,dir,progress,policeX,tram}
}
function lane(j,x,dir){
 const i=Math.floor(x/840),road=corridor(i,j);
 if(!road)return origin(j)+(j?440:280)+dir*20;
 const {mid,mix}=section(road,x-i*840);
 return origin(j)+mid+dir*(laneOffset(road.tram,mix))
}
// Keep both the walking animation and the booked vehicle on the same
// side of the tracks. The return service continues on the opposite line.
export function pickup(q){
 return q.tram?{x:q.policeX+13*q.dir,y:q.y+q.dir*(rail.outer-rail.offset)}:
  {x:q.policeX,y:q.y-39*q.dir}
}
export function escortPair(q,seconds){
 const {x,y,dir}=q;
 const curb=rail.outer-rail.offset;
 const walk=(points,start,end)=>{
  const f=Math.min(1,Math.max(0,(seconds-start)/(end-start)))*(points.length-1);
  const n=Math.min(points.length-2,Math.floor(f)),s=f-n;
  const [u,v]=points[n],[a,b]=points[n+1];
  return {x:x+dir*(u+(a-u)*s),y:y+dir*(v+(b-v)*s),moving:seconds>start&&seconds<end}
 };
 return [
  walk([[138,38],[144,58],[172,curb-32],[192,curb-29]],.72,3.15),
  walk([[175,curb-34],[161,49],[172,58],[196,62],[218,curb-32]],0,3.15)
 ]
}
export function transferRoute(e){
 const q=encounterPoint(e,e.escortAt);
 const j=row(q.y),target=address(e.city,1);
 const remote=Math.abs(q.policeX/840-target.i)+Math.abs(j-target.j)>104;
 // A remote road has a local intake post. Avoid an hour-long transfer
 // across the world for a brief detention.
 const dest=remote?{i:Math.max(0,Math.min(across-1,Math.floor(q.policeX/840)+(q.policeX<across*420?2:-2))),j,name:'辖区值勤站'}:target;
 const end=dest.i*840+(remote?300:[650,640,612][e.city]);
 const curb=lane(dest.j,end,-1);
 const door=remote?curb-49:dest.j*720+188;
 const options=spines.filter(p=>p.city===e.city).map(p=>p.i*840+420);
 const dist=x=>Math.abs(x-q.policeX)+Math.abs(end-x);
 const turn=options.sort((a,b)=>dist(a)-dist(b))[0]+(j<dest.j?-19:19);
 const legs=[];
 let elapsed=3.5,{x,y}=pickup(q);
 function line(u,v,speed,phase='ride'){
  const length=Math.hypot(u-x,v-y);
  if(length<.01)return;
  const duration=length/speed;
  legs.push({x,y,u,v,phase,from:elapsed,duration,angle:Math.atan2(v-y,u-x)});
  elapsed+=duration;x=u;y=v
 }
 function along(to,r){
  const direction=Math.sign(to-x)||1;
  const events=avenues.filter(a=>a.j===r).flatMap(a=>[a.left*840,(a.left+72)*840])
   .flatMap(a=>Array.from({length:13},(_,n)=>a+(n-6)*50))
   .filter(u=>(u-x)*direction>0&&(to-u)*direction>0).sort((a,b)=>(a-b)*direction);
  for(const u of [...events,to])line(u,lane(r,u,direction),620)
 }
 const heading=Math.sign((j===dest.j?end:turn)-x)||1;
 line(x,lane(j,x,heading),80);
 if(j!==dest.j){
  along(turn,j);
  line(turn,lane(dest.j,turn,Math.sign(end-turn)||1),550)
 }
 along(end,dest.j);line(end,curb,90);
 line(end,door,40,'walk');
 return {dest,remote,end,curb,door,legs,duration:elapsed,arrival:e.escortAt+Math.ceil(elapsed*second)}
}
const paths=new WeakMap();
export function escortScene(e,now){
 if(e.escortAt==null)return;
 const elapsed=Math.max(0,(now-e.escortAt)/second);
 if(!e.journey)return elapsed<6?{...encounterPoint(e,now),e,escort:elapsed}:undefined;
 if(!paths.has(e))paths.set(e,transferRoute(e));
 const route=paths.get(e);
 if(now>=route.arrival)return;
 if(elapsed<3.5)return {...encounterPoint(e,now),e,escort:elapsed};
 const l=route.legs.find(p=>p.from+p.duration>elapsed)||route.legs.at(-1);
 const f=Math.max(0,Math.min(1,(elapsed-l.from)/l.duration));
 return {e,escort:elapsed,route,phase:l.phase,x:l.x+(l.u-l.x)*f,y:l.y+(l.v-l.y)*f,angle:l.angle,dir:Math.sign(l.u-l.x)}
}
