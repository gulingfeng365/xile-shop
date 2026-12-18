import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import * as traffic from '../site/city2d-traffic.js';
import {avenues} from '../site/city2d-corridors.js';
import {trackScene} from '../site/city2d-boulevard.js';
import {installation,instruction} from '../site/city2d-junction.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {camera} from '../site/city2d-orbit.js';

const kind=process.argv[2]??'base';
const opts={
 base:{},closure:{closure:true,booking:true},tram:{tram:true},
 fringe:{fringe:true},horizontal:{fringe:true,horizontal:true},all:{fringe:true,tram:true,closure:true,booking:true},
 'all-open':{fringe:true,tram:true}
}[kind];
assert.ok(opts);
const {flows,roadVehicleFootprint,junctionTraffic,stationaryRoadOverlap,ordinaryApproachGuard,createRoadClearance,responseTraffic,ambientCarFringe}=traffic;
if(opts.fringe)assert.equal(typeof ambientCarFringe,'function','apply the fringe candidate in a throwaway checkout first');
const world=region(simulate(0));expand(world,0,()=>{});
const avenue=avenues.find(x=>x.city===0&&x.tram),i=avenue.left+4,j=avenue.j;
const tile=world.at(i*width,originY(j)),north=world.at(i*width,originY(j-1)),node=installation(tile);
const start=27625,id='v9401/11593/1';
assert.equal(tile.key,241552485);
const trueNorth=flows(north,start).find(v=>v.route===id);
assert.ok(trueNorth&&trueNorth.axis===1&&trueNorth.d===1);
const order={key:node.key,at:start*50-1975*50,until:(start+12000)*50,mode:'南北放行'};
const rule=t=>new Map([[tile,{node,...instruction(node,t*50,[order])}]]);
const cam=camera(0,node.x,tile.y+300,640,600,1,320-node.x,-tile.y);
assert.equal(cam.top,tile.y);
const ctx=new Proxy({}, {get:(o,p)=>p==='orbit'?0:(()=>{})});
const footprint=p=>({...roadVehicleFootprint(p),level:'surface'});
const queue=junctionTraffic(),ambient=createAmbientMotion(),clearance=createRoadClearance();
let firstOverlap=null,frames=0,initial=null,prior=null;
for(let t=start;t<start+5000;t+=25){
 const actors=[];trackScene(ctx,tile,t,undefined,actors,rule(t).get(tile).lights);
 const trams=actors.map(v=>v.tramBody).filter(Boolean),normal=flows(tile,t);
 const fringe=opts.fringe?ambientCarFringe(world,cam,t,normal).filter(q=>!opts.horizontal||q.axis===0):[];
 if(t===start)initial={normal:normal.some(v=>v.route===id),fringe:fringe.some(v=>v.route===id)};
 const raw=queue(normal.concat(fringe),rule(t),t,world,()=>true);
 const suppressed=new Set(),closed=opts.closure&&t>=29000&&t<29200;
 const scheduled=responseTraffic(raw,[],closed?[{l:node.x-85,r:node.x+46,t:tile.y+410,b:tile.y+480}]:[],opts.booking?suppressed:undefined);
 const solid=opts.tram?trams:[];
 const cars=ambient(clearance(scheduled,solid,t,footprint,null,world),t,{world,footprint,solid,suppressedRoutes:opts.booking?suppressed:undefined,canAdvance:ordinaryApproachGuard(rule(t)),isVisible:()=>true});
 const pose=cars.find(x=>x.route===id);if(!pose)continue;
 frames++;
 const hit=trams.find(q=>stationaryRoadOverlap(footprint(pose),q));
 if(hit){firstOverlap={t,car:[pose.x,pose.y],wasAlreadyStationary:prior?.y===pose.y,tram:[hit.x,hit.y],suppressed:[...suppressed]};break}
 prior=pose;
}
console.log(JSON.stringify({kind,initial,frames,firstOverlap}));
