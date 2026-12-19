import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('official standalone controls are hidden, Finder locates vehicles, and map controls only act at the door or while driving',()=>{
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.ok(source.includes("locateVehicle.id='findOwnedVehicle'"));
 assert.ok(source.includes("$('mobility').hidden=world63OwnerPlay"));
 assert.ok(!source.includes('findTransitServices'));
 const guard=source.slice(source.indexOf('function readyOfficialVehicleDoor(){'),source.indexOf("$('vehicle').onclick="));
 const fixture="let x=0,y=0,car=false,cab=false,bridgeRide=false,passage=false,cycleRide=false,silverRide=false,coastRide=false; const control={}; const $=()=>control; let registeredParked={spot:{x:0,y:0},scope:'p',key:'t',model:2},waypoint={depotKey:'t'}, valid=true,door=false,side=0,finder=0,mounts=0,nextRegisteredRoad=null; const indoor=()=>false,society={visualReturnScope:()=>'p'},registeredTitle=()=>valid?{key:'t'}:null,pickupGuard=()=>{},vehicleDoor=()=>door,setCar=on=>{car=on;mounts++}; function openDestinationFinder(){finder++} function beginRoad(){} function combatParkedRecord(){return null};";
 const sequence="syncOfficialVehicleAction(); const hiddenBefore=control.hidden; useOfficialMapVehicleAction(); door=true;x=300;syncOfficialVehicleAction(); const remote=control.hidden; x=0;valid=false;syncOfficialVehicleAction();const other=control.hidden;valid=true;syncOfficialVehicleAction();const label=control.textContent,visible=!control.hidden;useOfficialMapVehicleAction();syncOfficialVehicleAction();const exit=control.textContent;useOfficialMapVehicleAction();return {hiddenBefore,remote,other,label,visible,exit,mounts,finder,car};";
 const result=new Function(fixture+guard+sequence)();
 assert.deepEqual(result,{"hiddenBefore":true,"remote":true,"other":true,"label":"上车","visible":true,"exit":"下车","mounts":2,"finder":1,"car":false});
});
