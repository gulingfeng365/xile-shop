import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {driveSurface,clearDriveHull} from '../../site/city2d-drive-ground.js';
import {throughLane,followLane} from '../../site/city2d-streets.js';
import {models} from '../../site/city2d-vehicles.js';
import {roadVehicleFootprint,roadVehicleContact} from '../../site/city2d-traffic.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const tile=world.at(7893582,8349356); // actual 杏林大道 west taper (R136 terrain)
const u=220,dx=-4,dy=.12;
const start=[tile.x+u,tile.y+throughLane(tile,u,-1)];
const body=(x,y,angle)=>({...roadVehicleFootprint({x,y,angle,shape:'sedan'}),level:'surface'});
const nudge=(x,y,a,b)=>followLane(tile,x-tile.x,y-tile.y,a,b);
const error=(x,y)=>y-tile.y-throughLane(tile,x-tile.x,-1);

test('westward analogue microsteps follow the actual taper without losing lateral intent',()=>{
 assert.equal(tile.key,241552481);
 assert.equal(tile.avenue.road,'杏林大道');
 assert.equal(tile.avenue.edge,-1);
 let [x,y]=start;
 for(let i=0;i<20;i++){
  const [a,b]=nudge(x,y,dx,dy);
  assert.equal(a,dx);
  assert.equal(driveSurface(tile,x,y),'paved');
  assert.equal(clearDriveHull(world,models.sedan,x+a,y+b,Math.atan2(b,a)),true);
  x+=a;y+=b;
 }
 assert.equal(x,7893620);
 // R136 returned the literal [-4,.12] at all 20 steps in the original function.
 assert.ok(error(x,start[1]+20*dy)<-55);
 assert.ok(Math.abs(error(x,y)-2.4)<1e-6);
});

test('full manual steering and straight roads are unaffected; assisted swept hull still hits a same-layer vehicle',()=>{
 const [x,y]=start;
 assert.deepEqual(nudge(x,y,dx,.40),[dx,.40]);
 assert.deepEqual(nudge(x,y,0,.12),[0,.12]);
 const [a,b]=nudge(x,y,dx,0);assert.equal(a,dx);
 assert.ok(Math.abs(error(x+a,y+b))<1e-8); // old exact axis behavior
 const plain=world.at(tile.x+2*840+u,y);
 assert.ok(plain.avenue&&!plain.avenue.edge);
 assert.deepEqual(followLane(plain,u,y-plain.y,dx,dy),[dx,dy]);

 const [ux,uy]=nudge(x,y,dx,dy),heading=Math.atan2(uy,ux);
 const prev=body(x,y,heading),next=body(x+ux,y+uy,heading);
 const other={...body(x+headingCos(heading,89),y+headingSin(heading,89),heading),id:'fixture-ordinary'};
 assert.equal(roadVehicleContact([other],prev,next)?.id,'fixture-ordinary');
 assert.equal(roadVehicleContact([{...other,level:'underpass'}],prev,next),null);
});
function headingCos(a,d){return Math.cos(a)*d}
function headingSin(a,d){return Math.sin(a)*d}
