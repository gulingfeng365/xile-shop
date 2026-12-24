// CITY_NATIONAL=1 node tools/verify-tram-passengers.mjs [--realtime]
// Isolated page functions with a walkable platform and no account.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {setTimeout as wait} from 'node:timers/promises';
import {avenues,corridor,rail,railClock} from '../site/city2d-corridors.js';
import {trackScene} from '../site/city2d-boulevard.js';
import {tramPose} from '../site/city2d-npc-street-mobility.js';
import {tramOffset,tramSpacing} from '../site/city2d-vehicles.js';
import {busSeatScope} from '../site/city2d-bus-continuation.js';
import {occupiedLanding,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
const code=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const part=code.slice(code.indexOf('function hasTramRoadFrame('),code.indexOf('function alightStreetTram('));
const ctx=new Proxy({orbit:0},{get:(target,k)=>target[k]??(()=>{})});
const page={travelEpoch:1,pedestrianVehicleBlocked,busSeatScope,occupiedLanding,railClock,tramPose,tramOffset,tramSpacing,rail,canvas:{dataset:{}},
 walkable:()=>true,tell(){},rememberStreetView(){},clearInput(){},canPlanAtFeet:()=>true,
 busWait:null,document:{hidden:false},paused:()=>false,
 society:{visualReturnScope:()=>page.scope,sessionRejected:()=>false,trafficTime:()=>page.time,live:()=>true,boardingIssue:()=>null,roadClockPaused:()=>false}};
runInNewContext(part,page);
function render(x,y,time=page.time){
 page.tramRoadFrame={x,y,time,epoch:page.travelEpoch};
}
const original=avenues.filter(a=>a.tram);
const live=process.argv.includes('--realtime');
const routes=original.map(road=>{
 const tiles=Array.from({length:72},(_,n)=>({x:(road.left+n)*840,y:road.j*720,avenue:corridor(road.left+n,road.j)}));
 return {road,tiles,at:x=>tiles[Math.floor(x/840)-road.left]}
});
const stats={cities:routes.length,rides:0,arrivals:0,checks:0,closed:0};
const trips=[];
for(const world of routes)for(const dir of [-1,1]){
 const stops=world.road.stops;
 for(let i=0;i<stops.length;i++){
  if(!stops[i+dir])continue;
  const tile=world.tiles[stops[i].i-world.road.left];
  const actors=[],departure=6400+(dir===1?0:-2800)+800;
  trackScene(ctx,tile,departure,null,actors);
  const roadBodies=actors.map(a=>a.tramBody).filter(Boolean);
  const x=tile.x+631,y=tile.y+rail.mid+dir*rail.platform;
  Object.assign(page,{world,x,y,time:departure,roadBodies:[]});
  render(x,y);
  assert.equal(page.nearbyBoardableTram(),null);
  page.roadBodies=roadBodies;page.time=departure+1100;
  assert.equal(page.nearbyBoardableTram(),null);stats.closed++;
  page.time=departure;
  page.scope=null;
  assert.equal(page.nearbyBoardableTram(),null);
  page.scope='a'.repeat(64);
  render(x,y,departure-790);
  assert.equal(page.nearbyBoardableTram(),null);
  render(x,y);
  page.y=y+dir*25;
  assert.equal(page.nearbyBoardableTram(),null);
  page.y=y;page.x=x+72;
  const blocker={x:x+36,y,c:1,s:0,halfLength:15,halfWidth:15,level:'surface'};
  page.roadBodies=[...roadBodies,blocker];
  assert.equal(page.nearbyBoardableTram(),null);
  blocker.level='underpass';
  assert.equal(page.nearbyBoardableTram()?.dir,dir);
  page.x=x;page.roadBodies=roadBodies;
  const bus=page.nearbyBoardableTram();
  assert.equal(bus?.dir,dir);assert.equal(bus.boardingX,x);
  const id=roadBodies.find(b=>b.c===dir).id;
  const ride={dir,departure,x:bus.x,y:bus.y,clock:ms=>ms};
  trips.push({world,x,y,ride,id,leg:dir>0?i:stops.length-1-i});stats.rides++;
 }
}
function sample(trip,elapsed){
 const {world,ride,x,y,id}=trip;
 if(trip.done)return;
 const ms=ride.departure+elapsed;
 Object.assign(page,{world,streetTramRide:ride,time:ms,roadBodies:[]});
 if(elapsed>=12120){
  render(x,y);
  assert.equal(page.updateStreetTramRide(),false);
  assert.equal(page.streetTramRide,ride);
  render(x+2520*ride.dir,y);
  page.travelEpoch++;
  assert.equal(page.updateStreetTramRide(),false);
  render(x+2520*ride.dir,y);
 }
 const arrived=page.updateStreetTramRide();
 if(elapsed<12120){
  assert.equal(arrived,false);assert.equal(ride.lastMs,ms);
  const tile=world.at(ride.x);
  const frames=[];trackScene(ctx,tile,ms,null,frames);
  const train=frames.find(a=>a.tramBody?.id===id);
  assert.ok(train&&Math.abs(train.x-ride.x)<.01);
  assert.ok(Math.abs(train.x-tramSpacing-page.x)<.01);stats.checks++;
 }else{
  assert.equal(arrived,true);assert.equal(page.x,x+2520*ride.dir);assert.equal(page.y,y);
  trip.done=true;stats.arrivals++;
 }
}
// Check both directions. A temporary obstruction must not release a
// passenger into a car or make the next station change on a later frame.
for(const dir of [-1,1]){
 const {world,x,y,ride}=trips.find(q=>q.ride.dir===dir);
 const dest=x+dir*2520;
 const body={x:dest,y,c:1,s:0,halfLength:110,halfWidth:24,level:'surface'};
 const notices=[];
 Object.assign(page,{world,streetTramRide:{...ride},time:ride.departure+12121,
  roadBodies:[body],tell:msg=>notices.push(msg)});
 render(dest,y);
 assert.equal(page.updateStreetTramRide(),false);
 assert.equal(page.updateStreetTramRide(),false);
 assert.equal(notices.length,1);
 assert.equal(page.canvas.dataset.passenger,'有轨电车');
 page.time+=19000;
 body.halfLength=30;
 assert.equal(page.updateStreetTramRide(),false);
 render(dest,y);
 assert.equal(page.updateStreetTramRide(),true);
 assert.equal(Math.abs(page.x-dest),48);
 assert.equal(page.y,y);
 assert.equal(occupiedLanding([body],page.x,y),false);
 assert.equal(page.canvas.dataset.passenger,undefined);
 page.streetTramRide={...ride};
 page.time=ride.departure;
 render(x,y);
 Object.assign(body,{x,level:'underpass'});
 assert.equal(page.updateStreetTramRide(true),true);
 assert.equal(page.x,x);
 page.tell=()=>{};
}
const start=performance.now();
if(live){
 const groups=Map.groupBy(trips,r=>r.leg);
 for(const [index,group] of groups){
  const begun=performance.now();
  while(group.some(r=>!r.done)){
   const elapsed=performance.now()-begun;
   for(const trip of group)sample(trip,elapsed);
   await wait(40);
  }
  console.log(JSON.stringify({...stats,completedLeg:index+1}));
 }
}else for(const trip of trips){
 for(let t=0;t<12120;t+=40)sample(trip,t);
 sample(trip,trip.leg%2===0?12121:28000);
}
assert.ok(stats.rides>0);
assert.equal(stats.rides,stats.arrivals);
console.log(JSON.stringify({...stats,elapsed:performance.now()-start,done:true}));
