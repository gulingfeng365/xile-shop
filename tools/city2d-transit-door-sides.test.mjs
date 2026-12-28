import assert from 'node:assert/strict';
import test from 'node:test';
import {nearestTransitDoorSlot,streetBusAccess,transitDoorAccess,transitDoorSlots,transitPassengerDoorSides,transitVehicle,tramSet} from '../site/city2d-vehicles.js';
import {drawTraffic} from '../site/city2d-traffic.js';

function canvas(orbit=0){
 const fills=[],labels=[];
 const noop=()=>{};
 const c=new Proxy({orbit,fillStyle:null,strokeStyle:null,beginPath(){},moveTo(){},lineTo(){},closePath(){},
  fill(){fills.push(this.fillStyle)},stroke(){},save(){},restore(){},translate(){},scale(){},rotate(){},
  fillText:s=>labels.push(s),fillRect(){},arc(){},roundRect(){},setTransform(){},createLinearGradient(){return{addColorStop(){}}},
  bezierCurveTo(){}},
  {get(o,key){return key in o?o[key]:noop}});
 return {c,fills,labels}
}
const doorPaint=fills=>fills.includes('#efbd68')||fills.includes('#1b322c');

test('road buses and coaches expose only vehicle-right passenger doors',()=>{
 assert.deepEqual(transitPassengerDoorSides('公交'),[1]);
 assert.deepEqual(transitPassengerDoorSides('大巴'),[1]);
 const bus={bus:true,stopped:true,atStop:'右站',x:0,y:0,angle:0,doorX:36,doorY:30,footX:36,footY:40,mode:'公交',color:'#317865'};
 assert.equal(streetBusAccess(bus).side,1);
 assert.equal(transitDoorAccess(bus,'公交',1).side,1);
 assert.equal(transitDoorAccess(bus,'公交',-1),null);
 assert.equal(streetBusAccess({...bus,doorY:-30,footY:-40}),null);
 const coach={...bus,mode:'大巴',doorX:40,doorY:30,footX:40,footY:42};
 assert.equal(transitDoorAccess(coach,'大巴',1).side,1);
 assert.equal(transitDoorAccess(coach,'大巴',-1),null);
});

test('street buses keep a visible right door while moving and open only that side when stopped',()=>{
 const moving={bus:true,stopped:false,x:0,y:0,angle:0,color:'#317865',route:'silver-bus:01'};
 const right=canvas(0),left=canvas(Math.PI);
 drawTraffic(right.c,[moving],0);drawTraffic(left.c,[moving],0);
 assert.equal(right.fills.includes('#efbd68'),true,'moving bus still draws the closed right door');
 assert.equal(left.fills.includes('#efbd68'),true,'right door remains painted when the camera faces the left flank');
 assert.equal(right.fills.includes('#1b322c'),false);
 assert.equal(left.fills.includes('#1b322c'),false);
 const stopped={...moving,stopped:true,atStop:'银杏路',doorX:36,doorY:30,footX:36,footY:40};
 const open=canvas(0);drawTraffic(open.c,[stopped],0);
 assert.equal(open.fills.includes('#1b322c'),true);
 assert.deepEqual(open.labels,['车门侧']);
});

