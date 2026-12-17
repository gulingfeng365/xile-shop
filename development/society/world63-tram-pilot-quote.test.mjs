import assert from 'node:assert/strict';
import {test} from 'node:test';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {tramBridgeBranch} from '../../site/city2d-corridors.js';
import {tramPassengerPilot,tramPilotPlatforms} from './world63-tram-passenger.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {quoteTramPilot,checkQuotedTramDoor} from './world63-tram-pilot-quote.mjs';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const {origin,destination:terminal}=tramPilotPlatforms(world);
const branch=p=>tramBridgeBranch(world.at(p.pad.x,p.pad.y));
const [north]=branch(origin).points,[otherNorth]=branch(terminal).points;
const clock={protocol:dualPhaseV1,revision:2,rate:1.5,paused:false,worldMs:800000000,motionMs:35000};
const account={world:'isolated-formal-game',cid:'registered-role',generation:2};
const run={...tramPassengerPilot,world:account.world,runId:'authority-run:1',vehicleId:'authority-tram:9'};
const presence=p=>({...account,...p,motionMs:clock.motionMs,clockRevision:clock.revision,level:'surface',mode:'street',approachClear:true});
const stopped=(seq,motionMs)=>({world:run.world,runId:run.runId,vehicleId:run.vehicleId,line:run.line,
 direction:run.direction,clockRevision:clock.revision,seq,motionMs,...origin.centre,speed:0,stop:origin.name,
 doors:'north-open',platformClear:true});
const availability=Object.freeze({source:'public-passenger-motion',world:run.world,runId:run.runId,vehicleId:run.vehicleId,
 from:run.from,to:run.to,frameSequence:12,clockRevision:clock.revision,remainingSeats:5,boardableUntil:clock.motionMs+35000});
const state=()=>({world,clock,run,account,previous:stopped(11,34800),frame:stopped(12,34900),
 availability,presence:presence({x:north.x+28,y:north.y}),destination:{...otherNorth,x:otherNorth.x+25,id:'real-local-street-destination',
 world:run.world,level:'surface',mode:'street'}});
const verify=(s)=>assert.equal(quoteTramPilot(s).kind,'unavailable');

test('both real street connectors and the two measured footbridges are the leg endpoints',()=>{
 const args=state(),result=quoteTramPilot(args);
 assert.equal(result.kind,'available');
 const [street,enter,ride,egress,final]=result.legs;
 assert.equal(street.kind,'walk-north-pavement');assert.ok(street.distanceUnits>=28);
 assert.deepEqual(street.to,{x:north.x,y:north.y});
 assert.deepEqual(enter.to,origin.pad);
 assert.deepEqual(egress.from,terminal.pad);
 assert.deepEqual(egress.to,{x:otherNorth.x,y:otherNorth.y});
 assert.equal(final.to.x,args.destination.x);
 assert.deepEqual(ride,{kind:'ride',from:origin.name,to:terminal.name,direction:-1});
 assert.equal(Object.hasOwn(result,'fare'),false);
 verify({...args,destination:{...args.destination,...terminal.pad}});
 verify({...args,presence:{...args.presence,x:origin.entrance.x,y:origin.entrance.y+165}});
});

test('no quote without a supplied same observed passenger vehicle with capacity and time for normal walking',()=>{
 const args=state();
 verify({...args,availability:null});
 for(const change of [{source:'driver-shift'},{vehicleId:'another'},{runId:'another'},{world:'another'},
  {frameSequence:95},{remainingSeats:0},{boardableUntil:37000},{boardableUntil:155001}])
  verify({...args,availability:{...availability,...change}});
 verify({...args,frame:{...args.frame,doors:'closed'}});
 verify({...args,frame:{...args.frame,speed:1}});
 verify({...args,presence:{...args.presence,generation:999}});
 verify({...args,clock:{...clock,paused:true,rate:0}});
});

test('the provisional quote never boards the player and still requires the real door at boarding time',()=>{
 const args=state(),quote=quoteTramPilot(args);
 assert.equal(checkQuotedTramDoor(quote,args).kind,'unavailable');
 const atDoor={...args,presence:presence(origin.pad)};
 assert.equal(checkQuotedTramDoor(quote,atDoor).kind,'at-open-door');
 assert.equal(checkQuotedTramDoor(quote,{...atDoor,presence:{...atDoor.presence,approachClear:false}}).kind,'unavailable');
 assert.equal(checkQuotedTramDoor({...quote,boardableUntil:34999},atDoor).kind,'unavailable');
 assert.equal(checkQuotedTramDoor(quote,{...atDoor,availability:{...availability,remainingSeats:0}}).kind,'unavailable');
});
