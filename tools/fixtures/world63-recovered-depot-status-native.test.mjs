import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {patchRecoveredDepotAsset} from '../world63-recovered-depot-status-packed.mjs';
const f=JSON.parse(readFileSync(new URL('./world63-recovered-depot-status-r810-proof.json',import.meta.url),'utf8')).fragments;
const oldSoc=f.oldSoc,oldCity=f.oldCity,newSoc=f.newSoc,newCity=f.newCity;
assert.equal(patchRecoveredDepotAsset('/city2d-society.js',oldSoc),newSoc);
assert.equal(patchRecoveredDepotAsset('/city2d.js',oldCity),newCity);
const runSoc=(source,car,rental=false,play=true)=>{
 const texts=[],buttons=[],calls=[];
 const env={car,rental,world63OwnerPlay:play,intro:{},data:{paused:false},el:(_,tag,value)=>texts.push(value),button:(_,label,fn,disabled)=>buttons.push({label,callback:fn.toString(),disabled:!!disabled}),quoteCar:()=>({service:25}),yuan:n=>String(n),sync:()=>calls.push('sync'),dispatchCar:()=>calls.push('dispatch'),online:{refresh:()=>calls.push('refresh')}};
 new Function('env','with(env){'+source+'\n}')(env);
 return {texts,buttons,calls};
};
const runCity=(source,wet,{present=true,indoors=false}={})=>{
 const nav=[],messages=[],calls=[];
 const env={indoor:()=>indoors,car:false,cab:false,bridgeRide:false,passage:false,cycleRide:false,registeredTitle:()=>present?{model:2,key:'fixture'}:null,projectRegisteredParking:()=>({spot:{x:50,y:60}}),currentWetVehicle:()=>wet,guideWalkingDestination:(label,x,y)=>nav.push({label,x,y}),tell:s=>messages.push(s),guideParkedCar:(...args)=>calls.push(args)};
 new Function('env','with(env){'+source+'\nreturn markRegisteredPickup(2)}')(env);
 return {nav,messages,calls};
};
const shore={stage:'rescue-requested',shoreRecoveredAt:5,pose:{x:150,y:200,angle:0},entry:{x:10,y:20},revision:4};
const depot={...shore,depotRecoveredAt:9};
const repaired={...depot,stage:'cleared',repairedAt:10,recoveryDeparturePending:true};
const car=wet=>({waterIncident:wet,model:2,condition:wet?.stage==='cleared'?100:78});
test('R810 originally calls a returned depot a riverbank; current status label matches existing confirmed depot',()=>{
 for(const rental of [false,true]){
  const b=runSoc(oldSoc,car(depot),rental),n=runSoc(newSoc,car(depot),rental);
  assert.match(b.texts[1],/干岸/);assert.match(n.texts[1],/实际车库接收位/);
  assert.match(n.texts[0],rental?/待现场退租/:/待维修/);
  assert.deepEqual(n.buttons,b.buttons);assert.deepEqual(n.calls,[]);
 }
 const b=runCity(oldCity,depot),n=runCity(newCity,depot);assert.match(b.nav[0].label,/干岸/);
 assert.match(n.nav[0].label,/实际车库接收位/);assert.deepEqual([n.nav[0].x,n.nav[0].y],[b.nav[0].x,b.nav[0].y]);assert.match(n.messages[0],/现场维修或按原规则退租/);assert.deepEqual(n.calls,b.calls);
});
test('shore, entry, unknown, ownership and no vehicle paths retain behavior exactly',()=>{
 const entry={stage:'stalled',entry:{x:10,y:20},revision:2};
 for(const state of [shore,entry,null]){for(const play of [true,false])assert.deepEqual(runSoc(newSoc,car(state),false,play),runSoc(oldSoc,car(state),false,play));assert.deepEqual(runCity(newCity,state),runCity(oldCity,state))}
 for(const over of [{present:false},{indoors:true}])assert.deepEqual(runCity(newCity,depot,over),runCity(oldCity,depot,over))
});
test('only authoritative repaired pending-departure state gains a read-only location/next-step notice',()=>{
 const b=runSoc(oldSoc,car(repaired)),n=runSoc(newSoc,car(repaired));assert.deepEqual(b.texts,[]);assert.equal(n.texts.length,1);assert.match(n.texts[0],/实际车库接收位/);assert.match(n.texts[0],/实际上车后才能出库/);assert.deepEqual(n.buttons,b.buttons);assert.deepEqual(n.calls,[]);
 for(const state of [{...repaired,recoveryDeparturePending:false},{...repaired,repairedAt:null},{...repaired,pose:null},{...repaired,depotRecoveredAt:null}])assert.deepEqual(runSoc(newSoc,car(state)),runSoc(oldSoc,car(state)));
 assert.deepEqual(runSoc(newSoc,{...car(repaired),condition:79}),runSoc(oldSoc,{...car(repaired),condition:79}));assert.deepEqual(runSoc(newSoc,car(repaired),false,false),runSoc(oldSoc,car(repaired),false,false));
});
