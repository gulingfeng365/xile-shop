// CITY_NATIONAL=1 node tools/verify-tram-crossings.mjs [--all] [--queues] [--long] [--blocked-exit] [--step=40] [--phases=8]
// Inject through-cars into the map, signal and two motion passes.
import assert from 'node:assert/strict';
import {trackScene,tramPriority} from '../site/city2d-boulevard.js';
import {avenues,corridor,rail} from '../site/city2d-corridors.js';
import {planRoads} from '../site/city2d-network.js';
import {roadSignalGround,signalPhase} from '../site/city2d-streets.js';
import {createRoadClearance,ordinaryApproachGuard,roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {streetTop} from '../site/city2d-grid.js';
const ctx=new Proxy({orbit:0},{get:(c,k)=>c[k]??(()=>{})});
const footprint=v=>({...roadVehicleFootprint(v),kind:'car',route:v.route,level:'surface'});
const arg=(k,d)=>Number(process.argv.find(a=>a.startsWith(k+'='))?.split('=')[1]??d);
const step=arg('--step',40),phases=arg('--phases',8),all=process.argv.includes('--all');
assert.ok(Number.isInteger(step)&&step>=5&&step<=200&&Number.isInteger(phases)&&phases>0);
const long=process.argv.includes('--long');
const approach=long?520:405,exit=long?400:310;
// Street fleet vehicles longer than a truck use the inner lane.
const lengths=['v-coach','v-moon','v-crane','v-steel','v-mixer','v-cool','v-water','v-box','v-cycle','v-crate'];
const blockedExit=process.argv.includes('--blocked-exit');
const summary={step,phases,long,blockedExit,sites:0,cars:0,hits:0,held:0,red:0,longest:0};
function makeSite(road,n){
 const tileAt=i=>{
  const avenue=corridor(i,road.j);
  return {avenue,network:planRoads(i,road.j,null,avenue),x:i*840,y:streetTop(road.j),dy:160}
 };
 const i=road.left+n,tile=tileAt(i);
 if(!tile.network?.spine)return null;
 const node={...roadSignalGround(tile),signal:true,widths:[rail.half,144]};
 const tiles=[tileAt(i-1),tile,tileAt(i+1)].filter(p=>p.avenue?.tram);
 const world={at:()=>tile},memo=new Map();
 function frame(t){
  const key=t%6400;
  if(memo.has(key))return memo.get(key);
  const actors=[];
  for(const q of tiles)trackScene(ctx,q,key,null,actors);
  const buses=tramPriority(actors,key),solid=actors.map(a=>a.tramBody).filter(Boolean);
  const result={solid,buses};
  memo.set(key,result);return result
 }
 return {node,tile,world,frame,i}
}
function drive(site,d,lane,start,style){
 const {world,tile,node,frame,i}=site;
 const clear=createRoadClearance(),move=createAmbientMotion();
 const x=node.x-lane*d,route='v'+i+'/0/'+d;
 let hit=false,prior=null,entered=false,blockedAt=null;
 const parked={x,y:node.y+d*170,c:0,s:d,halfLength:43,halfWidth:18,kind:'car',level:'surface',parked:true};
 for(let t=0;t<=(blockedExit?48000:32000);t+=step){
  const time=start+t,{solid,buses}=frame(time),lights=signalPhase(time);
  const target={x,y:node.y+d*(-approach+.18*t),d,axis:1,style,angle:d*Math.PI/2,route,outer:lane===108};
  // The player parks across the exit only after this vehicle has
  // crossed the signal bar. Remove the obstruction after eight seconds.
  const present=blockedAt!==null&&t-blockedAt<8000;
  const obstacles=present?[parked]:[];
  const queued=clear([target],obstacles,time,footprint,null,world);
  const canAdvance=ordinaryApproachGuard(new Map([[tile,{node,lights}]]));
  const [car]=move(queued,time,{world,solid:present?[...solid,parked]:solid,footprint,busPriority:buses,canAdvance});
  assert.ok(car,'actor disappeared '+[x,d,lane,start,t]);
  const b=footprint(car);
  const nose=(b.y-node.y)*d+b.halfLength;
  if(blockedExit&&blockedAt===null&&nose> -190)blockedAt=t;
  if(present){
   assert.ok(nose<=-rail.offset-23,'blocked track entry '+[i,d,lane,style,start,t]);
   assert.ok(!stationaryRoadOverlap(b,parked));
  }
  if(!entered&&nose> -node.bars[1]-4+1e-6){entered=true;if(lights[1]!==2)summary.red++}
  if(solid.some(train=>stationaryRoadOverlap(b,train)))hit=true;
  if(prior){assert.ok((b.y-prior.y)*d>=-1e-6);assert.ok(Math.abs(b.y-prior.y)<=.245*step+1e-5)}
  prior=b;
  if((b.y-node.y)*d>exit){
   if(blockedExit)assert.ok(blockedAt!==null&&t-blockedAt>=8000);
   return {hit,time:t}
  }
 }
 return {hit,time:null}
}
function platoon(site,start,speed,spacing){
 const {world,tile,node,frame,i}=site;
 const clear=createRoadClearance(),move=createAmbientMotion();
 const cars=[],active=new Map(),ahead=new Set();
 for(const d of [-1,1])for(const lane of [36,108])for(let k=0;k<3;k++){
  cars.push({x:node.x-d*lane,y:node.y-d*(approach+k*spacing),d,axis:1,outer:lane===108,
   style:long&&lane===36?lengths[k]:['truck','compact','sedan'][k],angle:d*Math.PI/2,route:'v'+i+'/'+lane+'/'+d+'/'+k});
 }
 for(let t=0;t<=80000;t+=step){
  const time=start+t,{solid,buses}=frame(time),lights=signalPhase(time);
  const canAdvance=ordinaryApproachGuard(new Map([[tile,{node,lights}]]));
  const targets=cars.filter(c=>!ahead.has(c.route)).map(c=>({...c,y:c.y+c.d*t*speed}));
  const queued=clear(targets,[],time,footprint,null,world);
  const moved=move(queued,time,{world,solid,footprint,busPriority:buses,canAdvance});
  assert.equal(moved.length,targets.length,'cars disappeared '+[t,start,i]);
  const bodies=[];
  for(const car of moved){
   const b=footprint(car),previous=active.get(b.route),d=car.d;
   const fail=reason=>{throw Error(JSON.stringify({reason,i,start,speed,spacing,t,b,previous,solid}))};
   if(solid.some(train=>stationaryRoadOverlap(b,train)))fail('tram overlap');
   if(bodies.some(other=>stationaryRoadOverlap(b,other)))fail('car overlap');
   if(previous){
    const delta=(b.y-previous.y)*d;
    if(delta< -1e-5||delta>.245*step+1e-5)fail('position jump');
    const bar=-node.bars[1]-4+1e-5;
    if((previous.y-node.y)*d+previous.halfLength<=bar&&(b.y-node.y)*d+b.halfLength>bar&&lights[1]!==2)fail('red');
   }
   bodies.push(b);active.set(b.route,b);
   if((b.y-node.y)*d>exit)ahead.add(b.route);
  }
  if(ahead.size===cars.length)return t;
 }
 throw Error('stalled '+JSON.stringify([i,start,speed,spacing,[...active].map(([key,b])=>[key,b.y-node.y])]));
}
const queues=process.argv.includes('--queues');
assert.ok(!queues||!blockedExit,'--blocked-exit runs one vehicle at a time');
const sample=new Set();
for(const road of avenues.filter(a=>a.tram)){
 for(let n=0;n<72;n++){
  if(!all&&sample.has(n%3))continue;
  const site=makeSite(road,n);
  if(!site)continue;
  sample.add(n%3);
  if(queues){
   // Two directions, two lanes each and three different vehicle lengths.
   for(const speed of [.12,.092,.18,.22])for(const spacing of long?[360]:[195,260])for(let p=0;p<phases;p++){
    const start=Math.round(p*32000/phases);
    summary.longest=Math.max(summary.longest,platoon(site,start,speed,spacing));
    summary.cars+=12;
   }
  }else for(const lane of long?[36]:[36,108])for(const d of [-1,1]){
   for(const style of long?lengths:['compact','sedan','truck'])for(let p=0;p<phases;p++){
    const start=Math.round(p*32000/phases);
    const result=drive(site,d,lane,start,style);
    if((result.hit||!result.time)&&summary.held+summary.hits<5)console.log({n,d,lane,start,style,result});
    summary.hits+=Number(result.hit);summary.held+=Number(result.time===null);
    summary.longest=Math.max(summary.longest,result.time??0);summary.cars++;
   }
  }
  if(++summary.sites%10===0)console.log(JSON.stringify(summary))
 }
}
console.log(JSON.stringify({...summary,done:true}));
assert.ok(summary.sites&&summary.hits===0&&summary.held===0&&summary.red===0);
