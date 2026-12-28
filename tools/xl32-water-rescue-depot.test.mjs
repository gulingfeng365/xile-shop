import assert from 'node:assert/strict';
import {test} from 'node:test';
import {models} from '../site/city2d-vehicles.js';
import {fleet} from '../site/city2d-fleet.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {waterHullClear,clearWaterAdmissionHull,waterSweepClear} from '../site/city2d-drive-ground.js';
import {vehicleRescueAction,vehicleRescueBoard,wetVehicle,publicVehicleIncident} from '../development/society/world63-vehicle-water.mjs';
test('real registered depot bay reached only by actual dry tow checkpoints, no invented depot return',()=>{
 const world=expand(region(simulate(0)),0,()=>{}),model=fleet.findIndex(m=>m[4]==='v-bean'),tow=fleet.findIndex(m=>m[4]==='v-tow'),dim=models['v-tow'],victimModel=models['v-bean'];
 const valid=(pose,m)=>waterHullClear(world,m,pose.x,pose.y,pose.angle)&&clearWaterAdmissionHull(world,m,pose.x,pose.y,pose.angle);
 let found;
 for(let city=0;city<63&&!found;city++){
  const depot=chooseRegisteredDepotBay(world,{city,model});
  if(!depot.ok)continue;
  const p=depot.pickup,angle=p.heading,ux=Math.round(Math.cos(angle)),uy=Math.round(Math.sin(angle));
  if(!Number.isInteger(p.x)||!Number.isInteger(p.y))continue;
  const target={x:p.x,y:p.y,angle};
  for(const sign of [1,-1])for(let gap=130;gap<=210&&!found;gap+=10){
   if(gap<dim[0]+victimModel[0]+8)continue;
   const a={...target,x:target.x-sign*ux*40,y:target.y-sign*uy*40};
   const b={...a,x:a.x+sign*ux*gap,y:a.y+sign*uy*gap};
   const paths=Array.from({length:41},(_,i)=>({car:{...a,x:a.x+sign*ux*i,y:a.y+sign*uy*i},truck:{...b,x:b.x+sign*ux*i,y:b.y+sign*uy*i}}));
   if(paths.every(({car,truck})=>valid(car,victimModel)&&valid(truck,dim)))found={city,depot,target,a,b,sign,ux,uy};
  }
 }
 assert.ok(found,'at least one surveyed legal depot dry approach');
 const {city,target,a:startCar,b:startTow,sign,ux,uy}=found;
 const owner={caravan:{city,model,plate:'stranded',purchased:1,condition:78,waterIncident:{stage:'rescue-requested',revision:4,entry:startCar,pose:startCar,shoreRecoveredAt:500}}};
 const worker={generation:1,firm:0,caravan:{plate:'tow-a',model:tow,purchased:2,condition:100,insuredUntil:10000000}};
 const s={now:100000,firms:[{open:true,sector:8}],people:{owner,worker}};
 const check=(v,msg)=>{if(!v)throw Error(msg)},command=op=>({op,plate:'stranded',purchased:1,revision:owner.caravan.waterIncident.revision});
 let spot=startTow,seen=1000;const apply=(op,pos=spot)=>{seen+=500;const r=vehicleRescueAction(s,'worker',worker,command(op),{...pos,seen,room:'street',vehicle:true,style:'v-tow'},check,world);spot=pos;return r};
 apply('claimRescue');apply('arriveRescue');
 // A different active incoming order holds the same verified bay. The
 // second responder must choose another actual parking footprint or refuse.
 const first=found.depot.pickup,reservation={key:first.key,city:first.city,x:first.x,y:first.y,angle:first.heading,length:first.length,width:first.width,source:first.source};
 s.people.other={caravan:{city,model,plate:'other',purchased:3,condition:78,waterIncident:{stage:'rescue-requested',revision:1,entry:{...startCar,x:startCar.x+10000},pose:{...startCar,x:startCar.x+10000},recoveryDepot:reservation,dispatch:{responder:'another',expiresAt:s.now+3600,stage:'hauling'}}}};
 try {apply('beginHaul');assert.notEqual(owner.caravan.waterIncident.recoveryDepot.key,first.key);apply('releaseRescue');apply('claimRescue');apply('arriveRescue')}
 catch(e){assert.match(e.message,/接收车位/)}
 delete s.people.other;
 apply('beginHaul');
 const q=()=>owner.caravan.waterIncident;
 assert.equal(q().recoveryDepot.key,found.depot.pickup.key);assert.equal(q().dispatch.stage,'hauling');
 assert.throws(()=>apply('unloadDepot'),'premature depot unloading');
 assert.throws(()=>apply('haulCheckpoint'),'stationary truck');
 for(let n=0;n<4;n++){apply('haulCheckpoint',{...spot,x:spot.x+sign*ux*10,y:spot.y+sign*uy*10});assert.notEqual(q().depotRecoveredAt,s.now);}
 assert.equal(q().pose.x,target.x);assert.equal(q().pose.y,target.y);
 apply('unloadDepot');assert.equal(q().depotRecoveredAt,s.now);
 assert.equal(owner.caravan.condition,78);assert.ok(wetVehicle(owner.caravan));assert.equal(vehicleRescueBoard(s,'worker').length,0);
 assert.deepEqual(publicVehicleIncident(q(),s.now).pose,target);
 console.log({actualCity:city,actualBay:q().recoveryDepot.key,returned:true,condition:owner.caravan.condition})
});

