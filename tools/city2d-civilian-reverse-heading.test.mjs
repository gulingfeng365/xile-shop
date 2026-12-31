// Deterministic ordinary vehicle gear-transition host regression.
// Run CITY_NATIONAL=1 node --test tools/city2d-civilian-reverse-heading.test.mjs.
// These are isolated exact host/source functions, not a browser or signed-road acceptance.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(env,name)=>readFileSync(process.env[env]||new URL('../site/'+name,import.meta.url),'utf8');
const host=read('XILE_ACTUAL_CITY_JS','city2d.js');
const steering=read('XILE_ACTUAL_STEERING_JS','city2d-steering.js');
const highway=read('XILE_ACTUAL_HIGHWAY_JS','city2d-highway.js');
function between(src,from,to){const a=src.indexOf(from),b=src.indexOf(to,a);assert(a>=0&&b>a);return src.slice(a,b)}
const reset=between(host,'function resetRamp()','function toggleRamp()');
const toggle=between(host,'function toggleReverse()','function currentVehicleLights(');
const tangent=host.match(/let tangent=[^;]+;/g);assert.equal(tangent.length,1);
const tail=between(host,'const offset=Math.atan2(Math.sin(tangent-heading)','bodyYaw=heading+laneYaw;')+'bodyYaw=heading+laneYaw;';
const roadMotion=between(highway,'export function roadMotion','export function roadGates').replace('export function ','function ');
const steeringCode=steering.replace(/^import[^\n]+\n/m,'').replaceAll('export function ','function ');
const control=Function(roadMotion+'\n'+steeringCode+'\nreturn {streetInput,steerStreet,streetMotion,createStreetTransmission};')();
function run(o){
 const st={heading:0,laneYaw:o.angle,bodyYaw:o.angle,reverse:o.reverse,roadTrip:o.road??null,
   throttle:0,car:true,world63OwnerPlay:o.owner??true,drivingRegistered:'ordinary-civilian'};
 // Original controls, original host gear routine, exact post-motion yaw
 // assignment and original collision guard condition. Only DOM and the
 // collision outcome are isolated; no visual position, authority or map
 // is invented. In these cases the original road has issued zero distance.
 const body=`let {heading,laneYaw,bodyYaw,reverse,roadTrip,throttle,car,world63OwnerPlay,drivingRegistered}=st;
 let planned=true,ramp={},yawRate=1,streetControlBrake=true,x=0,y=0,dt=.05;
 const elem={setAttribute(){},textContent:''};const canvas={dataset:{}},$=()=>elem,tell=()=>{},
 streetTransmission=createStreetTransmission(),setHighwayTransmissionReason=()=>{},highwayManualReason=()=>'',
 isSpecialStreetShape=()=>excluded,drivenStreetStyle=()=>'ordinary-sedan';
 const clearRoad=(x,y,a)=>!blocked||Math.abs(a-st.bodyYaw)<.003,carContactAt=()=>false;
 ${reset}\n${toggle}\ntoggleReverse();
 const immediate={heading,laneYaw,bodyYaw,reverse,planned,ramp,throttle,yawRate};
 for(let f=0;f<12;f++){${tangent[0]}\n${tail}}
 return {immediate,bodyYaw,heading,laneYaw,reverse,x,y,prior:st.bodyYaw};`;
 return Function('st','blocked','excluded','createStreetTransmission',body)(st,o.blocked,o.excluded??false,control.createStreetTransmission)
}
for(const angle of [.24,-.23])for(const reverse of [false,true])for(const blocked of [false,true]){
 test('stationary civilian gear change '+angle+' '+(reverse?'R→D':'D→R')+' blocked='+blocked,()=>{
  const x=run({angle,reverse,blocked});
  assert.equal(x.reverse,!reverse);assert.equal(x.immediate.throttle,0);
  assert.equal(x.immediate.planned,false);assert.equal(x.immediate.ramp,null);
  assert.deepEqual([x.x,x.y],[0,0]);
  assert.ok(Math.abs(x.immediate.heading+x.immediate.laneYaw-x.prior)<1e-10,'gear change reset accepted tangent');
  assert.ok(Math.abs(x.bodyYaw-x.prior)<1e-10,'stationary frame changed accepted body angle');
 });
}
for(const o of [{owner:false},{excluded:true},{road:{speed:0}}])test('independently owned/excluded vehicle retains original reset semantics '+JSON.stringify(o),()=>{
 const x=run({angle:.24,reverse:false,blocked:false,...o});assert.equal(x.immediate.laneYaw,0);assert.equal(x.bodyYaw,0)
});
function straight(mode,kind,reverse,start=0){
 let x=0,y=0,heading=0,v=start,yaw=0,wheel=0,r=reverse,dt=.05;
 const c=control.createStreetTransmission(),shifts=[];
 for(let i=0;i<100;i++){
  const keys=kind==='S'?new Set(['KeyS']):kind==='W'||kind==='manual-W'?new Set(['KeyW']):new Set();
  const [a,b]=kind==='stick-back'?[-1,0]:kind==='stick-front'?[1,0]:[0,0];
  const f=c.frame({mode,enabled:true,keys,a,b,heading,reverse:r,speed:v,dt,brake:false});
  if(f.shiftTo!==null&&f.shiftTo!==r){assert.ok(v<=1);r=f.shiftTo;c.reset();v=0;shifts.push({i,x,reverse:r})}
  const p=control.steerStreet(f.input,dt,heading,v,2.6,r,yaw,wheel);
  heading=p.heading;yaw=p.yawRate;wheel=p.wheelTurn;
  const z=control.streetMotion(v,dt,f.input,f.input.brake,r?156:500,220,heading);
  v=z.speed;const dir=r?-1:1;x+=dir*z.distance*Math.cos(heading);y+=dir*z.distance*Math.sin(heading)
 }
 return {x,y,reverse:r,speed:v,shifts};
}
for(const [mode,kind,rev,vel,sign] of [['auto','S',false,0,-1],['auto','W',true,0,1],['auto','stick-back',false,0,-1],['auto','stick-front',true,0,1],['manual','manual-W',true,0,-1],['auto','S',false,120,-1]])
 test('actual original steering and motion direction '+mode+' '+kind+' start='+vel,()=>{
  const p=straight(mode,kind,rev,vel);assert.equal(Math.sign(p.x),sign);assert.ok(Math.abs(p.y)<1e-8);
  assert.equal(p.shifts.length,kind==='manual-W'?0:1);if(sign<0)assert.ok(p.speed<=156);
 });
