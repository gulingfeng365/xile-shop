import test from 'node:test';
import assert from 'node:assert/strict';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {roadVehicleFootprint} from '../site/city2d-traffic.js';

for(const d of [-1,1])test('coach yields before the centre reaches a closed tile '+d,()=>{
 const closed={x:0,y:0,dy:160,network:{closed:d}};
 const edge=d>0?0:720;
 const prev={x:0,y:-720*d,dy:160};
 const world={at:(x,y)=>(y-edge)*d>=0?closed:prev};
 const side={x:420-36*d,y:440,axis:0,d:1,route:'h10/200/1',shape:'sedan',angle:0,stopped:true};
 const coach={x:420-36*d,y:edge-d*28,axis:1,d,route:'v10/300/'+d,angle:d*Math.PI/2,shape:'v-coach'};
 // A northbound coach has 280 units from tile edge to centre.
 // For the opposite direction test at the matching 280-unit edge.
 if(d>0){closed.dy=0;closed.y=0;side.y=280}
 const motion=createAmbientMotion();
 const opts={world,footprint:c=>({...roadVehicleFootprint(c),route:c.route,kind:'car',level:'surface'})};
 const start=motion([side,coach],0,opts);
 assert.equal(start.length,2);
 let pose;
 for(let f=1;f<=20;f++){
  const cars=motion([side,{...coach,y:coach.y+d*8*f}],f*40,opts);
  pose=cars.find(c=>c.route===coach.route);
  assert.ok(pose);
  assert.ok((pose.y-edge)*d+roadVehicleFootprint(pose).halfLength<=280-158,JSON.stringify(pose))
 }
 for(let f=21;f<=40;f++)pose=motion([{...coach,y:coach.y+d*8*f}],f*40,opts).find(c=>c.route===coach.route);
 assert.ok((pose.y-edge)*d>0)
});
