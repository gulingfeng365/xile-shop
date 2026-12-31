// Positive evidence for one released *scheduled* public bus, not a
// collision authority, seat ledger, player vehicle or complete scene.
// Only a trusted server caller may request this read; no HTTP mount.
import {national} from '../../site/city2d-grid.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {regionalCityBuses} from '../../site/city2d-regional-bus.js';
import {federalAvenueBus} from '../../site/city2d-federal-bus.js';
import {roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {readClock} from './worker.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';

const spec=federalAvenueBus,vehicle=spec.key+':vehicle';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const sameFields=(a,b)=>a?.epoch===b?.epoch&&a?.version===b?.version&&a?.signature===b?.signature;
const regionBounds=Object.freeze({left:spec.bounds.west,top:spec.bounds.north,right:spec.bounds.east,bottom:spec.bounds.south});
const validBounds=b=>b&&['left','top','right','bottom'].every(k=>Number.isFinite(b[k]))&&b.left<=b.right&&b.top<=b.bottom;
const intersects=(body,b)=>{
 const x=Math.abs(body.c)*body.halfLength+Math.abs(body.s)*body.halfWidth;
 const y=Math.abs(body.s)*body.halfLength+Math.abs(body.c)*body.halfWidth;
 return body.x+x>=b.left&&body.x-x<=b.right&&body.y+y>=b.top&&body.y-y<=b.bottom
};
async function groundAt(env,key){
 if(!national||!key||!nat(key.worldVersion)||!key.worldVersion||typeof key.epoch!=='string'||
  !key.epoch||!nat(key.worldMs)||!nat(key.motionMs)||!nat(key.revision))return null;
 try{
  const c=await readClock(env),delta=c.motionMs-key.motionMs;
  // Match the existing bounded regional observation window; never
  // reconstruct a missing, future, rewound or long-expired clock frame.
  if(c.protocol!==dualPhaseV1||c.paused||c.revision!==key.revision||delta<0||delta>250||key.worldMs>c.worldMs||
     Math.abs(c.worldMs-key.worldMs-delta*c.rate)>c.rate+1)return null;
  return await readMunicipalRoadGround(env.XILE_DB,key)
 }catch{return null}
}
function build(roads){
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});world.syncWorks(roads.records);
 const revision=world.busGroundRevision(),bus=regionalCityBuses({specs:[spec]});
 const x=(regionBounds.left+regionBounds.right)/2,y=(regionBounds.top+regionBounds.bottom)/2;
 // Use the actual shipped regional survey (including its approach/curb
 // gates and full route envelope). Bounded cold work; cache only this line.
 let steps=0,rounds=0;
 while(bus.state(world,x,y)==='validating'&&rounds++<128&&steps<32768){
  const n=bus.pump(world,{x,y,budgetMs:12,maxSteps:Math.min(4096,32768-steps)});
  if(!n)break;
  steps+=n;
 }
 if(bus.state(world,x,y)!=='operating'||world.busGroundRevision()!==revision)return null;
 const services=bus.services(world);
 if(services.length!==2||services.some(s=>s.line?.route!==spec.key||s.line.mode!=='公交'))return null;
 return {world,revision,bus}
}
export function createScheduledPublicBusReader(env){
 let cache=null;
 return async function read(key,bounds=regionBounds){
  if(!validBounds(bounds))return null;
  const roads=await groundAt(env,key);
  if(!roads)return null;
  try{
   const identity=JSON.stringify([roads.epoch,roads.signature]);
   if(cache?.identity!==identity){
    cache=null;
    const state=build(roads);
    if(!state)return null;
    cache={...state,identity};
   }
   const state=cache;
   const bus=state.bus.at(state.world,key.motionMs,spec.key);
   const hull=roadVehicleFootprint(bus);
   if(!bus?.bus||bus.route!==spec.key||bus.vehicleId!==vehicle||
      bus.groundRevision!==state.revision||state.world.busGroundRevision()!==state.revision||
      !nat(bus.cycle)||!hull||![hull.halfLength,hull.halfWidth].every(x=>Number.isFinite(x)&&x>0))return null;
   const body={id:vehicle,route:spec.key,vehicleId:vehicle,kind:'bus',level:'surface',
    mode:'公交',cycle:bus.cycle,stopped:bus.stopped===true,...hull};
   if(![body.x,body.y,body.c,body.s].every(Number.isFinite)||!intersects(body,regionBounds))return null;
   // The clock and actual committed road revision must still describe the
   // same frame after compilation. A late ground mutation is not a sample.
   if(!sameFields(roads,await groundAt(env,key)))return null;
   return Object.freeze({epoch:key.epoch,worldVersion:key.worldVersion,worldMs:key.worldMs,
    motionMs:key.motionMs,revision:key.revision,partition:'city0-federal-avenue-scheduled-v1',
    evidence:'certified-timetable-pose',complete:false,groundRevision:state.revision,
    roadVersion:roads.version,vehicles:Object.freeze(intersects(body,bounds)?[Object.freeze(body)]:[])});
  }catch{return null}
 }
}
