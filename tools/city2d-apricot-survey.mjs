// Offline plan only. The native route and dwell never accelerate.
import {instruction,overLine} from '../site/city2d-junction.js';
import {scheduledBusAt} from '../site/city2d-bus-schedule.js';
import {stationaryRoadOverlap,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {compiledPhysicalBusAt} from '../site/city2d-physical-bus.js';
import {transitSize} from '../site/city2d-vehicles.js';
import {streetTrafficPace} from '../site/city2d-grid.js';
export const signalPeriod=10000/streetTrafficPace;
export const crossingBox=node=>({x:node.x,y:node.y,c:1,s:0,halfLength:node.bars[0],halfWidth:node.bars[1],level:'surface'});
export function crossings(service,nodes,step=10){
 if(!Number.isSafeInteger(step)||step<1||step>10)throw Error('invalid crossing resolution');
 const native={...service,extra:0,offset:0,period:service.route.cycleMs};
 const boxes=nodes.map(crossingBox),rows=[],active=new Map();
 let prior;
 for(let t=0;t<=native.period;t+=step){
  const b=roadVehicleFootprint(scheduledBusAt(t,native));
  b.at=t*50;
  for(const [j,box] of boxes.entries()){
   const hit=Math.abs(b.x-box.x)<box.halfLength+180&&Math.abs(b.y-box.y)<box.halfWidth+180&&stationaryRoadOverlap(b,box);
   if(hit&&!active.has(j))active.set(j,{node:nodes[j],hold:t-step,axis:Math.abs(b.c)>Math.abs(b.s)?0:1});
   if(prior&&active.has(j)){
    const cross=overLine(nodes[j],prior,b);
    if(cross)active.get(j).center=cross.at/50
   }
   if(!hit&&active.has(j)){
    rows.push({...active.get(j),clear:t});active.delete(j)
   }
  }
  prior=b
 }
 if(active.size||rows.some(r=>r.hold<0||!Number.isFinite(r.center)||r.center<=r.hold||r.center>=r.clear))throw Error('unverified crossing geometry');
 return rows.sort((a,b)=>a.hold-b.hold)
}
