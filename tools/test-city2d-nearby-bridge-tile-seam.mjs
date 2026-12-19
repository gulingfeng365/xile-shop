// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-nearby-bridge-tile-seam.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {avenues} from '../site/city2d-corridors.js';
import {bridgePoint} from '../site/city2d-boulevard.js';
import {footbridgeRoute,footbridgeEntryReady,advanceFootbridge} from '../site/city2d-footbridge-nav.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {footGait} from '../site/city2d-journey-guide.js';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const main=avenues.find(a=>a.road==='杏林大道'),tile=world.at((main.left+1)*width,originY(main.j));
const N=bridgePoint(tile,0),S=bridgePoint(tile,1),walkable=(x,y)=>!blocker('street',x,y,world,true);
const north={x:7894284,y:8349042},south={x:7894424,y:8349583};
assert.equal(world.at(north.x,north.y).key,241552481);assert.equal(world.at(south.x,south.y).key,241552482);
assert.ok(world.at(north.x,north.y).avenue.road===tile.avenue.road&&world.at(north.x,north.y)!==tile);
const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const extract=(a,b)=>{const i=map.indexOf(a),j=map.indexOf(b,i+1);assert.ok(i>=0&&j>i);return map.slice(i,j)};
let calls=[];
const api={world,walkable,footbridgeRoute,footbridgeEntryReady,advanceFootbridge,walkingConnectionDistance,footGait,
 roadBodies:[],paused:()=>false,manualLakeFooting:()=>false,indoor:()=>false,canPlanAtFeet:()=>true,document:{hidden:false},
 clearInput(){},stop(){},tell(){},canvas:{dataset:{}},$(){return {}},refresh(){},pedestrianVehicleBlocked:()=>false,
 transitGuide:{cancel(){},start(_name,_mode,p){calls.push(p);setMarker(p);return true}}};
let setMarker;
const app=Function(...Object.keys(api),`let x,y,bridgeRide=null,bridgeApproach=null,waypoint=null,phase=0,running=false,stride,
 down=new Set(),frameSprintSeconds=0,footPaceThisFrame=0,wasMoving=false,exerting=false,sprintedThisFrame=false;
 const setWaypoint=p=>{waypoint=p};
 `+extract('function updateBridgeApproach(','const walkingSheetOpen=')+extract('function walkBridge(','function marketHere(')
 +`return {place(a){({x,y}=a)},route:guideWalkingDestination,advance:walkBridge,approach:updateBridgeApproach,
  setWaypoint,state:()=>({ride:bridgeRide,queued:bridgeApproach,waypoint,x,y})}`)(...Object.values(api));
setMarker=app.setWaypoint;

for(const [from,to,entry,exit,dir] of [[north,south,N,S,1],[south,north,S,N,-1]]){
 calls=[];app.place(from);app.route('原地点',to.x,to.y);
 assert.equal(app.state().queued?.route.dir,dir);
 assert.deepEqual([calls[0].x,calls[0].y],[entry.x,entry.y]);assert.equal(calls[0].exactFootPoint,true);
 assert.equal(app.state().ride,null,'cannot enter the bridge from the adjacent tile');
 assert.ok(Number.isFinite(walkingConnectionDistance(from,entry,{width:world.w,walkable})));
 app.place(entry);app.approach(false);assert.equal(app.state().ride?.dir,dir);
 for(let n=0;n<2000&&app.state().ride;n++)app.advance(.05);
 assert.equal(app.state().ride,null);assert.deepEqual([app.state().x,app.state().y],[exit.x,exit.y]);
 assert.deepEqual([calls[1].x,calls[1].y],[to.x,to.y],'preserves the exact destination after the actual opposite stairs');
}
calls=[];app.place(north);app.route('同侧',N.x+24,N.y);assert.equal(app.state().queued,null);
assert.equal(calls[0].exactFootPoint,undefined);
calls=[];const farther={x:tile.x-180,y:N.y};app.place(farther);app.route('较远',south.x,south.y);
assert.equal(app.state().queued,null,'the expansion does not grab another long crossing');
console.log(JSON.stringify({bridge:tile.key,north,south,first:'north-to-south',second:'south-to-north',arrivalPolicy:'exact walking target'}));