test('actual dry route turn retains lagged target path instead of sideways translation',()=>{
 const world=expand(region(simulate(0)),0,()=>{}),model=fleet.findIndex(m=>m[4]==='v-bean'),tow=fleet.findIndex(m=>m[4]==='v-tow'),dim=models['v-tow'],victimModel=models['v-bean'];
 const depot=chooseRegisteredDepotBay(world,{city:0,model});assert.ok(depot.ok);
 const p=depot.pickup,valid=(q,m)=>waterHullClear(world,m,q.x,q.y,q.angle)&&clearWaterAdmissionHull(world,m,q.x,q.y,q.angle);
 let route;
 for(let x=p.x-720;x<p.x+720&&!route;x+=24)for(let y=p.y-720;y<p.y+720&&!route;y+=24){
  const start={x,y,angle:0},truck={x:x+240,y,angle:0},straight={x:x+280,y,angle:0},turned={x:x+280,y:y+40,angle:Math.PI/2};
  const targetSteps=Array.from({length:81},(_,i)=>({x:x+i,y,angle:0}));
  const truckStraight=Array.from({length:41},(_,i)=>({x:x+240+i,y,angle:0}));
  const truckTurn=Array.from({length:41},(_,i)=>({x:x+280,y:y+i,angle:i/40*Math.PI/2}));
  if([start,truck,straight,turned].every((q,i)=>valid(q,i===0?victimModel:dim))&&targetSteps.every(q=>valid(q,victimModel))&&truckStraight.every(q=>valid(q,dim))&&truckTurn.every(q=>valid(q,dim)))route={start,truck,straight,turned}
 }
 assert.ok(route,'mapped dry intersection with actual two-hull clearance');
 const {start,truck,straight,turned}=route;
 const target={key:p.key,city:0,x:p.x,y:p.y,angle:p.heading,length:p.length,width:p.width,source:p.source};
 const owner={caravan:{city:0,model,plate:'stranded-turn',purchased:1,condition:78,waterIncident:{stage:'rescue-requested',revision:2,entry:start,pose:start,shoreRecoveredAt:10,recoveryDepot:target,dispatch:{stage:'hauling',responder:'worker',generation:1,plate:'tow-turn',purchased:2,expiresAt:999999,claimedAt:5,last:truck,lastSeen:1000,coupling:240,trail:[start,truck],hauled:0}}}};
 const worker={generation:1,firm:0,caravan:{plate:'tow-turn',model:tow,purchased:2,condition:100,insuredUntil:10000000}},s={now:100000,firms:[{open:true,sector:8}],people:{owner,worker}};
 const check=(v,msg)=>{if(!v)throw Error(msg)},apply=(p,seen)=>vehicleRescueAction(s,'worker',worker,{op:'haulCheckpoint',plate:owner.caravan.plate,purchased:1,revision:owner.caravan.waterIncident.revision},{...p,seen,room:'street',vehicle:true,style:'v-tow'},check,world);
 apply(straight,1500);assert.deepEqual(owner.caravan.waterIncident.pose,{x:start.x+40,y:start.y,angle:0});
 apply(turned,2000);assert.deepEqual(owner.caravan.waterIncident.pose,{x:start.x+80,y:start.y,angle:0});
 assert.equal(owner.caravan.waterIncident.dispatch.last.y,truck.y+40);assert.equal(owner.caravan.condition,78);
 assert.ok(owner.caravan.waterIncident.dispatch.trail.length>=3);
});
