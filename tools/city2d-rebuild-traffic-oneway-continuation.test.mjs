import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {roadVehicleFootprint,flows} from '../site/city2d-traffic.js';
import {createStreetNetwork} from '../site/city2d-rebuild-streets.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {streetX,streetY,lane} from '../site/city2d-rebuild-block.js';
import {streetTop,streetInset,streetRow} from '../site/city2d-grid.js';

// Use the original segment builder and measuredTile (including intersecting
// open roads). A temporary source pause must not erase the lane rules.
const i=20,j=20,cx=streetX(i),cy=streetY(j);
function scene(axis,d){
 const network=createStreetNetwork({at:()=>null,around:()=>[],external:()=>true,
  rules:(id,u,v,a)=>a===axis&&u===i-(axis===0&&d<0?1:0)&&v===j-(axis===1&&d<0?1:0)?[d>0?'reverse-only':'forward-only']:[]});
 const tiles=new Map();
 const ground={lookup:(u,v)=>({bounds:[u*840,streetTop(v),840,560+streetInset(v)],changed:true}),segment:network.segment};
 const world={at:(x,y)=>{const u=Math.floor(x/840),v=streetRow(y),key=u+','+v;
  if(!tiles.has(key))tiles.set(key,measuredTile(ground,{around:()=>[]},u,v));return tiles.get(key);}};
 const footprint=v=>({...roadVehicleFootprint(v),level:'surface',route:v.route});
 const car=(position,sign=d,travelAxis=axis)=>({route:(travelAxis?'v':'h')+'20/42/'+sign,axis:travelAxis,d:sign,spin:0,
  x:cx+(travelAxis?-sign*lane/2:position),y:cy+(travelAxis?position:sign*lane/2),angle:travelAxis?sign*Math.PI/2:sign>0?0:Math.PI,shape:'compact'});
 return {world,footprint,car,args:{world,footprint,isVisible:()=>true,resumeGround:()=>true}};
}
for(const axis of [0,1])for(const d of [-1,1])test('retained '+(axis?'vertical':'horizontal')+' car respects the '+d+' prohibited arm after nominal loss',()=>{
 const {world,car,args,footprint}=scene(axis,d),advance=createAmbientMotion(),u=axis?'y':'x',center=axis?cy:cx;
 const tile=world.at(cx,cy);
 assert.equal(tile.rebuild.through(axis,d),false);
 assert.equal(tile.rebuild.through(axis,-d),true);
 for(let t=0;t<16000;t+=500)assert.ok(flows(tile,t).every(v=>v.axis!==axis||v.d!==d),'nominal stream already obeys the rule');
 const initial=car(-d*110);
 const [entered]=advance([initial],0,args);
 assert.ok(entered,'legal inbound arm before the junction can still be occupied');
 let after=entered;
 for(let n=1;n<=80;n++){const row=advance([],n*50,args);assert.equal(row.length,1);after=row[0];}
 const nose=(after[u]-center)*d+footprint(after).halfLength;
 assert.ok((after[u]-entered[u])*d>15,'can approach along the legal part');
 assert.ok(nose<=.05,'forbidden nose position '+nose);
 assert.equal(after.stopped,true);assert.equal(after.route,entered.route);
});
test('permitted opposite direction and orthogonal traffic keep moving through an otherwise restricted junction',()=>{
 for(const [axis,d] of [[0,-1],[1,1],[1,-1]]){
  const {car,args}=scene(0,1),v=car(-d*90,d,axis),run=createAmbientMotion(),u=axis?'y':'x',origin=axis?cy:cx;
  const start=run([v],0,args);assert.ok(start.length);
  let current;for(let n=1;n<=44;n++)current=run([],n*50,args)[0];
  assert.ok((current[u]-origin)*d>60);assert.equal(current.route,v.route);
 }
});
