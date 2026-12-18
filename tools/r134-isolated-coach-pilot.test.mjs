// node --experimental-vm-modules --test tools/r134-isolated-coach-pilot.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {isolatedCoachPilot} from './lib/r134-isolated-coach-pilot.mjs';

process.env.CITY_NATIONAL='1';
const ExactSourceRoot=new URL('../site/',import.meta.url);
const read=(n)=>readFileSync(new URL(n,ExactSourceRoot),'utf8');
const mods=new Map();
const model="const model=transitSize['公交'].slice(0,2).map(v=>v/2);";
function module(n){
 if(!mods.has(n)){
  let code=read(n);
  // Borrow the stable road compiler in isolation with the actual larger coach
  // hull. No change to its pose/safety logic, published configuration or bus.
  if(n==='city2d-physical-bus.js'){
   assert.ok(code.includes(model));
   assert.match(code,/cycleMs:dwell\*2\+legs\[0\]\.travel\+legs\[1\]\.travel/);
   code=code.replace(model,model.replace('公交','大巴')).replace('legs[1].travel','(legs[1]?.travel??0)');
   code+='\nexport {runPose};';
  }
  mods.set(n,new vm.SourceTextModule(code,{identifier:n}));
 }
 return mods.get(n);
}
async function load(n){
 const item=module(n);if(item.status==='unlinked')await item.link(p=>module(p.replace(/^\.\//,'').split('?')[0]));
 if(item.status==='linked')await item.evaluate();return item.namespace;
}
test('one isolated Qing Song coach follows surveyed roads from the original right-side platform to the same vehicle’s arrival',async()=>{
 const {region,simulate}=await load('city2d-region.js');
 const {districts,expand}=await load('city2d-roam.js');
 const {compilePhysicalBus,runPose}=await load('city2d-physical-bus.js');
 const {blocker}=await load('city2d-geometry.js');
 const {visibleStreetBusBoarding,roadVehicleFootprint}=await load('city2d-traffic.js');
 const {streetBusAccess}=await load('city2d-vehicles.js');
 const {clearDriveHull}=await load('city2d-drive-ground.js');
 const {onRoad}=await load('city2d-streets.js');
 const w=region(simulate(0));expand(w,0,()=>{});
 const station=name=>{
  const q=districts.find(d=>d[0]===name);assert.ok(q);return {name,i:q[1],j:q[2]};
 };
 const W=[-1,0],N=[0,-1],E=[1,0],S=[0,1];
 const a=station('风车原'),b=station('青松岭');
 const q=[[a.i-1,a.j,W,N,75],[a.i-1,a.j-2,N,E,75],[b.i+1,a.j-2,E,S,75],[b.i+1,b.j,S,W,75]];
 const source=read('city2d-transit.js');
 const lo=source.indexOf('export const lines=['),hi=source.indexOf('for(const station',lo);
 assert.ok(lo>=0&&hi>lo);
 const catalogue=new Function(source.slice(lo,hi).replace('export ','')+';return lines;')();
 const numberForSurvey=compilePhysicalBus(w,{key:'survey in memory',name:'青松山线',stops:[a,b],turns:[q]});
 assert.ok(numberForSurvey,'no manufacture when actual road or body sweep fails');
 const proof={stations:numberForSurvey.stations,leg:numberForSurvey.legs[0]};
 assert.equal(proof.leg.poses.length,22941);
 assert.ok(proof.leg.length/24000>7.6&&proof.leg.length/24000<7.7);
 const heading=p=>p.angle;
 const walkable=(x,y)=>!blocker('street',x,y,w,true,true);
 function access(role,coach){
  const door=streetBusAccess(coach,'大巴');
  const body={...roadVehicleFootprint(coach),kind:'bus',route:coach.route};
  return !!door&&door.side===1&&visibleStreetBusBoarding(coach,coach,role.x,role.y,{walkable,bodies:[body]});
 }
 for (const [i,s] of proof.stations.entries()){
  const {x,y,angle}=proof.leg.poses[i===0?0:proof.leg.poses.length-1];
  const tile=w.at(s.footX,s.footY);
  assert.equal(tile.key,[241614972,243198122][i]);
  assert.deepEqual(tile.stops['stop'+tile.key].slice(0,2),[s.footX,s.footY]);
  assert.ok(onRoad(w.at(x,y),x,y)&&clearDriveHull(w,[132,30],x,y,angle));
  const coach={...s,angle,bus:true,stopped:true,atStop:s.name,route:'test',mode:'大巴'};
  assert.equal(streetBusAccess(coach,'大巴').side,1);
  assert.equal(access({x:s.footX,y:s.footY},coach),true);
  assert.equal(access({x:s.footX,y:2*s.y-s.footY},coach),false,'opposite side');
 }
 const from=proof.stations[0],to=proof.stations[1];
 const here={uid:'fixture owner',cid:'coach-rider',generation:1,world:'isolated-r134',x:from.footX,y:from.footY};
 const wrongSide={...here,generation:2,y:2*from.y-from.footY};
 const tooLate={...here,uid:'late fixture owner',cid:'late coach rider'};
 let clock=0;
 const realm=isolatedCoachPilot({proof,catalogue,clock:()=>clock,poseAt:runPose,canReach:access,
  identify:req=>req.headers.cookie==='pilot=one'?here:req.headers.cookie==='pilot=two'?wrongSide:req.headers.cookie==='pilot=late'?tooLate:null});
 const server=createServer(realm);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const home='http://127.0.0.1:'+server.address().port;
  const request=(path,cookie='one',form)=>fetch(home+path,{headers:{cookie:'pilot='+cookie},
   ...(form?{method:'POST',body:new URLSearchParams(form),redirect:'manual'}:{})});
  const state=async(cookie='one')=>(await request('/state',cookie)).json();
  assert.equal((await request('/state','anonymous')).status,403);
  assert.match(await (await request('/')).text(),/隔离试验[\s\S]*开始候车/);
  assert.equal((await request('/wait','one',{})).status,303);
  const waiting=await state();
  assert.equal(waiting.state,'waiting');assert.ok(waiting.vehicleId);
  assert.match(await (await request('/')).text(),/从右侧门上车/);
  assert.equal((await request('/board','one',{vehicleId:'different-vehicle'})).status,409);
  assert.equal((await request('/wait','two',{})).status,303);
  assert.equal((await state('two')).vehicleId,undefined);
  assert.equal((await request('/board','two',{vehicleId:waiting.vehicleId})).status,409);
  assert.equal((await request('/board','one',{vehicleId:waiting.vehicleId})).status,303);
  const aboard=await state(),receipt=aboard.receipt;
  assert.equal(aboard.state,'aboard');assert.equal(receipt.vehicleId,waiting.vehicleId);
  assert.equal((await request('/board','one',{vehicleId:waiting.vehicleId})).status,200);
  assert.equal((await state()).receipt.id,receipt.id);
  assert.equal((await state('two')).receipt,undefined);
  assert.equal((await request('/wait','late',{})).status,303);
  clock=NaN;assert.equal((await request('/state')).status,503);clock=0;
  assert.equal((await state()).receipt.id,receipt.id);
  clock=9001;
  assert.equal((await state('late')).vehicleId,undefined,'no button once the correct coach has cleared its origin');
  assert.equal((await request('/board','late',{vehicleId:receipt.vehicleId})).status,409,'must wait for a real docked vehicle even at the correct curb');
  let prior=null;
  for(const ratio of [.1,.4,.7,.999]){
   clock=9000+proof.leg.travel*ratio;
   const moving=await state(),p=moving.coach;
   assert.equal(p.vehicleId,receipt.vehicleId);assert.equal(moving.state,'aboard');assert.equal(p.atStop,null);
   assert.ok(onRoad(w.at(p.x,p.y),p.x,p.y)&&clearDriveHull(w,[132,30],p.x,p.y,heading(p)));
   if(prior)assert.ok(Math.hypot(p.x-prior.x,p.y-prior.y)>40);
   prior=p;
  }
  assert.equal((await request('/alight','one',{vehicleId:receipt.vehicleId})).status,409);
  clock=9000+proof.leg.travel+1;
  const arrival=await state();assert.equal(arrival.state,'arrived');assert.equal(arrival.coach.atStop,to.name);
  assert.equal(arrival.coach.vehicleId,receipt.vehicleId);
  assert.match(await (await request('/')).text(),/在青松岭下车/);
  assert.equal((await request('/alight','one',{vehicleId:receipt.vehicleId})).status,303);
  assert.deepEqual((await state()).landing,{station:to.name,x:to.footX,y:to.footY});
  assert.equal((await state()).receipt.id,receipt.id);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
