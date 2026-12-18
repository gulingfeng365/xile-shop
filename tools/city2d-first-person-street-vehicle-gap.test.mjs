import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
globalThis.devicePixelRatio=1;
const {region,simulate,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {corridorFlow}=await import('../site/city2d-boulevard.js');
const {drawTraffic,roadVehicleFootprint,pedestrianVehicleBlocked}=await import('../site/city2d-traffic.js');
const {perspectiveView}=await import('../site/city2d-perspective.js');
const {models}=await import('../site/city2d-vehicles.js');
const world=expand(region(simulate(0)),0,()=>{});
const tile=world.at(9398*840+400,originY(11596)+240);
assert.equal(tile.key,241552482);
const vehicle=corridorFlow(tile,9300).find(q=>q.route==='a11596/2/0/-1');
assert.equal(vehicle?.shape,'v-silver');
const hull=roadVehicleFootprint(vehicle),x=vehicle.x+135,y=vehicle.y;
function recording(){
 const fills=[],ops=[];
 const brush=new Proxy({globalAlpha:1,orbit:0,createLinearGradient:()=>({addColorStop(){}}),
  fill(){fills.push(brush.fillStyle)},fillRect(){fills.push(brush.fillStyle)},translate(...p){ops.push(p)}},
  {get(o,k){return k in o?o[k]:()=>{}}});
 return {brush,fills,ops};
}
test('street paint recognizes the sampled actual car and a walk toward it is physically blocked',()=>{
 const {brush,fills,ops}=recording();
 drawTraffic(brush,[vehicle],9300);
 assert.ok(fills.length>15);
 assert.ok(ops.find(([u,v])=>u===vehicle.x&&v===vehicle.y));
 assert.equal(pedestrianVehicleBlocked([hull],x,y,vehicle.x,y),true);
 assert.equal(pedestrianVehicleBlocked([hull],x,y,vehicle.x,y-hull.halfWidth-85),false);
});
test('street first-person queues the same real car between a far witness and a near witness',()=>{
 // Map and sampled vehicle are real. Witnesses and canvas are fixtures.
 const {brush,fills}=recording();
 const canvas={dataset:{},getBoundingClientRect:()=>({width:320,height:462}),getContext:()=>brush};
 const eye=perspectiveView(canvas,{initial:Math.PI,
  figure:(c,u,v,color)=>{c.fillStyle=color;c.fillRect(0,0,1,2)},canSee:()=>true});
 const far={x:vehicle.x-hull.halfLength-30,y,color:'#6555ff'};
 const near={x:vehicle.x+hull.halfLength+13,y,color:'#ffd665'};
 for(const p of [near,far])assert.equal(pedestrianVehicleBlocked([hull],p.x,p.y,p.x,p.y+10),false);
 const [,,,,,,,,roofRear,roofFront]=models[vehicle.shape];
 const eyeHeight=1.56*24,belt=13,roofCentre=vehicle.x-(roofRear+roofFront)/2;
 const z=eyeHeight+(belt-eyeHeight)*(x-roofCentre)/(x-far.x);
 assert.ok(z>0&&z<models[vehicle.shape][3]);
 const frame={x,y,room:'street',world,people:[near,far],props:[],t:9300,night:false};
 const real={...hull,kind:'car',level:'surface',shape:vehicle.shape,color:vehicle.color};
 const paint=(roadVehicles,t,room='street')=>{
  fills.length=0;eye.frame({...frame,room,roadVehicles,t});return fills.slice();
 };
 const missing=paint([],9300),painted=paint([real],9360);
 const first=painted.indexOf(real.color),last=painted.lastIndexOf(real.color);
 assert.equal(missing.includes(real.color),false);
 assert.ok(painted.indexOf(far.color)>0&&first>painted.indexOf(far.color));
 assert.ok(last<painted.indexOf(near.color));
 assert.ok(painted.length>missing.length+4);
 assert.deepEqual(paint([{...real,level:'underpass'}],9420),missing);
 assert.deepEqual(paint([{...real,kind:'bus',bus:true}],9480),missing);
 assert.deepEqual(paint([{...real,x:x+800}],9540),missing);
 assert.deepEqual(paint([real],9600,'shop:1'),paint([],9660,'shop:1'));
 const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(map,/drawTraffic\(ctx,\[v\],t/);
 assert.match(map,/if\(!visualOnly\)\{[\s\S]{1,250}addRoadBody\(v,true\)/);
 assert.match(map,/perspective\.frame\(\{x,y,room:place,world,people,props,roadVehicles:visibleRoadScenes,item:/);
 console.log({tile:tile.key,route:vehicle.route,dimensions:[hull.halfLength,hull.halfWidth],
  z,bodyColorFirst:first,bodyColorLast:last,far:painted.indexOf(far.color),near:painted.indexOf(near.color),
  extra:painted.length-missing.length});
});
