import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const obstacle=city.slice(city.indexOf('const feet=!car'),city.indexOf('const forcedStop=trafficContact'));
const hull=city.slice(city.indexOf('const solid=[...obstacles,'),city.indexOf('const busPriority=world63OwnerPlay'));
const sample=(state={})=>Array.from(runInNewContext(obstacle+hull+';solid.map(q=>q.kind)',{
 x:200,y:300,world:{at:()=>({})},pedestrianRoadPlace:()=> 'road',
 car:null,cycleRide:null,cab:null,passage:null,bridgeRide:null,trainRide:null,
 silverRide:null,streetTramRide:null,coastRide:null,sports:{active:()=>false},
 driverBody:()=>({kind:'driver'}),twoWheelProps:()=>({kind:'bike'}),
 parked:{kind:'parked'},combatSolids:[],localBuses:[{kind:'bus'}],localRoadBody:v=>v,
 ...state
}));
test('a rider does not add a second surface obstacle to the vehicle',()=>{
 for(const ride of ['silverRide','streetTramRide','coastRide','bridgeRide','trainRide','passage','cab']){
  assert.deepEqual(sample({[ride]:{}}),['parked','bus']);
 }
});
test('walking, waiting, alighting and driving retain real collision bodies',()=>{
 assert.deepEqual(sample(),['pedestrian','parked','bus']);
 assert.deepEqual(sample({busWait:{}}),['pedestrian','parked','bus']);
 assert.deepEqual(sample({silverRide:null,localBuses:[]}),['pedestrian','parked']);
 assert.deepEqual(sample({car:true}),['driver','parked','bus']);
 assert.deepEqual(sample({cycleRide:{}}),['bike','parked','bus']);
 assert.deepEqual(sample({sports:{active:()=>true}}),['parked','bus']);
});
