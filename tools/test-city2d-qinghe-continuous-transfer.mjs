// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-qinghe-continuous-transfer.mjs
import assert from 'node:assert/strict';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {interlinedCityBus,qingheSpecs} from '../site/city2d-interlined-bus.js';
import {walkingConnectionDistance,longWalkingConnection,currentTripPlanner} from '../site/city2d-traffic-clock.js';
import {streetBusStandingPoint,visibleStreetBusBoarding} from '../site/city2d-traffic.js';
import {qingheContinuousTransfer} from '../development/society/qinghe-continuous-transfer.mjs';

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const four=qingheSpecs.find(x=>x.name==='清河北苑 4 路'),five=qingheSpecs.find(x=>x.name==='清河北苑 5 路');
const dispatch=interlinedCityBus(),hubAnchor={x:(four.bounds.west+four.bounds.east)/2,y:(four.bounds.north+four.bounds.south)/2};
for(let n=0;n<2400&&dispatch.state(world,hubAnchor.x,hubAnchor.y)==='validating';n++)dispatch.pump(world,{...hubAnchor,maxSteps:256});
assert.equal(dispatch.state(world,hubAnchor.x,hubAnchor.y),'operating');
const depart=Math.ceil(dispatch.nextArrival(world,0,four.key,'清河北苑西站'))+1;
const original=dispatch.at(world,depart,four.key),arrival=Math.ceil(original.arrivalPhase)+1;
const arrivalFive=dispatch.at(world,arrival,five.key);
assert.equal(dispatch.at(world,arrival,four.key),null,'the visible body already advertises next route');
assert.equal(arrivalFive.stopped,true);assert.equal(arrivalFive.atStop,'清河北苑');
assert.equal(original.vehicleId,arrivalFive.vehicleId,'one physical vehicle, not two fake spawned buses');
const finish=Math.ceil(arrivalFive.arrivalPhase)+1,destBus=dispatch.at(world,finish,five.key);
const start=streetBusStandingPoint(original),transfer=streetBusStandingPoint(arrivalFive),goal=streetBusStandingPoint(destBus);
assert.ok(start&&transfer&&goal);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
assert.ok(visibleStreetBusBoarding(original,original,start.x,start.y,{walkable}));
const points=new Map([['清河北苑西站',start],['清河北苑',transfer],['清河北苑东站',goal]]);
const services=dispatch.services(world).filter(s=>[four.key,five.key].includes(s.line.route));
const plan=currentTripPlanner(()=>[start.x,start.y],()=>({services,floorPoint:n=>points.get(n),
 verifiedWalking:(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable}),
 verifiedLongWalking:(a,b)=>longWalkingConnection(a,b,{width:world.w,walkable}),maxBoardings:3}))
 .sample({...goal,name:'清河北苑东站'},new Set(['公交'])).plan;
assert.equal(plan.kind,'bus');assert.deepEqual(plan.legs.map(l=>l.line.route),[four.key,five.key]);

const role='ordinary-isolated-qinghe-role',first='first-seat-fixed',second='separate-second-seat';
let now=depart,foot=start,released=null,hiddenFrame=null,doorCalls=0,session=role,paused=false;
const get=()=>({role:session,clock:{protocol:'world63-dual-phase-v1',revision:7,worldMs:400000+Math.floor(now*1.5),
 motionMs:now,rate:paused?0:1.5,paused},motionMs:now,foot,complete:true,bodies:[],
 frame:hiddenFrame??{...dispatch.at(world,now),motionMs:now}});
const machine=qingheContinuousTransfer({enabled:true,role,world,dispatch,getLocalObservation:get,
 acceptCommittedExit:()=>released,createNextSeat:r=>{doorCalls++;assert.equal(r.vehicleId,original.vehicleId);
  assert.equal(r.route,five.key);assert.equal(r.abandonedOldSeat,first);return second},walkable});
assert.equal(machine.begin(plan,{role,receipt:first,route:four.key,from:original.atStop,to:original.nextStop,
 vehicleId:original.vehicleId,cycle:original.cycle,boardedMotionMs:depart,arrivalPhase:original.arrivalPhase}),true);
const middle=Math.ceil((depart+original.arrivalPhase)/2);
for(const frame of [depart+12000,middle,arrival-3]){
 now=frame;const moving=dispatch.at(world,now,four.key);
 assert.equal(moving.vehicleId,original.vehicleId);assert.equal(moving.stopped,false);
 assert.equal(machine.alightForConnection(),false);assert.equal(machine.trySecondDoor(),false)
}
now=arrival;foot=transfer;
assert.equal(machine.alightForConnection(),false,'even correct new door cannot replace original committed exit');
assert.equal(machine.current(),'first-riding');assert.equal(doorCalls,0);
released={role,oldSeat:first,route:four.key,vehicleId:original.vehicleId,cycle:original.cycle,stop:'清河北苑',closed:true,foot:transfer};
assert.equal(machine.alightForConnection(),true);
assert.equal(machine.current(),'waiting-for-second');assert.equal(doorCalls,0,'committed first exit does not auto-issue second seat');
hiddenFrame={...original,motionMs:now};assert.equal(machine.trySecondDoor(),false,'old same bus no longer displays correct right-facing route');
hiddenFrame=null;session='second-session';assert.equal(machine.trySecondDoor(),false);
session=role;paused=true;assert.equal(machine.trySecondDoor(),false);
paused=false;assert.equal(machine.trySecondDoor(),true);assert.equal(machine.current(),'second-riding');
assert.equal(machine.trySecondDoor(),false);assert.equal(doorCalls,1);
console.log(JSON.stringify({actualRoutes:[plan.legs[0].line.name,plan.legs[1].line.name],sameVehicle:original.vehicleId,
 originalMotion:[depart,middle,arrival],newRouteRightDoor:arrivalFive.atStop,
 distinctSeats:true,sceneFromExistingSimulator:true,arrivalReceiptIsFixture:true,official:false}));
