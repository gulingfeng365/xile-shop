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

test('street button cannot board indoors or use a remote parked record as door evidence',()=>{
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const actions=source.slice(source.indexOf('function syncStreetActions(){'),source.indexOf('\ninstallStreetActions();'));
 const run=new Function(`
 const world63OwnerPlay=true,streetActions={},streetBoard={},canvas={dataset:{}},$=id=>({streetActions,streetBoard})[id];
 const registeredParked={key:'combat:test',spot:{x:900,y:800}},combatParkedVehicles=new Map(),x=420,y=490;
 let inside=true,door=false,car=false,streetTramRide=null,silverRide=null,hijackedCar=null,mounts=0;
 let busWait=null,autoTrip=null;
 const indoor=()=>inside,nearbyBoardTarget=()=>null,nearbyBoardableBus=()=>null,nearbyBoardableTram=()=>null,
  nearbyCarjackTarget=()=>null,visibleRoadScenes=[],readyOfficialVehicleDoor=()=>door,
  combatParkedRecord=()=>registeredParked,setCar=on=>{mounts++;car=on},tell=()=>{};
 ${actions}
 installStreetActions();
 const hidden=()=>{syncStreetActions();return streetBoard.hidden&&streetActions.hidden};
 const room=hidden();streetBoard.onclick();
 inside=false;const far=hidden();streetBoard.onclick();
 door=true;const near=!hidden();streetBoard.onclick();syncStreetActions();
 const exit=streetBoard.textContent;streetBoard.onclick();
 return {room,far,near,exit,mounts,car};
 `);
 assert.deepEqual(run(),{room:true,far:true,near:true,exit:'下车',mounts:2,car:false});
});

test('a departing bus cannot turn a boarding click into a carjack between press and release',()=>{
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const actions=source.slice(source.indexOf('function syncStreetActions(){'),source.indexOf('\ninstallStreetActions();'));
 const run=new Function('refresh','input',`
 const world63OwnerPlay=true,streetActions={},streetBoard={},canvas={dataset:{}},$=id=>({streetActions,streetBoard})[id];
 let bus={},car=false,streetTramRide=null,silverRide=null,hijackedCar=null,jacks=0;
 let busWait=null,autoTrip=null;
 const x=10,y=10,visibleRoadScenes=[],indoor=()=>false,nearbyBoardableBus=()=>bus,
  nearbyBoardableTram=()=>null,readyOfficialVehicleDoor=()=>false,nearbyCarjackTarget=()=>({x,y,route:'taxi'}),
  tryStreetCarjack=()=>{jacks++;return {}},tell=()=>{};
 ${actions}
 installStreetActions();syncStreetActions();
 const press=()=>input==='key'?streetBoard.onkeydown?.({key:' '}):streetBoard.onpointerdown?.({});
 const before=streetBoard.textContent;
 press();bus=null;if(refresh)syncStreetActions();streetBoard.onclick();
 const intercepted=jacks;
 syncStreetActions();press();streetBoard.onclick();
 return [before,intercepted,streetBoard.textContent,jacks];
 `);
 for(const input of ['key','pointer'])for(const refresh of [false,true]){
  assert.deepEqual(run(refresh,input),['上车',0,'抢车',1]);
 }
});

test('a pending boarding or navigation action cannot turn a held street button into a different action',()=>{
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const actions=source.slice(source.indexOf('function syncStreetActions(){'),source.indexOf('\ninstallStreetActions();'));
 const run=new Function('state',`
 const world63OwnerPlay=true,streetActions={},streetBoard={},canvas={dataset:{}},$=id=>({streetActions,streetBoard})[id];
 let car=false,streetTramRide=null,silverRide=null,hijackedCar=null,busWait=null,autoTrip=null,jacks=0,mounts=0;
 const x=10,y=10,visibleRoadScenes=[],indoor=()=>false,nearbyBoardableBus=()=>null,
  nearbyBoardableTram=()=>null,readyOfficialVehicleDoor=()=>state==='queue',nearbyCarjackTarget=()=>({x,y}),
  tryStreetCarjack=()=>{jacks++;return {}},setCar=()=>{mounts++},tell=()=>{};
 ${actions}
 installStreetActions();syncStreetActions();
 const before=streetBoard.textContent;
 streetBoard.onpointerdown({});
 if(state==='queue')busWait={route:'selected'};else autoTrip={};
 streetBoard.onclick();
 return [before,streetBoard.hidden,streetActions.hidden,canvas.dataset.carjackTarget,jacks,mounts];
 `);
 assert.deepEqual(run('queue'),['上车',true,true,undefined,0,0]);
 assert.deepEqual(run('navigation'),['抢车',true,true,undefined,0,0]);
});
