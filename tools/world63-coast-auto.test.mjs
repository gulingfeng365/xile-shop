import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {coastFerryStops,createCoastFerry,coastFerryWater,coastSea,coastDeck,nearCoastFerry,
 coastBerthVisible,coastArrival,coastMissedArrival,coastAutoBoard,planCoastAutoTrip} from '../site/city2d-coast-ferry.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const world=expand(region(simulate(0)),0,()=>{});
const service=createCoastFerry(world);
assert.ok(service);
const walkable=(x,y)=>{
 if(nearCoastFerry(x,y)){
  if(coastFerryWater(x,y))return false;
  if(coastSea(x,y))return coastDeck(x,y);
 }
 return !blocker('street',x,y,world,true)
};
const walk=(from,to)=>walkingConnectionDistance(from,to,{width:world.w,walkable});
const [a,b]=coastFerryStops;
const home=s=>({x:s.x,y:s.landY});
const request={service,scope:'signed-world-role-snapshot',running:true,phase:0,modes:new Set(['渡轮']),
 from:home(a),to:home(b),walk};

test('both directions require real street-to-pier and pier-to-street walking on the actual national map',()=>{
 for(const [from,to] of [[a,b],[b,a]]){
  const plan=planCoastAutoTrip({...request,from:home(from),to:home(to)});
  assert.ok(plan);
  assert.equal(plan.id,service.result.id);
  assert.deepEqual([plan.from,plan.to],[from.name,to.name]);
  assert.equal(walk(home(from),plan.board),245);
  assert.equal(walk(plan.alight,home(to)),245);
  assert.equal(walkable(plan.board.x,from.berthY),false);
 }
 for(const invalid of [{service:null},{running:false},{scope:null},{phase:null},{modes:new Set(['公交'])},
  {to:home(a)},{to:{x:0,y:0}},{to:{x:b.x,y:b.berthY}},{walk:()=>null}]){
  assert.equal(planCoastAutoTrip({...request,...invalid}),null);
 }
});

test('physical stop, same rendered ship and same role are required; no duplicate or unearned arrival',()=>{
 const plan=planCoastAutoTrip(request),trip={scope:request.scope,state:'coast-wait',plan};
 const boat=service.at(100),painted={...boat,paintedAt:500};
 const input={trip,service,scope:request.scope,voyage:boat,feet:[a.x,a.endY],running:true,painted,now:520};
 assert.equal(coastAutoBoard(input),true);
 for(const invalid of [{trip:{...trip,state:'coast-riding'}},{scope:'other role'},{feet:[a.x,a.landY]},
  {running:false},{painted:null},{now:752},{voyage:service.at(14000)},{painted:{...painted,cycle:boat.cycle+1}},
  {voyage:service.at(10001+service.result.duration[0])}]){
  assert.equal(coastAutoBoard({...input,...invalid}),false);
 }
 const ride={id:boat.id,cycle:boat.cycle,to:boat.to};
 assert.equal(coastArrival(ride,boat),false);
 const ocean=service.at(14000);assert.equal(coastArrival(ride,ocean),false);
 const docked=service.at(10001+service.result.duration[0]);assert.ok(coastArrival(ride,docked));
 assert.equal(coastBerthVisible(docked,painted,520),false);
 assert.equal(coastBerthVisible(docked,{...docked,paintedAt:800},810),true);
 assert.deepEqual(docked.pier,[b.x,b.endY]);
 assert.equal(coastArrival(ride,{...docked,id:'other ship'}),false);
 assert.equal(coastArrival({...ride,cycle:10},docked),false);
 // Reverse riders only arrive at the opposite berth in the following cycle.
 const westbound={id:docked.id,cycle:docked.cycle,to:docked.to};
 assert.equal(coastArrival(westbound,docked),false);
 assert.ok(coastArrival(westbound,service.at(service.result.period+1)));
 const eastAgain=service.at(service.result.period+10001+service.result.duration[0]);
 const westAgain=service.at(service.result.period*2+1);
 assert.equal(coastArrival(ride,eastAgain),false);
 assert.equal(coastArrival(westbound,westAgain),false);
 assert.equal(coastMissedArrival(ride,eastAgain),true);
 assert.equal(coastMissedArrival(westbound,westAgain),true);
 assert.equal(coastMissedArrival(ride,docked),false);
 assert.equal(coastMissedArrival(westbound,service.at(service.result.period+1)),false);
});
