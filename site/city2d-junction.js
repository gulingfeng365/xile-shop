// Street time is wall milliseconds. Evidence and orders use shared world milliseconds.
import {rail,express,section} from './city2d-corridors.js';
import {layout,signalPhase,roadSignalGround,avenueFixtureClear,onRoad} from './city2d-streets.js';
import {assemblyBounds} from './city2d-associations.js';

export const directions=['向东','向南','向西','向北'];
// Every street junction has a stable installation, including unlit
// crossings. A grade-separated road has cameras but no red-light offence.
export function installation(tile){
 if(!tile||tile.lake||tile.rebuild)return;
 const geometry=layout(tile),{signal}=geometry;
 const spine=!!tile.network?.spine,avenue=tile.avenue;
 const half=avenue?(avenue.tram?rail:express).half:72;
 const node={key:tile.x+'-'+tile.y,...roadSignalGround(tile,geometry),
  widths:tile.fourLane?[144,144]:tile.busCourt?[162,72]:[half,spine?144:72],median:avenue?(avenue.tram?96:8):0,
  signal:!tile.network?.tunnel&&!tile.network?.closed&&!!(avenue||signal),
  road:{x:tile.x,y:tile.y,roadTier:tile.roadTier,area:tile.area,dy:tile.dy||0,bend:tile.place?.bend||0,city:avenue?.city??tile.place?.city??0,
   spine,name:tile.network?.spine?.name,number:tile.network?.spine?.number,edge:tile.network?.edge||0,avenue:avenue?{tram:!!avenue.tram,city:avenue.city,edge:avenue.edge,bridge:avenue.bridge,station:!!avenue.station}:null}};
 if(avenue?.edge&&node.signal&&!tile.harbor&&!tile.water&&!tile.place?.canal&&!tile.portBasin){
  const mounts=terminalCameraMounts(tile,node);
  if(mounts.some(Boolean))node.cameraMounts=mounts
 }
 return node
}
export function crossing(tile){
 const node=installation(tile);
 return node?.signal?node:undefined
}
export function cameraAt(node,dir){
 const axis=dir%2,d=dir<2?1:-1;
 // A grade-separated crossing has four curved slip roads. Mount the
 // camera on the outside verge beyond their swept vehicle envelopes.
 if(node.road?.spine&&node.road.avenue&&!node.road.avenue.tram&&!node.signal){
  return {id:node.key+'-'+dir,x:node.x-d*243,y:node.y+(axis?-d:d)*253,dir}
 }
 const side=node.widths[axis]+18;
 const ahead=Math.max(node.widths[1-axis]+13,node.bars[axis]-43);
 const dx=axis?-side:-ahead,dy=axis?-ahead:side;
 const mount=node.cameraMounts?.[dir];
 return {id:node.key+'-'+dir,x:mount?.[0]??node.x+d*dx,y:mount?.[1]??node.y+d*dy,dir}
}
// Keep the same existing inspection direction/ID while finding a real
// ground mount outside the swept long-vehicle body and walking band.
// Persist just the selected public fixture coordinates on the same node;
// historical nodes without the optional positions keep their old camera ID.
const terminalCameraCache=new WeakMap();
const terminalCameraOffsets=(()=>{
 const offsets=[];
 for(let dx=-64;dx<=64;dx+=8)for(let dy=0;dy<=64;dy+=8)offsets.push([dx,dy]);
 return offsets.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b)||Math.abs(a[0])-Math.abs(b[0]));
})();
function terminalCameraMounts(tile,node){
 const road=tile.avenue,boxes=[...(tile.boxes??[]),...(tile.streetLights??[]).map(p=>p.base)];
 const cached=terminalCameraCache.get(tile);
 if(cached?.road===road&&cached.boxes.length===boxes.length&&boxes.every((box,i)=>box.length===cached.boxes[i].length&&box.every((v,k)=>v===cached.boxes[i][k])))return cached.mounts;
 const mounts=directions.map((_,dir)=>{
  const p=cameraAt(node,dir),x=p.x-tile.x,y=p.y-tile.y,side=Math.sign(p.y-node.y);
  if(avenueFixtureClear(road,x,y-1,9,8))return null;
  for(const [dx,dy] of terminalCameraOffsets){
   const u=x+dx,v=y+side*dy,{mid,half}=section(road,u);
   if(u<14||u>826||v<14||v>548+(tile.dy||0)||
      side*(v-1-mid)<half+33||onRoad(tile,tile.x+u,tile.y+v-1)||
      !avenueFixtureClear(road,u,v-1,9,8)||boxes.some(([a,b,w,h])=>u+9>=a&&u-9<=a+w&&v+8>=b&&v-8<=b+h))continue;
   return [tile.x+u,tile.y+v]
  }
  return null
 });
 terminalCameraCache.set(tile,{road,boxes:boxes.map(b=>b.slice()),mounts});return mounts
}
// Ground plate only. The high camera, bracket and pole silhouette don't
// enlarge a road-level obstacle; paint and collision share these dimensions.
export const cameraFoot=[-5,-4,10,6];
export function cameraGroundFixtures(tile){
 const node=installation(tile);
 if(!node)return [];
 return directions.map((_,dir)=>{
  const {x,y}=cameraAt(node,dir),[a,b,w,h]=cameraFoot;
  return [x-tile.x+a,y-tile.y+b,w,h]
 });
}
export function instruction(node,now,orders=[],events=[],motionMs=now/50){
 for(const e of events){
  const b=assemblyBounds(e,now);
  if(b&&b.l<node.x+132&&b.r>node.x-132&&b.t<node.y+132&&b.b>node.y-132)
   return {mode:'人群过街',lights:[0,0]}
 }
 const order=orders.find(o=>o.key===node.key&&now>=o.at&&now<o.until);
 if(!order)return {mode:'自动',lights:signalPhase(motionMs)};
 if(now-order.at<100000||(order.scheduledEnd??order.until)-now<=100000)return {mode:'清空路口',lights:[0,0]};
 return {mode:order.mode,lights:[order.mode==='东西放行'?2:0,order.mode==='南北放行'?2:0]}
}
// Intersect the trajectory of the vehicle reference point with the painted
// approach bar, never the far side of the same intersection.
export function overLine(node,from,to){
 const dx=to.x-from.x,dy=to.y-from.y;
 const axis=Math.abs(dx)>=Math.abs(dy)?0:1;
 const u=axis?'y':'x',v=axis?'x':'y',d=Math.sign(to[u]-from[u]);
 if(!d)return;
 const bar=node[u]-(node.bars?.[axis]??128)*d;
 if((from[u]-bar)*d>=0||(to[u]-bar)*d<0)return;
 const ratio=(bar-from[u])/(to[u]-from[u]);
 const side=from[v]+(to[v]-from[v])*ratio;
 const lane=(side-node[v])*d*(axis?-1:1);
 if(lane<(axis?2:Math.max(2,node.median||0))||lane>(node.widths?.[axis]??72)-2)return;
 return {key:node.key,axis,dir:axis+(d<0?2:0),[u]:bar,[v]:Math.round(side),at:Math.round(from.at+(to.at-from.at)*ratio)}
}

// A sparse server wake-up and a driver watching the street must reach
// the same departure decision at the same half-second boundary.
export function departure(run,now,orders,events){
 if(run.go)return run.go;
 for(let t=run.arrive;t<=Math.min(now,run.arrive+1250000);t+=25000){
  const phase=instruction(run.node,t,orders,events);
  const ahead=instruction(run.node,t+65000,orders,events);
  if(phase.lights[0]===2&&ahead.lights[0]===2||
     run.rush&&t===run.arrive&&phase.mode==='自动'&&ahead.mode==='自动')return t
 }
}

// One visible leg of a freight run. The driver reaches the stop bar 1.2 s
// after pulling away. Both simulation and rendering use this trajectory.
export function vanPosition(run,now){
 if(now<run.arrive-120000||now>=run.arrive+1800000)return;
 const elapsed=now<run.arrive?now-run.arrive:Math.max(0,now-(run.go??Infinity));
 const dx=-(run.node.bars[0]+96)+elapsed*80/50000;
 if(dx>420)return;
 return {x:run.node.x+dx,y:run.node.y+36,at:now,style:run.style,paint:run.paint,angle:0,
  brake:now>=run.arrive&&now<(run.go??Infinity)}
}
