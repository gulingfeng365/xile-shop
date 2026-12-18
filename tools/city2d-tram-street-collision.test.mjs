import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {flows,roadVehicleFootprint,junctionTraffic,stationaryRoadOverlap,ordinaryApproachGuard,createRoadClearance} from '../site/city2d-traffic.js';
import {avenues} from '../site/city2d-corridors.js';
import {trackScene} from '../site/city2d-boulevard.js';
import {installation,instruction} from '../site/city2d-junction.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';

const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const solids=map.match(/^   const solid=(\[\.\.\.obstacles,[\s\S]*?\]);/m)?.[1];
assert.ok(solids,'street draw supplies its own collision inputs');
const getSolids=Function('actors','obstacles','localBuses','localRoadBody','world63OwnerPlay','return '+solids);

test('an actual cross-street car yields to the drawn surface tram and crosses after it clears',()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const q=avenues.find(x=>x.city===0&&x.tram),i=q.left+4,j=q.j;
 const tile=world.at(i*width,originY(j)), north=world.at(i*width,originY(j-1)),node=installation(tile);
 assert.equal(tile.key,241552485);assert.ok(tile.avenue.tram);
 assert.ok(!tile.network?.tunnel);
 const now=27625,v=flows(north,now).find(v=>v.route==='v9401/11593/1');
 assert.ok(v);assert.equal(v.axis,1);assert.equal(v.d,1);
 const order={key:node.key,at:now*50-1000,until:(now+12000)*50,mode:'南北放行'};
 const rules=t=>new Map([[tile,{node,...instruction(node,t*50,[order])}]]);
 const queue=junctionTraffic(),ambient=createAmbientMotion(),clearance=createRoadClearance();
 const ctx=new Proxy({}, {get:(o,p)=>p==='orbit'?0:(()=>{})});
 const footprint=v=>({...roadVehicleFootprint(v),level:'surface'});
 let firstOverlap=null,sawHold=false,crossed=false,lastY=v.y;
 const visible=p=>Math.abs(p.x-node.x)<450&&Math.abs(p.y-node.y)<430;
 for(let t=now;t<=now+8500;t+=25){
  const actors=[],rule=rules(t);
  trackScene(ctx,tile,t,undefined,actors,rule.get(tile).lights);
  const trams=actors.map(a=>a.tramBody).filter(Boolean);
  const solid=getSolids(actors,[],[],footprint,true);
  assert.deepEqual(getSolids(actors,[],[],footprint,false),[]);
  const raw=queue(t===now?[v]:[],rule,t,world,visible);
  const cars=ambient(clearance(raw,solid,t,footprint,null,world),t,{world,footprint,solid,
   canAdvance:ordinaryApproachGuard(rule),isVisible:visible});
  const car=cars.find(p=>p.route===v.route);if(!car)continue;
  if(firstOverlap===null&&trams.some(q=>stationaryRoadOverlap(footprint(car),q)))firstOverlap=t;
  if(car.brake&&Math.abs(car.y-lastY)<.01&&car.y>tile.y+200&&car.y<tile.y+280)sawHold=true;
  if(car.y>tile.y+465)crossed=true;
  lastY=car.y;
 }
 assert.equal(firstOverlap,null);
 assert.ok(sawHold,'the same car waits outside the tram outline');
 assert.ok(crossed,'the same route ID continues after the tram passes');
});
