// Offline R357 route geometry. No user sessions, clock bindings or scene writes.
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {apricotLines} from '../site/city2d-apricot-lines.js';
import {surveyLine,cityRunAt} from '../site/city2d-apricot-network.js';
import {roadVehicleFootprint as footprint} from '../site/city2d-traffic.js';
import {createTransitPriority} from '../site/city2d-ambient-motion.js';
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const cache=new Map();
let runs=0,checked=0,stops=0;
for(const line of apricotLines){
 const task=surveyLine(world,line,cache);
 let step;do step=task.next();while(!step.done);
 const table=step.value;
 assert.ok(table,'missing survey '+line.key);
 const base=table.policy.offset+table.policy.period;
 const priority=createTransitPriority();
 const sample=(_,t)=>cityRunAt(table,t,1);
 for(const run of table.runs){
  runs++;
  const first=base+run.close,last=base+run.arrival;
  for(const fraction of [.01,.1,.25,.5,.75,.9,.99]){
   const t=Math.floor(first+(last-first)*fraction)+.25;
   const next=Math.ceil(t/180)*180;
   const bus=sample(null,t),future=sample(null,next);
   if(!bus||!future||bus.route!==future.route)continue;
   const groups=priority([bus],t,{world,sample,footprint});
   const dx=future.x-bus.x,dy=future.y-bus.y;
   if(Math.hypot(dx,dy)<=1){stops++;continue}
   const body=groups[0]?.[0];
   assert.ok(body,JSON.stringify({line:line.key,run:run.r.key,t,dx,dy}));
   // The first reservation is centred on the current and next grid poses.
   assert.ok(Math.abs(body.x-bus.x-dx/2)<.00001&&Math.abs(body.y-bus.y-dy/2)<.00001,
    JSON.stringify({line:line.key,run:run.r.key,t,dx,dy}));
   checked++
  }
 }
}
assert.equal(runs,324);
assert.ok(checked>1000);
console.log({lines:apricotLines.length,runs,checked,stops});
