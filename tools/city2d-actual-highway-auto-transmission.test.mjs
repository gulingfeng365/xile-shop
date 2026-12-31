import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as steering from '../site/city2d-steering.js';
import {expressLinks,motorway,drive as driveRoad,approach} from '../site/city2d-highway.js';
import {seats} from '../site/city2d-nation-data.js';
import {national,pixelsPerKm} from '../site/city2d-grid.js';
assert.equal(national,true,'CITY_NATIONAL=1 required');
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const city=read('city2d.js'),guide=read('city2d-journey-guide.js');
function part(src,a,b){const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i);return src.slice(i,j)}
const step=part(city,'  const [inputX,inputY]=streetMovementInput(stick,down);','   [x,y]=step.position;');
const input=part(guide,'export const streetMovementInput=','// Manual input and route').replace('export ','');
const toggle=part(city,'function toggleReverse(){','function currentVehicleLights');
const create=Function('api',`
 const {q,steering,driveRoad}=api,roadTrip=q,world63OwnerPlay=true,car=true,cars=[[null,660,410]],garage={selected:0},performance={now:()=>1000};
 const streetTransmission=steering.createStreetTransmission(),highwayTransmissionFrame=steering.highwayTransmissionFrame,highwayManualReason=steering.highwayManualReason,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 let laneYaw=0,reverse=false,roadPosting=false,brakePointer=null,brakeUntil=0,transmissionMode='auto',streetControlBrake=false,throttle=0,roadTransmissionReason='',down=new Set(),stick=[0,0],stickPointer=null;
 const drivingRegistered='ordinary-title',isSpecialStreetShape=()=>false,drivenStreetStyle=()=> 'sedan';
 const output={};const $=id=>({setAttribute:(k,v)=>output[id]=v,textContent:''});
 const tell=()=>{},resetRamp=()=>{},syncTransmissionMode=reason=>{roadTransmissionReason=reason},setHighwayTransmissionReason=reason=>{roadTransmissionReason=reason};
 ${input}
 ${toggle}
 return {get reverse(){return reverse},get reason(){return roadTransmissionReason},manualShift:toggleReverse,setMode(mode){transmissionMode=mode},tick({keys=[],pad=[0,0],brake=false,dt=.05,posting=false}={}){
  down=new Set(keys);stick=pad;brakePointer=brake?7:null;roadPosting=posting;
  ${step} return step;
  }
 }};
`);
function route({paid=false,entry=0,at}={}){
 const link=expressLinks()[0],q=motorway(...seats[link.from].center.map(n=>n*pixelsPerKm),link.to,{surveyOnly:true,expressId:link.id});
 assert.ok(q?.gates?.length);q.official=true;q.entryAt=entry;q.issue=()=>false;
 if(paid)for(const g of q.gates)g.paid=true;
 q.at=at??(paid?q.gates[0].at+3000:entry);return q;
}
const run=q=>create({q,steering,driveRoad});
function frames(h,n,input){for(let i=0;i<n;i++)h.tick(input)}
function until(h,fn,input,max=300){for(let i=0;i<max;i++){h.tick(input);if(fn())return i+1}return 0}
const up={pad:[0,-1]},down={pad:[0,1]};
test('actual surveyed highway: held forward accelerates, opposite direction stops before automatic R, then forward again',()=>{
 const q=route({paid:true}),h=run(q),start=q.at;
 frames(h,24,up);assert(q.at>start&&q.speed>0&&!h.reverse);
 const shifts=until(h,()=>h.reverse,down);assert(shifts>6,'automatic reverse missing or shifted while moving');assert.equal(q.speed,0);
 const stop=q.at;frames(h,18,down);assert(q.at<stop&&q.speed>0&&h.reverse,'down direction must accelerate actual R, not remain brake');
 const forward=until(h,()=>!h.reverse,{keys:['ArrowUp']});assert(forward>6);assert.equal(q.speed,0);
 const back=q.at;frames(h,18,{keys:['KeyW']});assert(q.at>back&&!h.reverse)
});
test('ordinary explicit brake or opposing keys cannot select reverse; mode change restores original manual direction',()=>{
 const q=route({paid:true}),h=run(q);frames(h,20,up);
 frames(h,200,{pad:[0,1],brake:true});assert.equal(q.speed,0);assert.equal(h.reverse,false);
 const still=q.at;frames(h,20,{keys:['Space','KeyS']});assert.equal(q.at,still);assert.equal(h.reverse,false);
 frames(h,20,{keys:['ArrowUp','KeyS']});assert.equal(q.at,still);assert.equal(h.reverse,false);
 frames(h,3,down);h.setMode('manual');frames(h,20,down);assert.equal(h.reverse,false);
 h.manualShift();assert(h.reverse);frames(h,18,up);assert(q.at<still&&q.speed>0);
 h.manualShift();assert(h.reverse,'original no manual shift while moving');
});
test('unpaid formal gate and ETC failure retain exact stop and explicit manual retreat, no automatic gate escape',()=>{
 for(const etc of [false,true]){
  const q=route(),gate=q.gates[0],h=run(q);q.at=gate.at-200;q.speed=30;q.etc=etc;
  assert(until(h,()=>q.waitingGate===gate,up));assert.equal(q.at,gate.at);assert.equal(q.speed,0);assert.equal(gate.paid,false);
  frames(h,50,down);assert.equal(h.reverse,false,'automatic R cannot bypass waiting-gate escape');assert.equal(q.at,gate.at);assert.equal(gate.paid,false);
  h.manualShift();assert(h.reverse);
  delete q.waitingGate; // exact original toll-peel UI after deliberate stop-and-R
  frames(h,30,up);assert(h.reverse&&q.at<gate.at,'up must keep retreat even after failed-gate marker naturally clears');
  assert.equal(gate.paid,false);frames(h,200,{keys:['Space']});h.manualShift();assert.equal(h.reverse,false);
  assert(until(h,()=>q.waitingGate===gate,up));assert.equal(q.at,gate.at);assert.equal(gate.paid,false)
 }
});
test('initial formal road anchor cannot trigger automatic abort by braking, ordinary forward then starts',()=>{
 const q=route(),h=run(q);frames(h,60,down);assert.equal(q.at,q.entryAt);assert.equal(h.reverse,false);
 frames(h,8,up);assert(q.at>q.entryAt);assert.equal(h.reverse,false)
});
test('highway pull-over and manual switch preserve original control rules; pending authority read drops auto-shift timer',()=>{
 const q=route({paid:true}),h=run(q);approach(q,'exit');
 h.tick(down);assert.equal(h.reverse,false,'active original pull-over brake remains an explicit stop');assert.equal(q.pullOver,undefined);
 const a=q.at;frames(h,3,down);h.tick({posting:true});frames(h,3,down);assert.equal(h.reverse,false,'pending authority cannot count suspended shift time');
 assert(until(h,()=>h.reverse,down,4));assert.equal(q.at,a);
});
