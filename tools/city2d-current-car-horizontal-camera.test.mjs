import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import * as projection from '../site/city2d-projection.js';
import {camera} from '../site/city2d-orbit.js';
import {fleet} from '../site/city2d-fleet.js';
import {models} from '../site/city2d-vehicles.js';

// Exercise the running draw() camera call site, with a bounded fake renderer
// and fixed camera inputs. No browser account, steering, collision or writes.
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const draw=source.slice(source.indexOf('function draw(t){'));
const start='  const {w,h,d}=size,base=';
const end='  const flatCabin=flatTrainCabin(),yawAngle=angle(),actors=[];';
const cameraOffsets=draw.slice(draw.indexOf(start),draw.indexOf(end));
assert.ok(cameraOffsets.startsWith(start)&&cameraOffsets.includes('const oy='));
const makeFrame=new Function('scope','with(scope){'+cameraOffsets+';return {scale,ox,oy,driveLookX,driveLookY};}');
const cars=fleet;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const x=7843920,y=8346716; // Silver Ginkgo boundary, from audited real geometry
const world={w:20000000,h:20000000,top:0};
function frame(override={},point=x){
 const scope={...projection,cars,models,garage:{selected:0},world,clamp,
  x:point,y,coreX:0,coreY:0,size:{w:320,h:1120,d:2},zoom:1.55,
  t:0,car:true,heading:0,bodyYaw:0,throttle:cars[0][1],yaw:0,
  indoor:()=>false,world63OwnerPlay:true,roadTrip:null,perspective:null,scene:null,drawingLandscape:false,...override};
 const look=projection.createDrivingLook();
 let result;
 for(let t=0;t<8000;t+=16)result=makeFrame({...scope,t,drivingLook:look});
 const {scale,ox,oy}=result,{w,h}=scope.size;
 return {...result,cam:camera(scope.yaw,point,y,w,h,scale,ox,oy,!scope.yaw)};
}

function within(a,b){assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);}
test('the exact current-car camera keeps the sedan shell in view on both sides of a narrow-screen street seam',()=>{
 for(const yaw of [0,Math.PI])for(const xx of [x-1,x,x+1]){
  const {cam,scale,driveLookX}=frame({heading:yaw,bodyYaw:yaw},xx);
  const px=models.sedan[0]*scale;
  assert.ok(cam.sx-px>=5.99999&&cam.sx+px<=314.00001,JSON.stringify({yaw,xx,cx:cam.sx,px}));
  within(Math.abs(driveLookX),(160-6)/scale-models.sedan[0]);
 }
});
test('keeps driving look-ahead unchanged when it fits and leaves north/south look and orbit untouched',()=>{
 const [lookX,lookY]=projection.drivingLookTarget(.37,200);
 const a=frame({size:{w:390,h:844,d:2},zoom:1,heading:.37,bodyYaw:.37,throttle:200});
 within(a.driveLookX,lookX);within(a.driveLookY,lookY);
 const b=frame({heading:Math.PI/2,bodyYaw:Math.PI/2});
 within(b.driveLookX,0);within(b.driveLookY,66);
 const c=frame({yaw:Math.PI/4});within(c.driveLookX,0);within(c.driveLookY,0);within(c.cam.sx,160);
});
test('does not change walking, legacy street or the highway cutaway',()=>{
 for(const override of [{car:false},{roadTrip:{id:'cutaway'}}]){
  const v=frame(override);within(v.driveLookX,0);within(v.driveLookY,0)
 }
 const v=frame({world63OwnerPlay:false});
 within(v.driveLookX,99);within(v.driveLookY,0)
});
