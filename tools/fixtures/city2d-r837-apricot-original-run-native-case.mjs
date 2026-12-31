import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {surveyLine,fleet,headway,apricotRideIdentity,apricotRunPose} from '../../site/city2d-apricot-network.js';
import {persistBoardedRide,readBoardedRide,restoreBoardedRide,boardedBusShouldAlight} from '../../site/city2d-bus-ride-resume.js';
const world=expand(region(simulate(0)),0,()=>{}),scope='a'.repeat(64);
const roundLast=it=>{for(;;){const q=it.next();if(q.done)return q.value}};
test('exact R837 physical Apricot survey, original run across storage and next fleet cycle',()=>{
 const active=apricotLines.find(l=>l.number===6)??apricotLines[0];
 const table=roundLast(surveyLine(world,active));
 assert.ok(table,'actual current Apricot route has certified physical survey and original timetable');
 const period=table.policy.period,count=period/headway;assert.ok(count>=2,'multi-vehicle fleet');
 const run=table.runs.find(r=>r.dir===0&&r.close>r.open+10);
 assert.ok(run);
 const revision=world.busGroundRevision?.()??0,base=table.policy.offset+period*2,
  board=base+headway+run.open+1,later=board+headway;
 const buses=fleet(table,board,revision);
 const boarded=buses.find(b=>b.route===run.r.key&&b.atStop===run.from&&b.nextStop===run.to);
 assert.ok(boarded&&boarded.stopped,JSON.stringify({key:run.r.key,from:run.from,board}));
 assert.ok(new Set(buses.map(b=>b.vehicleId)).size>=2,'actual multiple vehicles in same line fleet');
 const ride={scope,key:run.r.key,from:run.from,to:run.to,arrivalPhase:boarded.arrivalPhase,boardedPhase:board,
  vehicleId:boarded.vehicleId,cycle:boarded.cycle,serviceRevision:revision,lastPhase:board,wallAt:10000,line:{route:run.r.key,mode:'公交'}};
 const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 assert.ok(persistBoardedRide(storage,scope,ride));const restored=restoreBoardedRide(readBoardedRide(storage,scope),scope);
 assert.equal(restored.vehicleId,ride.vehicleId);assert.equal(restored.cycle,ride.cycle);assert.equal(restored.boardedPhase,board);
 const identity=apricotRideIdentity(table,restored,revision);assert.deepEqual(identity,{vehicleId:boarded.vehicleId,cycle:boarded.cycle});
 assert.equal(apricotRunPose(table,board,ride.key,revision,{rendered:boarded})?.vehicleId,boarded.vehicleId);
 assert.equal(apricotRunPose(table,board,ride.key,revision,{rendered:{...boarded,vehicleId:'different-bus'}}),null);
 const current=board+Math.min(5000,(ride.arrivalPhase-board)/2);
 const continued=apricotRunPose(table,current,ride.key,revision,{ride:restored});
 assert.ok(continued&&continued.vehicleId===boarded.vehicleId&&continued.cycle===boarded.cycle);
 // Old route-only selector after a sleep can select an entirely different
 // fleet member/cycle. It is not evidence of the original passenger.
 const arbitrary=fleet(table,later,revision).find(b=>b.route===ride.key);
 assert.ok(arbitrary&&arbitrary.vehicleId!==boarded.vehicleId||arbitrary&&arbitrary.cycle!==boarded.cycle);
 assert.equal(apricotRunPose(table,later,ride.key,revision,{ride:restored}),null);
 const legacy={...restored,vehicleId:null,cycle:null,boardedPhase:null};
 assert.deepEqual(apricotRideIdentity(table,legacy,revision),identity);
 assert.equal(apricotRunPose(table,current,ride.key,revision,{ride:legacy})?.vehicleId,boarded.vehicleId);
 for(const bad of [{...legacy,arrivalPhase:null},{...legacy,arrivalPhase:ride.arrivalPhase+17},
   {...legacy,serviceRevision:revision+1},{...legacy,from:'不存在原站'},{...restored,vehicleId:'different-bus'},
   {...restored,cycle:restored.cycle+1}]){
   assert.equal(apricotRideIdentity(table,bad,revision),null);
   assert.equal(apricotRunPose(table,current,ride.key,revision,{ride:bad}),null);
 }
 assert.equal(boardedBusShouldAlight({ride:restored,phase:current,bus:continued}),false);
 const next=table.runs[(table.runs.indexOf(run)+1)%table.runs.length];
 const atNext=ride.arrivalPhase+1;
 const exactNext=apricotRunPose(table,atNext,next.r.key,revision,{vehicleId:ride.vehicleId});
 if(exactNext){assert.equal(exactNext.vehicleId,ride.vehicleId);assert.ok(Number.isSafeInteger(exactNext.cycle));assert.equal(exactNext.nextStop,next.to)}
 assert.equal(apricotRunPose(table,atNext,next.r.key,revision,{vehicleId:'not-original'}),null);
 console.log(JSON.stringify({line:active.number,fleetCount:buses.length,original:ride.vehicleId,originalCycle:ride.cycle,laterVehicle:arbitrary.vehicleId,laterCycle:arbitrary.cycle,originalHeld:true,legacyRecovered:true,badStampRejected:6,throughVehiclePreserved:!!exactNext,formalWrites:0}));
});
