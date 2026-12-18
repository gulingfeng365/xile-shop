// Focused R134 replay; baseline 212489ea6de8b7d9361965fc79e8dfb952b6ee62.
// In the preceding diagnostic sweep, Apricot North 6 (140428.449 ms/cycle)
// and Silver Ginkgo 1 (52101.636 ms/cycle) each ran two loops at 100 ms
// covering the active bus tile and its eight neighboring sample tiles.
// We looked only for real same-level cars with a forward nominal request,
// no nominal stop/brake, a permitted approach, and >=1100 ms actual hold.
// Neither sampled route had a pair simultaneously swept into one another
// without an initial overlap. This is not a proof against all deadlocks:
// sample cadence, other factor/rail combinations, closures, manually
// controlled vehicles, and actual website frames are outside this evidence.
// The emitted exact co-hold below DID occur; it is one conflict with the
// physical bus, not a reason to weaken pavement occupancy/priority.
import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {compileApricotBus,apricotBusAt} from '../../site/city2d-physical-bus.js';
import {flows,ordinaryApproachGuard,roadVehicleFootprint,junctionTraffic,createRoadClearance,stationaryRoadOverlap,roadVehicleContact} from '../../site/city2d-traffic.js';
import {arterialHalf} from '../../site/city2d-network.js';
import {express,rail} from '../../site/city2d-corridors.js';
import {installation,instruction} from '../../site/city2d-junction.js';
import {createAmbientMotion,createTransitPriority} from '../../site/city2d-ambient-motion.js';

const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
assert.equal(process.env.CITY_NATIONAL,'1');
const route=compileApricotBus(w);
const inTunnel=(tile,u,v,angle)=>{
 if(tile?.lake){const east=Math.abs(Math.cos(angle))>.7;return east?u-tile.x>68&&u-tile.x<772:v-tile.y>68&&v-tile.y<652}
 return !!tile?.network?.tunnel&&Math.abs(u-tile.x-420)<arterialHalf&&Math.abs(v-tile.y-rail.mid)<express.half&&Math.abs(Math.sin(angle))>.7
};
const fp=v=>{const b=roadVehicleFootprint(v);return b?{...b,level:inTunnel(w.at(v.x,v.y),v.x,v.y,v.angle??0)?'underpass':'surface',route:v.route}:null};

test('R134 Apricot 6 road: two simultaneous stops are hard bus occupancy, not mutual sedan yielding',()=>{
 const amb=createAmbientMotion(),reserved=createTransitPriority(),clear=createRoadClearance(),queues=junctionTraffic();
 const routes=['h11617/9401/1','h11617/9407/-1'];
 let previous=new Map(),stalled=new Map(),proof;
 for(let t=0;t<=30600;t+=100){
  const bus=apricotBusAt(t,route);
  const tiles=[...new Set([-840,0,840].flatMap(a=>[-720,0,720].map(b=>w.at(bus.x+a,bus.y+b))).filter(Boolean))];
  const acts=tiles.flatMap(q=>flows(q,t)).filter(v=>!v.bus&&v.route&&Math.hypot(v.x-bus.x,v.y-bus.y)<840);
  const rules=new Map();
  for(const tile of tiles){
   const node=installation(tile),rule=node?.signal&&instruction(node,t*50);
   if(rule)rules.set(tile,{...rule,node});
  }
  const targets=queues(acts,rules,t,w,v=>Math.hypot(v.x-bus.x,v.y-bus.y)<840),fixed=[fp(bus)];
  const groups=reserved([bus],t,{world:w,sample:(_r,u)=>apricotBusAt(u,route),footprint:fp});
  const wanted=clear(targets,fixed,t,fp,null,w),legal=ordinaryApproachGuard(rules);
  const cars=amb(wanted,t,{world:w,footprint:fp,solid:fixed,busPriority:groups,canAdvance:legal,
   isVisible:v=>Math.hypot(v.x-bus.x,v.y-bus.y)<840});
  const current=new Map(cars.map(v=>[v.route,v])),requested=new Map(wanted.map(v=>[v.route,v]));
  for(const id of routes){
   const v=current.get(id),q=requested.get(id),prior=previous.get(id);
   if(!prior||!v||!q||q.brake||q.stopped||!v.brake||Math.hypot(prior.x-v.x,prior.y-v.y)>.05||
      Math.hypot(q.x-v.x,q.y-v.y)<12||!legal(q,fp(prior),fp(q))){stalled.delete(id);continue}
   if(!stalled.has(id))stalled.set(id,t);
  }
  if(t===30600)proof={t,current,requested,bus:fixed[0],groups};
  previous=current;
 }
 const [a,b]=routes.map(id=>proof.current.get(id));
 const [ta,tb]=routes.map(id=>fp(proof.requested.get(id)));
 const A=fp(a),B=fp(b);
 assert.deepEqual(routes.map(id=>stalled.get(id)),[28500,29500]);
 assert.deepEqual([a,b].map(v=>w.at(v.x,v.y).key),[241989897,241989897]);
 assert.equal(A.level,'surface');assert.equal(B.level,'surface');assert.equal(proof.bus.level,'surface');
 assert.ok(a.brake&&b.brake);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>172);
 assert.equal(stationaryRoadOverlap(A,B),false);
 assert.equal(roadVehicleContact([B],A,ta),null);
 assert.equal(roadVehicleContact([A],B,tb),null);
 assert.equal(roadVehicleContact([proof.bus],A,ta),proof.bus);
 assert.equal(roadVehicleContact([proof.bus],B,tb),proof.bus);
 assert.ok(proof.groups.some(group=>group.some(z=>roadVehicleContact([z],A,ta))));
 assert.ok(proof.groups.some(group=>group.some(z=>roadVehicleContact([z],B,tb))));
});
