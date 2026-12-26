import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {coreX,coreY,national,streetTrafficPace} from '../site/city2d-grid.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {campusFederalBus} from '../site/city2d-campus-federal-bus.js';
import {freightPickupCounter} from '../site/city2d-depot-bays.js';
import {resolveSurveyedBusCurb} from '../site/city2d-physical-bus.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty,surveyedCurbExit,surveyedZebraExit,surveyedStreetExit,surveyedWideShoulder} from '../site/city2d-streets.js';
import {flows,roadVehicleFootprint,pedestrianVehicleBlocked,occupiedLanding} from '../site/city2d-traffic.js';
import {longWalkingConnection,nextProvenWalkingChunk} from '../site/city2d-traffic-clock.js';
import {findFootPath,nextFootSegment,outwardFootSegment,roadsideWalkingPath,
 preferPedestrianPath,markedDetour,localMarkedCrossing,frontageWalk,buildingDoorDetour} from '../site/city2d-journey-guide.js';

const snapshot=()=>{
 const w=region(simulate(0));
 const homeTile=w.at(coreX,coreY);
 homeTile.stops={...streetStops};expand(w,0,()=>{});
 const from=streetStops.home.slice(0,2);
 assert.deepEqual(from,[7843240,8347160]);
 const spec=campusFederalBus.stops.find(s=>s.name==='大学路东站');
 const stop=resolveSurveyedBusCurb(w,spec,w.at(spec.i*width,originY(spec.j)));
 assert.deepEqual([stop.x,stop.y],[7845380,8347164]);
 const actor=flows(homeTile,1110/streetTrafficPace).find(p=>p.route==='h11593/9337/-1');
 assert.ok(actor?.bus&&actor.stopped);
 const body=roadVehicleFootprint(actor);
 assert.deepEqual([body.x,body.y,body.halfLength,body.halfWidth],[7843315,8347195,120,30]);
 return {w,from,stop,body};
};
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const js=source.slice(source.indexOf('function startFootSegment('),source.indexOf('function updateBridgeApproach('));
function controller({w,from,body},bodies=[body]){
 const state={
  x:from[0],y:from[1],nav:'',path:[],world:w,roadBodies:bodies,roadWalkers:[],watching:false,
  waypoint:{mode:'步行'},curbEgressPath:null,performance:{now:()=>0},UI_PATH_SLICE_MS:14,
  occupiedLanding,pedestrianWalkingPenalty,surveyedCurbExit,surveyedZebraExit,surveyedStreetExit,surveyedWideShoulder,
  preferPedestrianPath,markedDetour,localMarkedCrossing,frontageWalk,buildingDoorDetour,
  refresh(){},world63OwnerPlay:true,silverRightSurvey:{relevant:()=>false},
  walkable:(x,y)=>!blocker('street',x,y,w,true),
  pedestrianVehicleBlocked,pedestrianRoadPlace,roadsideWalkingPath,findFootPath,
  nextFootSegment,outwardFootSegment,nextProvenWalkingChunk,
  route(x,y,options){return findFootPath([state.x,state.y],[x,y],{...options,width:w.w,deadline:null})}
 };
 vm.runInNewContext(js,state);
 return state;
}
function follow(state,points){
 assert.ok(points?.length);
 for(const [u,v] of points){
  const n=Math.max(1,Math.ceil(Math.hypot(u-state.x,v-state.y)/2)),a=state.x,b=state.y;
  for(let j=1;j<=n;j++){
   const x=a+(u-a)*j/n,y=b+(v-b)*j/n;
   assert.ok(state.walkable(x,y),'step stays outside fixed geometry');
   assert.equal(pedestrianVehicleBlocked(state.roadBodies,state.x,state.y,x,y),false,'step never enters a vehicle');
   state.x=x;state.y=y;
  }
 }
 // The normal integrator consumes its planned points; nothing is teleported.
 points.length=0;
}

test('real Silver Ginkgo home overlap releases outward for both routes, then each reaches its real destination',{skip:!national},()=>{
 const scene=snapshot(),{from,stop,w}=scene;
 const depot=freightPickupCounter(w,'district-0-8');
 assert.deepEqual(depot?.point,[7895350,8350028]);
 const goal={name:depot.name,x:depot.point[0],y:depot.point[1]};
 const foot=(x,y)=>!blocker('street',x,y,w,true);
 assert.equal(blocker('street',7843290,8347160,w,true),'metal','the existing fixture stays in place');
 assert.equal(pedestrianVehicleBlocked([scene.body],...from,from[0]+4,from[1]),true);
 const busProof=longWalkingConnection({x:from[0],y:from[1]},stop,{width:w.w,walkable:foot});
 assert.ok(busProof?.distance>2100);
 for(const target of [goal,{...stop,name:'大学路东站',exactBusPoint:true,walkingProof:busProof}]){
  const state=controller(scene);
  const start=state.startFootSegment(target);
  // The former first two units still leave the standing feet (8.25 u)
  // inside the bus. Verify both the old point and the first clear step.
  assert.ok(occupiedLanding([scene.body],7843240,8347158));
  assert.equal(occupiedLanding([scene.body],7843240,8347156),false);
  assert.deepEqual(JSON.parse(JSON.stringify(start)),[[7843240,8347156]]);
  assert.deepEqual([state.x,state.y],from,'planning leaves the player at their real feet');
  follow(state,start);
  assert.ok(Math.hypot(state.x-target.x,state.y-target.y)>2000);
  // Advance to a later clear window of the same live road, not a synthetic
  // completion or altered geometry, then allow each normal route chunk.
  const moved=flows(w.at(coreX,coreY),50000/streetTrafficPace).filter(v=>Math.hypot(v.x-state.x,v.y-state.y)<410).map(roadVehicleFootprint);
  state.roadBodies=moved;
  const threshold=target.exactBusPoint ? .15 : 16;
  for(let i=0;i<64&&Math.hypot(state.x-target.x,state.y-target.y)>=threshold;i++){
   const next=state.startFootSegment({station:{point:target},x:target.x,y:target.y});
   follow(state,next);
  }
  assert.ok(Math.hypot(state.x-target.x,state.y-target.y)<threshold);
 }
});

test('if no legal outward edge exists, no passenger or foot move is claimed',()=>{
 const existing=[14,21],config={occupied:()=>true,walkable:()=>true,edgePassable:()=>false};
 assert.equal(outwardFootSegment(existing,config),null);
 assert.equal(outwardFootSegment(existing,{...config,occupied:()=>false,edgePassable:()=>true}),null);
 assert.equal(outwardFootSegment(existing,{...config,walkable:()=>false,edgePassable:()=>true}),null);
});

test('a grid snap preserves the checked elbow rather than initially cutting through a blocked corner',()=>{
 const start=[19,14],goal=[80,10];
 const edgePassable=(x,y,u,v)=>!(x===19&&y===14&&u===20&&v===10);
 const points=findFootPath(start,goal,{width:500,passable:()=>true,edgePassable,maxNodes:300});
 assert.deepEqual(points.slice(0,2),[[20,14],[20,10]]);
 assert.ok(points.every((p,i)=>edgePassable(...(i?points[i-1]:start),...p)));
});
