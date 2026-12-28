import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crosstown} from '../../site/city2d-crosstown.js';
import {crossPassengerPlatform,projectPassengerQueues,passengerVehicleLoads}
 from '../../site/city2d-passenger-flow-scene.js';
import {createPassengerFlow,advancePassengerFlow,advanceModeledPassengerFlow,
 crossPassengerService,busPassengerCall,passengerScene} from './world63-passenger-flow.mjs';

const cross=crosstown({list:[{city:0,number:1,hub:'测试站',name:'1 路'}]},new Map());
const e=cross.book.list[0],leg=e.legs[0];
const bus=cross.at({},cross.next(0,leg.key,leg.from)+1,leg.key);
const route=crossPassengerService(e,1,{vehicleIds:[bus.vehicleId],capacity:2,commuters:100});
const initial=createPassengerFlow({services:[route],population:1000});
const trip={service:route.key,from:leg.from,to:leg.to};
const options={nowMs:42,platform:g=>crossPassengerPlatform(cross,g),
 visible:()=>true,clearFootway:()=>true};
test('bounded directed queue on an existing platform, no second driver or duplicate street actor',()=>{
 const s=advancePassengerFlow(initial,{nowMs:42,arrivals:['one','two','three','four'].map(cid=>({...trip,cid,id:cid}))});
 const scene=passengerScene(s);
 const v=projectPassengerQueues(scene,{...options,busyCids:['two'],crowd:[{registeredCid:'three'}]});
 assert.equal(v.people.length,2);
 assert.equal(v.queues[0].count,4);
 assert.ok(v.people.every(p=>Math.abs(p.x-bus.footX)===32&&p.y===bus.footY&&!p.interactable));
 for(const changes of [{nowMs:43},{clearFootway:()=>false},{visible:()=>false},{limit:0},
  {platform:g=>crossPassengerPlatform(cross,{...g,service:e.id+'/-1'})}]){
  assert.equal(projectPassengerQueues(scene,{...options,...changes}).people.length,0);
 }
 assert.equal(projectPassengerQueues(passengerScene(s,{limit:1}),options).people.length,1);
});
test('anonymous peak sample has no seat or identity, full load follows existing bus only',()=>{
 const state=advanceModeledPassengerFlow(initial,{nowMs:42,calendarMinute:480,
  od:[{...trip,weight:1}],calls:[busPassengerCall(route,bus)]});
 const scene=passengerScene(state);
 const out=projectPassengerQueues(scene,{...options,limit:3});
 assert.equal(out.people.length,3);
 assert.ok(out.queues[0].count>3);
 assert.ok(out.people.every(p=>!p.formalPresence&&!p.solid&&!('cid' in p)));
 const legacy=[{npcMobility:'transit',vehicle:bus.vehicleId},{npcMobility:'transit',vehicle:'different'}];
 const status=passengerVehicleLoads(scene,{nowMs:42,vehicles:[bus],legacy});
 assert.equal(status.loads[0].full,true);
 assert.deepEqual(status.legacy,[legacy[1]]);
 assert.deepEqual(passengerVehicleLoads(scene,{nowMs:43,vehicles:[bus],legacy}),{loads:[],legacy});
 assert.equal(passengerVehicleLoads(scene,{nowMs:42,vehicles:[{...bus,route:'wrong'}]}).loads.length,0);
});
