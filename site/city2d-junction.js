// Street time is wall milliseconds. Evidence and orders use shared world milliseconds.
import {layout,signalPhase} from './city2d-streets.js';
import {assemblyBounds} from './city2d-associations.js';

export const directions=['向东','向南','向西','向北'];
export function crossing(tile){
 if(!tile||tile.avenue||tile.network?.closed||tile.network?.spine)return;
 const {cx,cy,signal}=layout(tile);
 if(signal)return {key:tile.x+'-'+tile.y,x:tile.x+cx,y:tile.y+cy}
}
export function instruction(node,now,orders=[],events=[]){
 for(const e of events){
  const b=assemblyBounds(e,now);
  if(b&&b.l<node.x+132&&b.r>node.x-132&&b.t<node.y+132&&b.b>node.y-132)
   return {mode:'人群过街',lights:[0,0]}
 }
 const order=orders.find(o=>o.key===node.key&&now>=o.at&&now<o.until);
 if(!order)return {mode:'自动',lights:signalPhase(now/50)};
 if(now-order.at<100000||order.until-now<=100000)return {mode:'清空路口',lights:[0,0]};
 return {mode:order.mode,lights:[order.mode==='东西放行'?2:0,order.mode==='南北放行'?2:0]}
}
// Intersect the trajectory of the vehicle reference point with the painted
// approach bar, never the far side of the same intersection.
export function overLine(node,from,to){
 const dx=to.x-from.x,dy=to.y-from.y;
 const axis=Math.abs(dx)>=Math.abs(dy)?0:1;
 const u=axis?'y':'x',v=axis?'x':'y',d=Math.sign(to[u]-from[u]);
 if(!d)return;
 const bar=node[u]-128*d;
 if((from[u]-bar)*d>=0||(to[u]-bar)*d<0)return;
 const ratio=(bar-from[u])/(to[u]-from[u]);
 const side=from[v]+(to[v]-from[v])*ratio;
 const lane=(side-node[v])*d*(axis?-1:1);
 if(lane<2||lane>69)return;
 return {key:node.key,axis,dir:axis+(d<0?2:0),[u]:bar,[v]:Math.round(side),at:Math.round(from.at+(to.at-from.at)*ratio)}
}
