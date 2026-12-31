import assert from 'node:assert/strict';
import {test} from 'node:test';
import {models} from '../site/city2d-vehicles.js';
import {fleet} from '../site/city2d-fleet.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {waterHullClear,clearWaterAdmissionHull,waterSweepClear} from '../site/city2d-drive-ground.js';
import {vehicleRescueAction,vehicleRescueBoard,wetVehicle,publicVehicleIncident} from '../development/society/world63-vehicle-water.mjs';
test('actual map flatbed moves and incrementally extracts stalled vehicle onto dry shore',()=>{
 const world=expand(region(simulate(0)),0,()=>{}),model=fleet.findIndex(m=>m[4]==='v-bean'),tow=fleet.findIndex(m=>m[4]==='v-tow'),dim=models['v-tow'],victimModel=models['v-bean'],angle=Math.PI/2,x=7843920+420,y=8347520+343;
 const entry={x,y:y-119-victimModel[0]-2,angle},wet={...entry,y:entry.y+44};
 assert.ok(!waterHullClear(world,victimModel,wet.x,wet.y,wet.angle));
 const owner={caravan:{model,plate:'stranded',purchased:1,condition:78,waterIncident:{stage:'rescue-requested',revision:4,entry,pose:wet}}};
 const a={generation:1,firm:0,caravan:{plate:'tow-a',model:tow,purchased:2,condition:100,insuredUntil:10000000}};
 const s={now:100000,firms:[{open:true,sector:8}],people:{owner,a}};
 const check=(v,msg)=>{if(!v)throw Error(msg)},command=op=>({op,plate:'stranded',purchased:1,revision:owner.caravan.waterIncident.revision});
 const valid=(pose)=>waterHullClear(world,dim,pose.x,pose.y,pose.angle)&&clearWaterAdmissionHull(world,dim,pose.x,pose.y,pose.angle);
 let start;
 for(let dy=100;dy<200&&!start;dy+=5){
  const pos={x,y:entry.y-dy,angle},end={...pos,y:pos.y-60};
  if(dy+44>=dim[0]+victimModel[0]+10&&[pos,end].every(valid)&&waterSweepClear(world,dim,pos,end)&&Array.from({length:61},(_,i)=>({...pos,y:pos.y-i})).every(valid))start=pos
 }
 assert.ok(start,'actual dry continuous path required');
 let seen=1000,spot=start;
 const apply=(op,pos=spot)=>{seen+=500;const message=vehicleRescueAction(s,'a',a,command(op),{...pos,seen,room:'street',vehicle:true,style:'v-tow'},check,world);spot=pos;return message};
 apply('claimRescue');apply('arriveRescue');apply('hookRescue');
 assert.deepEqual(owner.caravan.waterIncident.pose,wet);
 assert.throws(()=>apply('pullRescue',spot),'stationary truck cannot pull');
 assert.throws(()=>apply('pullRescue',{...spot,y:spot.y+10}),'wrong direction');
 assert.throws(()=>apply('pullRescue',{...spot,y:spot.y-90}),'teleport');
 let previous=wet.y,pulls=0;
 while(owner.caravan.waterIncident.dispatch.stage==='pulling'&&pulls<6){apply('pullRescue',{...spot,y:spot.y-10});assert.ok(owner.caravan.waterIncident.pose.y<previous);previous=owner.caravan.waterIncident.pose.y;pulls++}
 assert.ok(pulls>1);assert.equal(owner.caravan.waterIncident.dispatch.stage,'shore-recovered');
 const actual=structuredClone(owner.caravan.waterIncident.pose);assert.ok(waterHullClear(world,victimModel,actual.x,actual.y,actual.angle));
 assert.equal(owner.caravan.condition,78);assert.equal(a.caravan.condition,100);
 assert.ok(wetVehicle(owner.caravan),'recovered car remains disabled until actual return/repair');
 assert.ok(owner.caravan.waterIncident.shoreRecoveredAt!=null);
 assert.deepEqual(publicVehicleIncident(owner.caravan.waterIncident,s.now).pose,actual);
 apply('releaseRescue');assert.equal(owner.caravan.waterIncident.dispatch,null);
 assert.equal(owner.caravan.waterIncident.shoreRecoveredAt,s.now);assert.deepEqual(owner.caravan.waterIncident.pose,actual);
});
