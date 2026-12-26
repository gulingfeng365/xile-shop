import assert from 'node:assert/strict';
import {test} from 'node:test';
import {models} from '../site/city2d-vehicles.js';
import {fleet} from '../site/city2d-fleet.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {waterHullClear,clearWaterAdmissionHull,waterSweepClear} from '../site/city2d-drive-ground.js';
import {vehicleRescueAction,vehicleRescueBoard,publicVehicleIncident} from '../development/society/world63-vehicle-water.mjs';
test('mapped dry flatbed dispatch, exclusive claims, constrained motion, no fabricated recovery',()=>{
 const world=expand(region(simulate(0)),0,()=>{}),model=fleet.findIndex(m=>m[4]==='v-bean'),tow=fleet.findIndex(m=>m[4]==='v-tow');
 assert.ok(tow>=0);const dim=models['v-tow'],angle=Math.PI/2,x=7843920+420,y=8347520+343;
 const entry={x,y:y-119-models['v-bean'][0]-2,angle},wet={x,y:y+20,angle};
 const owner={caravan:{model,plate:'stranded',purchased:1,condition:78,waterIncident:{stage:'rescue-requested',revision:4,entry,pose:wet}}};
 const towPerson=plate=>({generation:1,firm:0,caravan:{plate,model:tow,purchased:2,condition:100,insuredUntil:10000000}});
 const a=towPerson('tow-a'),b=towPerson('tow-b'),bad=towPerson('tow-bad');bad.firm=null;
 const s={now:100000,firms:[{open:true,sector:8}],people:{owner,a,b,bad}};
 const check=(v,msg)=>{if(!v)throw Error(msg)},command=op=>({op,plate:'stranded',purchased:1,revision:owner.caravan.waterIncident.revision});
 const valid=(pose)=>waterHullClear(world,dim,pose.x,pose.y,pose.angle)&&clearWaterAdmissionHull(world,dim,pose.x,pose.y,pose.angle);
 let poses;
 for(let dy=110;dy<230&&!poses;dy+=5){
  const seq=[{x:entry.x,y:entry.y-dy,angle},{x:entry.x,y:entry.y-dy+10,angle},{x:entry.x,y:entry.y-dy+20,angle}];
  if(seq.every(valid)&&waterSweepClear(world,dim,seq[0],seq[2]))poses=seq
 }
 assert.ok(poses,'real dry shore approach required');
 const [start,step,arrive]=poses,spot=(pos,seen=1000)=>({...pos,seen,room:'street',vehicle:true,style:'v-tow'});
 const perform=(actor,op,pos,seen)=>vehicleRescueAction(s,actor,s.people[actor],command(op),spot(pos,seen),check,world);
 assert.equal(vehicleRescueBoard(s,'bad').length,0);assert.equal(vehicleRescueBoard(s,'a').length,1);
 assert.throws(()=>perform('bad','claimRescue',start));
 assert.throws(()=>vehicleRescueAction(s,'a',a,command('claimRescue'),{...spot(start),style:'v-bean'},check,world));
 perform('a','claimRescue',start);
 assert.equal(owner.caravan.waterIncident.dispatch.stage,'claimed');
 assert.equal(vehicleRescueBoard(s,'b').length,0);assert.throws(()=>perform('b','claimRescue',start));
 assert.equal(publicVehicleIncident(owner.caravan.waterIncident,s.now).dispatch.responder,undefined);
 assert.throws(()=>perform('a','rescueCheckpoint',step,1005));
 assert.throws(()=>perform('a','arriveRescue',{...arrive,x:arrive.x+5000},1500));
 perform('a','rescueCheckpoint',step,1500);
 assert.equal(owner.caravan.waterIncident.dispatch.stage,'enroute');
 perform('a','arriveRescue',arrive,2000);
 assert.equal(owner.caravan.waterIncident.dispatch.stage,'arrived');assert.equal(owner.caravan.waterIncident.stage,'rescue-requested');
 assert.equal(owner.caravan.condition,78);assert.deepEqual(owner.caravan.waterIncident.pose,wet);
 assert.equal(a.caravan.condition,100);
 assert.throws(()=>perform('a','arriveRescue',arrive,2500));
 perform('a','releaseRescue',arrive,2500);
 assert.equal(vehicleRescueBoard(s,'b').length,1);assert.deepEqual(owner.caravan.waterIncident.pose,wet);
});
