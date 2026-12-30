// Current signed public road taper, existing ordinary sedan kinematics,
// exact old/candidate host gear routines. This is isolated geometry/physics,
// not an official account or browser acceptance.
import fs from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {openMapSnapshot} from '../site/city2d-map-reader.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {blockCoords,streetRow} from '../site/city2d-grid.js';
import {clearDriveHull,sweptDriveGround,driveSurface,driveSurfaceSpeed,streetDriveBoxes} from '../site/city2d-drive-ground.js';
import {models} from '../site/city2d-vehicles.js';
import {followLane,roadCenter,onRoad} from '../site/city2d-streets.js';
import {laneStepWithinDistance,streetInput,steerStreet,streetMotion,createStreetTransmission} from '../site/city2d-steering.js';
const root=process.env.XILE_REAL_WINDOW_MAP,read=p=>fs.readFileSync(root?join(root,p):new URL('../development/map-versioning/rebuild/rail-map/'+p,import.meta.url));
const pin=JSON.parse(read('pin.json')),raw=read('districts/YD-XL-XLC-YX.json'),d=JSON.parse(raw);
const sha=createHash('sha256').update(raw).digest('hex'),manifest=JSON.parse(read('manifest.json'));console.log('signed',pin.revision,sha);
if(manifest.districts.find(r=>r.id===d.district).digest!==sha)throw Error('signed mismatch');
const view=await openMapSnapshot({pin,read,acceptCandidate:true});
const native=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
const area=combineRebuildDistricts([openDistrict(d)]),ground=streetGround(area,native),cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}return cache.get(k)}});
import test from 'node:test';
import assert from 'node:assert/strict';
import {fleet} from '../site/city2d-fleet.js';
import {createDrivingLook} from '../site/city2d-projection.js';
const manifestPatch=JSON.parse(fs.readFileSync(new URL('../development/world63-r1068-civilian-reverse-heading-packed-patch.json',import.meta.url)));
const candidate=fs.readFileSync(process.env.XILE_ACTUAL_CITY_JS||new URL('../site/city2d.js',import.meta.url),'utf8');
if(process.env.XILE_ACTUAL_CITY_JS)assert.equal(createHash('sha256').update(candidate).digest('hex'),manifestPatch.asset.next);
let old=candidate;
for(const [a,b] of [...manifestPatch.asset.patches].reverse()){
 assert.equal(old.split(b).length,2);old=old.replace(b,a);
}
if(process.env.XILE_ACTUAL_CITY_JS)assert.equal(createHash('sha256').update(old).digest('hex'),manifestPatch.asset.old);
const basePoint={x:7875312,y:8336676,heading:Math.PI/2};
const q=ground.lookup(9375,11578);assert.equal(q.changed,false);
assert.equal(view.districtAt(basePoint.x,basePoint.y),d.district);
assert.ok(world.at(basePoint.x,basePoint.y).fourLane&&world.at(basePoint.x,basePoint.y).streetSection);
const sedan=fleet.find(v=>v[4]==='sedan');assert(sedan);const model=models.sedan,top=sedan[1],accel=sedan[2],turn=sedan[3];
const absYaw=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
function host(source,initial,mode='manual'){
 const between=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert(i>=0&&j>i);return source.slice(i,j)};
 const reset=between('function resetRamp()','function toggleRamp()'),toggle=between('function toggleReverse()','function currentVehicleLights(');
 const tangent=source.match(/let tangent=[^;]+;/g);assert.equal(tangent.length,1);
 const tail=between('const offset=Math.atan2(Math.sin(tangent-heading)','bodyYaw=heading+laneYaw;')+'bodyYaw=heading+laneYaw;';
 const body=`let {x,y,heading,laneYaw=0,bodyYaw=heading,reverse=false,throttle=0}=initial;let yawRate=0,wheelTurn=0,planned=false,ramp=null,streetControlBrake=false,car=true,roadTrip=null,world63OwnerPlay=true,drivingRegistered='ordinary-civilian',blocked=0,total=0;
 const elem={setAttribute(){},textContent:''},canvas={dataset:{}},$=()=>elem,tell=()=>{},streetTransmission=createStreetTransmission(),
 setHighwayTransmissionReason=()=>{},highwayManualReason=()=>'',isSpecialStreetShape=()=>false,drivenStreetStyle=()=>'sedan';
 const clearRoad=(u,v,a,_p,_d,prior=bodyYaw)=>sweptDriveGround({x,y,heading:prior},{x:u,y:v,heading:a},(x,y,h)=>clearDriveHull(world,model,x,y,h)),carContactAt=()=>false;
 ${reset}\n${toggle}\n
 const sample=()=>({x,y,heading,laneYaw,bodyYaw,reverse,throttle,blocked,total});
 function step(keys,a=0,b=0,dt=.05,inputX=null,inputY=null){
 const heldBrake=keys.has('Space');let control=streetInput(keys,a,b);
 const automatic=streetTransmission.frame({mode,enabled:true,keys,a,b,heading,reverse,speed:throttle,dt,brake:heldBrake,inputX,inputY});
 control=automatic.input;if(automatic.shiftTo!==null&&automatic.shiftTo!==reverse)toggleReverse();
 const braking=heldBrake||control.brake;
 const pose=steerStreet(control,dt,heading,throttle,turn,reverse,yawRate,wheelTurn);
 let nextHeading=pose.heading;yawRate=pose.yawRate;wheelTurn=pose.wheelTurn;
 if(clearRoad(x,y,nextHeading+laneYaw,false,true)&&!carContactAt(x,y,nextHeading+laneYaw))heading=nextHeading;else yawRate=0;
 ${tangent[0]}

 const rawLimit=reverse?Math.min(156,top):top,ground=driveSurface(world.at(x,y),x,y),limit=rawLimit*(driveSurfaceSpeed(ground)||1);
 const motion=streetMotion(throttle,dt,control,braking,limit,accel,heading);throttle=motion.speed;const direction=reverse?-1:1;
 for(let left=motion.distance;left>1e-10;left-=4){
  const len=Math.min(left,4),road=world.at(x,y),stepX=direction*len*Math.cos(heading),stepY=direction*len*Math.sin(heading);
  const [dx,dy]=driveSurface(road,x,y)==='paved'?laneStepWithinDistance(stepX,stepY,(a,b)=>followLane(road,x-road.x,y-road.y,a,b)):[stepX,stepY];
  const nx=x+dx,ny=y+dy,hullAngle=heading+laneYaw;
  if(!clearRoad(nx,ny,hullAngle,false,true,hullAngle)){throttle=0;blocked++;break}
  tangent=Math.atan2(dy*direction,dx*direction);total+=Math.hypot(dx,dy);x=nx;y=ny;
 }
 ${tail}

 return sample();
 }
 return {sample,step,shift:()=>{toggleReverse();return sample()}};
 `;
 return Function('initial','mode','createStreetTransmission','streetInput','steerStreet','streetMotion','laneStepWithinDistance','followLane','driveSurface','driveSurfaceSpeed','sweptDriveGround','clearDriveHull','world','model','top','accel','turn',body)(initial,mode,createStreetTransmission,streetInput,steerStreet,streetMotion,laneStepWithinDistance,followLane,driveSurface,driveSurfaceSpeed,sweptDriveGround,clearDriveHull,world,model,top,accel,turn)
}
const keys=k=>new Set(k?[k]:[]);
function actualStop(x){
 const h=host(old,{...basePoint,x},'manual');
 for(let f=0;f<14;f++)h.step(keys('KeyW'));
 for(let f=0;f<20&&h.sample().throttle>0;f++)h.step(keys('Space'));
 const p=h.sample();assert.equal(p.throttle,0);assert.equal(p.blocked,0);assert.ok(p.total>5&&Math.abs(p.laneYaw)>.035);assert.ok(clearDriveHull(world,model,p.x,p.y,p.bodyYaw));return p
}
for(const x of [7875312,7875492])test('actual signed narrowing street ordinary stopped D/R body angle '+x,()=>{
 const start=actualStop(x),a=host(old,start),b=host(candidate,start);
 const shiftedOld=a.shift(),shifted=b.shift();assert.equal(shifted.reverse,true);assert.equal(shifted.throttle,0);assert.deepEqual([shifted.x,shifted.y],[start.x,start.y]);
 assert.ok(absYaw(shiftedOld.heading+shiftedOld.laneYaw,start.bodyYaw)>.035);
 let oa,nb;for(let f=0;f<12;f++){oa=a.step(keys(''));nb=b.step(keys(''));assert.ok(absYaw(nb.bodyYaw,start.bodyYaw)<1e-10);assert.deepEqual([nb.x,nb.y],[start.x,start.y]);assert.ok(clearDriveHull(world,model,nb.x,nb.y,nb.bodyYaw))}
 assert.ok(absYaw(oa.bodyYaw,start.bodyYaw)>.035);
 const before=nb;let after=before;for(let f=0;f<22;f++){after=b.step(keys('KeyW'));assert.ok(clearDriveHull(world,model,after.x,after.y,after.bodyYaw))}
 assert.ok((after.x-before.x)*Math.cos(start.heading)+(after.y-before.y)*Math.sin(start.heading)<-10);
 assert.equal(after.blocked,0);assert.equal(after.reverse,true);
 for(let f=0;f<20&&b.sample().throttle>0;f++)b.step(keys('Space'));
 const rStart=b.sample();b.shift();let rEnd=b.sample();for(let f=0;f<12;f++)rEnd=b.step(keys(''));
 assert.equal(rEnd.reverse,false);assert.deepEqual([rEnd.x,rEnd.y],[rStart.x,rStart.y]);assert.ok(absYaw(rEnd.bodyYaw,rStart.bodyYaw)<1e-10);
 console.log(JSON.stringify({key:[9375,11578],mode:'manual',x,start:{x:start.x,y:start.y,heading:start.heading,bodyYaw:start.bodyYaw,acceptedDeg:start.laneYaw*180/Math.PI},oldShiftDeg:absYaw(oa.bodyYaw,start.bodyYaw)*180/Math.PI,newShiftDeg:absYaw(nb.bodyYaw,start.bodyYaw),reverseM:Math.hypot(after.x-before.x,after.y-before.y)/24,blocked:after.blocked}))
});
test('same signed taper automatic S shifts only when stationary and retreats, then W returns D',()=>{
 const start=actualStop(basePoint.x),h=host(candidate,start,'auto');let firstShift;
 for(let f=0;f<16;f++){
  const p=h.step(keys('KeyS'));if(p.reverse&&!firstShift){firstShift=p;assert.equal(p.throttle,0);assert.deepEqual([p.x,p.y],[start.x,start.y]);assert.ok(absYaw(p.bodyYaw,start.bodyYaw)<1e-10)}
 }
 assert(firstShift);const before=h.sample();
 for(let f=0;f<20;f++){const p=h.step(keys('KeyS'));assert.ok(clearDriveHull(world,model,p.x,p.y,p.bodyYaw))}
 const after=h.sample();assert.equal(after.reverse,true);assert.ok(after.y<before.y-5);assert.equal(after.blocked,0);
 let forward;for(let f=0;f<30;f++){const p=h.step(keys('KeyW'));if(!p.reverse){forward=p;break}}assert(forward);assert.equal(forward.throttle,0);assert.ok(clearDriveHull(world,model,forward.x,forward.y,forward.bodyYaw));
 console.log(JSON.stringify({mode:'automatic',firstShift:{x:firstShift.x,y:firstShift.y,heading:firstShift.bodyYaw},reverseM:Math.hypot(after.x-start.x,after.y-start.y)/24,forwardStopped:forward.throttle===0}))
});
function signedObstacle(){
 const checked=new Set();
 for(let i=9374;i<=9376;i++)for(let j=11577;j<=11579;j++){
  const cell=ground.lookup(i,j),t=cell.changed?measuredTile(ground,area,i,j):cell.tile;if(!t)continue;
  for(const [u,v,w,h] of streetDriveBoxes(t)){
   const box=[t.x+u,t.y+v,w,h],key=box.join('/');if(checked.has(key))continue;checked.add(key);
   for(const dir of [0,Math.PI/2,Math.PI,-Math.PI/2])for(const gap of [8,16,24])for(const side of [0,-8,8]){
    const c=Math.cos(dir),s=Math.sin(dir),clearance=Math.abs(c)*w/2+Math.abs(s)*h/2+model[0]+gap;
    const x=box[0]+w/2-c*clearance-s*side,y=box[1]+h/2-s*clearance+c*side;
    if(view.districtAt(x,y)!==d.district||!driveSurface(world.at(x,y),x,y)||!clearDriveHull(world,model,x,y,dir))continue;
    if(clearDriveHull(world,model,x+c*(gap+8),y+s*(gap+8),dir))continue;
    if(!clearDriveHull(world,model,x-16*c,y-16*s,dir))continue;
    return {x,y,heading:dir,bodyYaw:dir,box};
   }
  }
 }
 return null
}
test('a real current signed obstacle stops the ordinary car, then legal reverse retreats without crossing it',()=>{
 const start=signedObstacle();assert(start,'no actual legal obstruction approach fixture found');
 const h=host(candidate,start,'manual');let p;for(let f=0;f<100&&!h.sample().blocked;f++)p=h.step(keys('KeyW'));
 assert(p?.blocked>0);assert.equal(p.throttle,0);assert.ok(clearDriveHull(world,model,p.x,p.y,p.bodyYaw));
 const contact=p;h.shift();for(let f=0;f<6;f++){p=h.step(keys(''));assert.deepEqual([p.x,p.y],[contact.x,contact.y]);assert.ok(absYaw(p.bodyYaw,contact.bodyYaw)<1e-10)}
 for(let f=0;f<20;f++){p=h.step(keys('KeyW'));assert.ok(clearDriveHull(world,model,p.x,p.y,p.bodyYaw))}
 const retreat=(p.x-contact.x)*Math.cos(contact.heading)+(p.y-contact.y)*Math.sin(contact.heading);
 assert.ok(retreat < -10);assert.equal(p.blocked,contact.blocked);assert.equal(p.reverse,true);
 console.log(JSON.stringify({signedObstacle:start.box,contact:{x:contact.x,y:contact.y,heading:contact.heading},retreatM:-retreat/24,hardStop:contact.blocked,otherBlocked:p.blocked-contact.blocked}));
});
for(const [key,sign] of [['KeyA',1],['KeyD',-1]])test('real signed taper reverse steering '+key,()=>{
 const s=actualStop(basePoint.x),h=host(candidate,s,'manual');h.shift();let p;
 for(let f=0;f<8;f++){p=h.step(keys('KeyW'));assert.ok(clearDriveHull(world,model,p.x,p.y,p.bodyYaw))}
 const prior=p;for(let f=0;f<6;f++){p=h.step(new Set(['KeyW',key]));assert.ok(clearDriveHull(world,model,p.x,p.y,p.bodyYaw))}
 const delta=Math.atan2(Math.sin(p.heading-prior.heading),Math.cos(p.heading-prior.heading));
 assert.equal(Math.sign(delta),sign);assert.ok(absYaw(p.heading,prior.heading)>.01);
 assert.ok((p.x-prior.x)*Math.cos(prior.heading)+(p.y-prior.y)*Math.sin(prior.heading)<-1);assert.equal(p.blocked,0);
 console.log(JSON.stringify({reverseKey:key,steeringDeg:delta*180/Math.PI,travelM:Math.hypot(p.x-prior.x,p.y-prior.y)/24,heading:p.heading}));
});
test('same actual reverse drive advances the independent camera toward retreat without moving the body',()=>{
 const start=actualStop(basePoint.x),h=host(candidate,start,'manual'),drawing=createDrivingLook();
 const oldSample=old.slice(old.indexOf('const [driveLookX,driveLookY]=drivingLook.sample'),old.indexOf('const ox=clamp',old.indexOf('const [driveLookX,driveLookY]=drivingLook.sample')));
 const newSample=candidate.slice(candidate.indexOf('const [driveLookX,driveLookY]=drivingLook.sample'),candidate.indexOf('const ox=clamp',candidate.indexOf('const [driveLookX,driveLookY]=drivingLook.sample')));
 assert.equal(oldSample,newSample);
 const draw=Function('state','drivingLook','t','contact','const {heading,throttle,reverse}=state,scale=1.5,car=true,indoor=()=>false,roadTrip=null,scene=null,drawingLandscape=false,yaw=0,perspective=null,world63OwnerPlay=true,drivingRegistered="ordinary-civilian",isSpecialStreetShape=()=>false,drivenStreetStyle=()=>"sedan",driveCameraContactUntil=contact?t+1:0;'+newSample+'return [driveLookX,driveLookY];');
 let offset=[0,0],t=0;for(;t<1200;t+=16)offset=draw({...start,throttle:96},drawing,t,false);
 const prior=offset;offset=draw(start,drawing,t,true);assert.deepEqual(offset,prior);
 h.shift();for(let f=0;f<12;f++)h.step(keys(''));
 const before=h.sample();let p=before,peak=0;
 for(let f=0;f<90;f++){t+=16;p=h.step(keys('KeyW'),0,0,.016);const immutable={...p};const next=draw(p,drawing,t,f<34);assert.deepEqual(h.sample(),immutable);peak=Math.max(peak,1.5*Math.hypot(next[0]-offset[0],next[1]-offset[1]));offset=next;assert.ok(clearDriveHull(world,model,p.x,p.y,p.bodyYaw))}
 assert.ok(peak<=12+1e-8);assert.ok(offset[0]*Math.cos(p.heading)+offset[1]*Math.sin(p.heading)<0);assert.ok(p.y<before.y-10);
 console.log(JSON.stringify({cameraPeakPx:peak,bodyRetreatM:Math.hypot(p.x-before.x,p.y-before.y)/24,returnOffset:offset}));
});

