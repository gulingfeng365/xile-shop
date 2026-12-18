import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const map=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
function slice(source,a,b){
 assert.equal(source.split(a).length,2,a);
 const i=source.indexOf(a),j=source.indexOf(b,i+a.length);
 assert.ok(j>i,b);return source.slice(i,j);
}
const finder=slice(map,'function openDestinationFinder(shortcut=null){',"$('trip').onclick=()=>{");
assert.match(finder,/if\(car&&!world63OwnerPlay\)\{setCar\(false\);if\(car\)return\}/);
assert.match(finder,/finder\.showModal\(\)/);
const contact=slice(map,'function stopOnVehicleContact(body){','function manualLakeFooting(){');
const fixed=slice(map,'         if(now>=staticContactUntil){','        }\n       }');
const gauge=slice(map,'    const speed=Math.round(kmh(throttle));','  }else if(nextMarchPoint){');
const paused=slice(map,'const paused=(allowPocketFoot=false,allowedPlaceNote=null)=>','\n');
const footPause=slice(map,'function footRoutePaused(){','const transitGuide=world63OwnerPlay?');
const tick=slice(map,'  const active=!footRoutePaused()&&(shoreAssist&&canAssistShore()','  rememberStreetView(previousStreetMovement&&!wasMoving);');
const modeExit=slice(map,"  resetRamp();bodyYaw=heading;reverse=false;wheelTurn=0;$('dashboard').hidden=!on;","  const style=cars[garage.selected][4];");
const create=new Function('ports',`
 let updateCount=0,contactUntil=0,staticContactUntil=0,contactSequence=0,trafficContact=null,brakeUntil=0;
 let car=true,throttle=0,yawRate=0,bodyYaw=0,heading=0,reverse=false,wheelTurn=0,phase=0,last=0;
 let wasMoving,exerting,sprintedThisFrame,frameSprintSeconds,footPaceThisFrame;
 const {clock,$,messages}=ports, performance={now:()=>clock.now};
 const world63OwnerPlay=true, mapEntryPainted=true, drivingRegistered=false, drivingDashboard=null;
 const growth={open:false},worksDialog=null,modal={open:false},talk=null,society={tradeSnapshot:()=>({me:{}})};
 const shoreAssist=null, canAssistShore=()=>false,walkingMarch=0,cab=false,bridgeRide=false,cycleRide=false,
       silverRide=false,coastRide=false,roadTrip=false,passage=false,waypoint=null,air=-1000,staggerUntil=0,
       down=new Set(),stickPointer=null,path=[];
 const indoor=()=>false,inDetention=()=>false,manualLakeFooting=()=>null,pocketModalOpen=()=>false;
 const kmh=v=>v,world={at:()=>({})},x=0,y=0,inTunnel=()=>false,crossing=()=>null,resetRamp=()=>{};
 const canvas={dataset:{},dispatchEvent(){}},roadContactEpisodes={enter:()=>true},tell=s=>messages.push(s);
 function CustomEvent() {}
 `+contact+'\n'+paused+'\n'+footPause+`
 function fixedNotice(now){`+fixed+`}
 function update(dt){updateCount++;`+gauge+`}
 function frame(t){clock.now=t;`+tick+`}
 function setCarReadout(on){`+modeExit+`car=on;}
 return {frame,fixedNotice,moveMode:setCarReadout,updates:()=>updateCount,
  hit:()=>stopOnVehicleContact({kind:'car',x:4,y:9,id:'fixture-body'}),
  timing:()=>({contactUntil,staticContactUntil,brakeUntil})};
`);
function fixture(){
 const clock={now:20},messages=[],nodes=new Map();
 const $=id=>{
  if(!nodes.has(id))nodes.set(id,{open:false,hidden:id!=='dashboard',textContent:'',setAttribute(){}});
  return nodes.get(id);
 };
 const controls=create({clock,$,messages});
 return {clock,controls,$,messages,gauge:()=> $('speedometer').textContent};
}
test('the actual short contact timer must expire even while the destination finder pauses driving',()=>{
 const a=fixture();a.controls.hit();a.controls.frame(21);
 assert.match(a.gauge(),/车辆接触$/);
 const {contactUntil,brakeUntil}=a.controls.timing();
 assert.equal(contactUntil,1070);
 a.$('travel').open=true;
 const before=a.controls.updates();
 a.controls.frame(contactUntil-1);
 assert.match(a.gauge(),/车辆接触$/);
 a.controls.frame(contactUntil);
 assert.equal(a.controls.updates(),before,'paused game must not resume driving');
 assert.equal(a.controls.timing().brakeUntil,brakeUntil);
 assert.equal(a.$('dashboard').hidden,false);
 assert.doesNotMatch(a.gauge(),/车辆接触/);
});
test('a live fixed notice can replace an expired traffic cue, then disappears on its own original limit',()=>{
 const a=fixture();a.controls.hit();a.controls.frame(21);a.$('travel').open=true;
 a.controls.fixedNotice(800);
 a.controls.frame(1070);
 assert.equal(a.gauge(),'D　0 km/h · 固定障碍');
 a.controls.frame(1349);
 assert.match(a.gauge(),/固定障碍$/);
 a.controls.frame(1350);
 assert.equal(a.gauge(),'D　0 km/h');
});
test('real subsequent contact uses its own time; exiting vehicle mode resets the historical label',()=>{
 const a=fixture();a.controls.hit();a.controls.frame(21);a.$('travel').open=true;
 a.clock.now=900;a.controls.hit();a.controls.frame(1070);
 assert.match(a.gauge(),/车辆接触$/);
 assert.equal(a.controls.timing().contactUntil,1950);
 a.controls.moveMode(false);
 assert.equal(a.$('dashboard').hidden,true);
 assert.equal(a.gauge(),'D　0 km/h');
 a.controls.frame(1951);assert.equal(a.gauge(),'D　0 km/h');
});

test('a paused empty or unrelated instrument line never invents a contact cue',()=>{
 const a=fixture();a.controls.hit();a.$('travel').open=true;
 a.controls.frame(30);assert.equal(a.gauge(),'');
 a.$('speedometer').textContent='P　5 m';
 a.controls.frame(1070);assert.equal(a.gauge(),'P　5 m');
});
