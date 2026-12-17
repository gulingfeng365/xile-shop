import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {compilePhysicalBus,apricotBus,apricotBusAt} from '../site/city2d-physical-bus.js';
import {stampApricotBoarding,issuedApricotRead} from '../site/city2d-bus-continuation.js';
import {busRideView,officialBusRide} from '../development/society/world63-bus-ride.mjs';

const scope='9'.repeat(64),world=region(simulate(0));
expand(world,0,()=>{});
const route=compilePhysicalBus(world,apricotBus);
assert.ok(route);
const phase=1000,worldMs=1802480205842,generation=3;
const [a,b]=route.stations,me={generation},run=route.key+':0:0';
const clock=(motionMs,paused=false)=>({protocol:'world63-dual-phase-v1',motionMs,worldMs,paused,rate:paused?0:1.5,revision:3});
const get=(motionMs,p=me,paused=false)=>({readOnly:true,preview:false,paused,trafficClock:clock(motionMs,paused),
 visualReturnScope:scope,me:{generation:p.generation,...busRideView(p)}});
function check(condition,reason){if(!condition)throw Error(reason)}
officialBusRide({now:worldMs},me,{type:'busRide',op:'board',route:route.key,run,from:a.name,to:b.name,generation,request:'recovery-real-ride'},
 {room:'street',x:a.footX,y:a.footY,generation},check,clock(phase));

test('an issued same-owner run reuses the same physical bus at the world motion phase after refresh',()=>{
 const returnAt=phase+17050,snapshot=get(returnAt),result=issuedApricotRead(snapshot,route,scope);
 assert.equal(result.state,'riding');assert.equal(result.id,me.busJourney.id);
 assert.deepEqual(result.vehicle,apricotBusAt(returnAt,route));
 assert.equal(result.vehicle.nextStop,b.name);
 assert.deepEqual(result.stamp,stampApricotBoarding({phase,route,from:a.name,to:b.name,observed:apricotBusAt(phase,route)}));
 assert.equal(issuedApricotRead(snapshot,null,scope).state,'awaiting-route');
 assert.equal(issuedApricotRead(get(returnAt,me,true),route,scope).state,'riding','paused clock may show the same fixed physical pose');
 assert.equal(issuedApricotRead(get(me.busJourney.arrivalMotion),route,scope).state,'due');
 assert.equal(issuedApricotRead(get(me.busJourney.arrivalMotion+Math.ceil(route.cycleMs)),route,scope).state,'due','cannot use next cycle');
});
test('never substitute a seat or run from visual cache, different scope, wrong generation or changed local geometry',()=>{
 const snapshot=get(22001);
 assert.equal(issuedApricotRead(get(22001,{generation}),route,scope).state,'none');
 assert.equal(issuedApricotRead(snapshot,route,'a'.repeat(64)).state,'invalid');
 assert.equal(issuedApricotRead({...snapshot,readOnly:false},route,scope).state,'invalid');
 assert.equal(issuedApricotRead({...snapshot,preview:true},route,scope).state,'invalid');
 assert.equal(issuedApricotRead(get(phase-1),route,scope).state,'invalid');
 assert.equal(issuedApricotRead({...snapshot,trafficClock:{worldMs,paused:false,rate:50}},route,scope).state,'invalid');
 assert.equal(issuedApricotRead({...snapshot,me:{...snapshot.me,generation:4}},route,scope).state,'invalid');
 for(const patch of [{cycle:1},{run:route.key+':1:0'},{vehicle:'wrong-vehicle'},{arrivalMotion:me.busJourney.arrivalMotion+1},{stops:[b.name,a.name]}]){
  const other={...snapshot,me:{...snapshot.me,busJourney:{...snapshot.me.busJourney,...patch}}};
  assert.equal(issuedApricotRead(other,route,scope).state,'invalid');
 }
 assert.equal(issuedApricotRead(snapshot,{...route,legs:route.legs.map(l=>({...l,travel:l.travel+200}))},scope).state,'invalid');
});
test('the first-frame reader and in-motion renderer never board, charge or report the bus pose as walking presence',()=>{
 const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const society=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
 assert.match(src,/busRestorePending=state==='ready'&&!changed&&prepareIssuedBusView\(t\)/);
 const isolated=src.slice(src.indexOf('function finishIssuedBusView('),src.indexOf('const silverCurbWait='));
 assert.doesNotMatch(isolated,/\.compete\(|fetch\(|enterSilverBus\(|rememberStreetView\(/);
 assert.match(isolated,/streetView:\[x,y\]/);
 assert.match(isolated,/now\.vehicle\?\.cycle!==result\.stamp\.cycle/);
 assert.match(src,/\(\)=>!coastRide&&!silverRide\?\.issuedReadOnly&&society\?\.live\(\)/);
 assert.match(society,/if\(world63OwnerPlay&&!command\)\{\s*officialFarm=[\s\S]{0,250}issuedBusRead=result\.readOnly===true/);
});
