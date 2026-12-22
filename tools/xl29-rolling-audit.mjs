// Optional dense sampling of the next transit reservation on all eight lines.
// Timetable simulation only. No signal compliance or actual collisions inferred.
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {apricotLines} from '../site/city2d-apricot-lines.js';
import {surveyLine,cityRunAt} from '../site/city2d-apricot-network.js';
import {roadVehicleFootprint as footprint} from '../site/city2d-traffic.js';
import {createTransitPriority} from '../site/city2d-ambient-motion.js';

const duration=Number(process.env.XL29_ROLLING_MS);
assert.ok(Number.isSafeInteger(duration)&&duration>0);
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const cache=new Map();
assert.equal(apricotLines.length,8);

// Project the bus's oriented half extents onto both axes of the reservation.
function excess(box,pose){
 const dx=pose.x-box.x,dy=pose.y-box.y;
 const c=Math.abs(box.c*pose.c+box.s*pose.s),s=Math.abs(box.c*pose.s-box.s*pose.c);
 return Math.max(Math.abs(dx*box.c+dy*box.s)+pose.halfLength*c+pose.halfWidth*s-box.halfLength,
   Math.abs(dy*box.c-dx*box.s)+pose.halfLength*s+pose.halfWidth*c-box.halfWidth);
}
let checked=0;
for(const line of apricotLines){
 const task=surveyLine(world,line,cache);
 let step;
 do step=task.next();while(!step.done);
 const table=step.value;
 assert.ok(table,line.key);
 const base=table.policy.offset+table.policy.period;
 const priority=createTransitPriority();
 const sample=(_,t)=>cityRunAt(table,t,1);
 const opts={world,sample,footprint};
 let active=0,lowMotion=0,switches=0,frames=0;
 // 17 and 180 are coprime so successive frames cover every tick offset.
 for(let ms=0;ms<duration;ms+=17){
  const t=base+ms,bus=sample(null,t);
  frames++;
  const groups=priority([bus],t,opts);
  const end=(Math.floor(t/180)+1)*180,future=sample(null,end);
  if(future.route!==bus.route||future.vehicleId!==bus.vehicleId){switches++;continue}
  if(Math.hypot(bus.x-future.x,bus.y-future.y)<=1){lowMotion++;continue}
  const first=groups[0]?.[0];
  if(!first)assert.fail(JSON.stringify({line:line.key,t,reason:'missing reservation'}));
  for(const fraction of [.25,.5,.75]){
   const pose=footprint(sample(null,t+(end-t)*fraction));
   const over=excess(first,pose);
   if(!(over<=1e-6))assert.fail(JSON.stringify({line:line.key,t,fraction,over}));
  }
  active++;
 }
 assert.equal(frames,active+lowMotion+switches);
 checked+=active;
 console.log(JSON.stringify({line:line.number,frames,active,lowMotion,switches}));
}
assert.ok(checked>0,'No moving intervals sampled');
console.log({checked,poses:checked*3});