test('raw phone down/up on actual signed taper keeps R/D independent of rotated world input and preserves every legal hull',()=>{
 const start=actualStop(basePoint.x),h=host(candidate,start,'auto');
 let first;
 for(let f=0;f<16;f++){const p=h.step(keys(''),1,0,.05,0,1);if(p.reverse&&!first){first=p;assert.equal(p.throttle,0);assert.deepEqual([p.x,p.y],[start.x,start.y]);assert.ok(absYaw(p.bodyYaw,start.bodyYaw)<1e-10)}}
 assert.ok(first,'screen-relative downward input must still shift on sideways surveyed chassis');
 const before=h.sample();
 for(let f=0;f<20;f++){const p=h.step(keys(''),-1,0,.05,0,1);assert.equal(p.reverse,true,'camera-only rotation must not change gear');assert.ok(clearDriveHull(world,model,p.x,p.y,p.bodyYaw))}
 const retreat=h.sample();assert.ok(retreat.y<before.y-5);assert.equal(retreat.blocked,0);
 let next;for(let f=0;f<40;f++){const p=h.step(keys(''),1,0,.05,0,-1);assert.ok(clearDriveHull(world,model,p.x,p.y,p.bodyYaw));if(!p.reverse){next=p;break}}
 assert.ok(next);assert.equal(next.throttle,0);assert.equal(next.blocked,0);
 console.log(JSON.stringify({rawMobileInput:true,signedRoad:'YD-XL-XLC-YX 9375/11578',retreatMeters:Math.hypot(retreat.x-start.x,retreat.y-start.y)/24,forwardStopped:next.throttle===0}))
});