test('closed and open buses reuse the same right-side door slots without spawning an extra door',()=>{
 const slots=transitDoorSlots('公交');
 assert.equal(slots.length,2);
 assert.deepEqual(slots.map(s=>s.i),[0,7]);
 const stopped={bus:true,stopped:true,atStop:'银杏路',x:0,y:0,angle:0,doorX:36,doorY:30,footX:36,footY:40,color:'#317865'};
 const access=streetBusAccess(stopped),opened=nearestTransitDoorSlot('公交',access.u);
 assert.equal(opened.i,7);
 assert.ok(slots.some(s=>s.i===opened.i&&s.a===opened.a&&s.b===opened.b&&s.u===opened.u));
 const moving={bus:true,stopped:false,x:0,y:0,angle:0,color:'#317865'};
 const closed=canvas(0),open=canvas(0);
 transitVehicle(closed.c,0,0,0,'公交','#317865',0,{streetDoor:null});
 transitVehicle(open.c,0,0,0,'公交','#317865',0,{streetDoor:access});
 const closedDoors=closed.fills.filter(k=>k==='#efbd68').length;
 const openDoors=open.fills.filter(k=>k==='#efbd68').length;
 assert.equal(closedDoors,2);
 assert.equal(openDoors,2);
 assert.equal(closed.fills.filter(k=>k==='#1b322c').length,0);
 assert.equal(open.fills.filter(k=>k==='#1b322c').length,2);
 const coachSlots=transitDoorSlots('大巴');
 assert.ok(coachSlots.length===1||coachSlots.length===2);
 assert.deepEqual(coachSlots.map(s=>s.i),[0,7]);
 assert.equal(nearestTransitDoorSlot('大巴',36).i,7);
 const coachClosed=canvas(0),coachOpen=canvas(0);
 transitVehicle(coachClosed.c,0,0,0,'大巴','#9c642e',0,{streetDoor:null});
 transitVehicle(coachOpen.c,0,0,0,'大巴','#9c642e',0,{streetDoor:{side:1,u:36}});
 assert.equal(coachClosed.fills.filter(k=>k==='#efbd68').length,coachSlots.length);
 assert.equal(coachOpen.fills.filter(k=>k==='#1b322c').length,coachSlots.length);
 for(const mode of ['有轨电车','地铁','城际']){
  const railSlots=transitDoorSlots(mode);
  assert.ok(railSlots.length>=1,mode);
  const shut=canvas(0),ajar=canvas(0);
  transitVehicle(shut.c,0,0,0,mode,'#ba5341',0,{doors:0});
  transitVehicle(ajar.c,0,0,0,mode,'#ba5341',0,{doors:1});
  assert.equal(shut.fills.filter(k=>k==='#efbd68').length,ajar.fills.filter(k=>k==='#efbd68').length);
 }
});

test('trams, metro and intercity rail draw and expose doors on both body sides',()=>{
 for(const mode of ['有轨电车','地铁','城际','普通铁路']){
  assert.deepEqual(transitPassengerDoorSides(mode),[-1,1],mode);
  const pose={x:10,y:20,angle:0};
  const right=transitDoorAccess(pose,mode,1),left=transitDoorAccess(pose,mode,-1);
  assert.equal(right.side,1);assert.equal(left.side,-1);
  assert.ok(right.thresholdY>pose.y);assert.ok(left.thresholdY<pose.y);
  assert.ok(right.curbY>right.thresholdY);assert.ok(left.curbY<left.thresholdY);
  const a=canvas(0),b=canvas(Math.PI);
  transitVehicle(a.c,0,0,0,mode==='普通铁路'?'城际':mode,'#ba5341',0,{doors:0});
  transitVehicle(b.c,0,0,0,mode==='普通铁路'?'城际':mode,'#ba5341',0,{doors:0});
  assert.equal(doorPaint(a.fills),true,mode+' near/default view');
  assert.equal(doorPaint(b.fills),true,mode+' reverse orbit');
 }
 const tram=canvas(0);tramSet(tram.c,0,0,1,'#b8523e',0,0);
 assert.equal(doorPaint(tram.fills),true);
});

test('high-speed rail coaches draw passenger doors on both sides',()=>{
 assert.deepEqual(transitPassengerDoorSides('高铁'),[-1,1]);
 const pose={x:0,y:0,angle:0};
 assert.ok(transitDoorAccess(pose,'高铁',1));
 assert.ok(transitDoorAccess(pose,'高铁',-1));
 const a=canvas(0),b=canvas(Math.PI);
 transitVehicle(a.c,0,0,0,'高铁','#326299',0,{coach:true});
 transitVehicle(b.c,0,0,0,'高铁','#326299',0,{coach:true});
 assert.equal(a.fills.includes('#efbd68'),true);
 assert.equal(b.fills.includes('#efbd68'),true);
});
