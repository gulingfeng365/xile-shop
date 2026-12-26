import {fleet,permitted,specialPermit} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {parkingBays} from '../../site/city2d-streets.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {clearDriveHull,sweptDriveGround,pickupDoorPoint} from '../../site/city2d-drive-ground.js';
import {blocker} from '../../site/city2d-geometry.js';
import {wetVehicle} from './world63-vehicle-water.mjs';
let map,registeredDepotChooser=chooseRegisteredDepotBay;
// Packed production binds the same currently published authoritative depot chooser.
export function bindRegisteredDepotChooser(chooser){if(typeof chooser!=='function')throw TypeError('registered depot chooser');registeredDepotChooser=chooser}
const realMap=()=>map??=expand(region(simulate(0)),0,()=>{});
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const finite=n=>Number.isFinite(n),angle=a=>Math.atan2(Math.sin(a),Math.cos(a)),turn=(a,b)=>Math.abs(angle(a-b));
const pose=q=>q&&Number.isSafeInteger(q.x)&&Number.isSafeInteger(q.y)&&finite(q.angle)?{x:q.x,y:q.y,angle:angle(q.angle)}:null;
const same=(a,b,t=4)=>a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<=t&&turn(a.angle,b.angle)<=.12;
const style=car=>fleet[car?.model]?.[4];
function eligible(car,now){
 return !!(car&&style(car)&&!specialPermit(car.model)&&typeof car.plate==='string'&&natural(car.purchased)&&car.purchased<=now&&natural(car.condition)&&car.condition>0&&!wetVehicle(car)&&!car.waterIncident?.recoveryDeparturePending&&
  (car.rentedUntil!==undefined?natural(car.rentedUntil)&&car.rentedUntil>now:natural(car.insuredUntil)&&car.insuredUntil>now))
}
function record(car){
 const q=car?.vehicleParking;
 return q&&['parked','driving'].includes(q.status)&&natural(q.revision)&&q.revision>0&&natural(q.at)&&pose(q.pose)?q:null
}
export function parkingMotionKey(car,identity){
 const q=record(car);
 if(q?.status!=='driving'||!Number.isSafeInteger(identity?.generation??1))return null;
 return JSON.stringify([typeof identity?.cid==='string'?identity.cid:null,identity?.generation??1,car.vehicleInstanceId??null,car.plate,car.purchased,car.model,car.city,q.revision])
}
function dryHull(world,car,p){const dim=models[style(car)];return !!(p&&dim&&world.at(p.x,p.y)&&clearDriveHull(world,dim,p.x,p.y,p.angle))}
function doorAt(world,car,p){const dim=models[style(car)];return p&&dim&&pickupDoorPoint({x:p.x,y:p.y,heading:p.angle},p.x,p.y,{halfWidth:dim[1],walkable:(x,y)=>!blocker('street',x,y,world,true),clear:(x,y,a)=>clearDriveHull(world,dim,x,y,a)})}
function initialAnchor(world,car){
 const a=registeredDepotChooser(world,{city:car.city,model:car.model});
 return a.ok?{x:Math.round(a.pickup.x),y:Math.round(a.pickup.y),angle:a.pickup.heading}:null
}
function actualAnchor(world,car){
 const q=record(car);
 if(q?.status==='parked')return pose(q.pose);
 if(car?.vehicleParking&&!q)return null; // malformed stored record never becomes a new default
 if(q)return null;
 return initialAnchor(world,car)
}
function bayContains(p,m,b){
 const a=turn(p.angle,b.heading),c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),dx=p.x-b.x,dy=p.y-b.y,u=dx*Math.cos(b.heading)+dy*Math.sin(b.heading),v=-dx*Math.sin(b.heading)+dy*Math.cos(b.heading);
 return a<=.18&&Math.abs(u)+m[0]*c+m[1]*s<=b.length/2&&Math.abs(v)+m[0]*s+m[1]*c<=b.width/2
}
export function legalRegisteredPark(world,car,p){
 if(!dryHull(world,car,p)||!doorAt(world,car,p))return null;
 const tile=world.at(p.x,p.y),m=models[style(car)];
 if(tile.network?.tunnel)return null;
 const authored=registeredDepotChooser(world,{city:car.city,model:car.model});
 if(authored.ok&&bayContains(p,m,authored.pickup))return {kind:'depot',key:authored.pickup.key};
 for(const b of parkingBays(tile)){
  const q={x:tile.x+b.x,y:tile.y+b.y,heading:b.dir===1?0:Math.PI,length:b.length,width:44};
  if(bayContains(p,m,q))return {kind:'marked-street',key:'street:'+tile.x+':'+tile.y+':'+b.x+':'+b.y}
 }
 return null
}
function previousMotion(car,identity,previous){
 const key=parkingMotionKey(car,identity);
 return key&&previous?.key===key&&natural(previous.seen)&&pose(previous.pose)?previous:null
}
// Position hints become a server-owned parking continuity record only from a
// committed departure anchor. No client supplied coordinates in park commands.
export function registeredParkingMotion(car,identity,previous,input,world=realMap()){
 const q=record(car),key=parkingMotionKey(car,identity),prior=previousMotion(car,identity,previous);
 if(!key||!q)return null;
 if(!input?.vehicle||input.room!=='street'||!input.driving)return prior;
 const p=pose(input),seen=input.seen;
 if(!eligible(car,input.worldMs)||input.style!==style(car)||!natural(seen)||!dryHull(world,car,p))return prior;
 const anchor=prior?.pose??q.pose;
 if(!prior){if(!same(p,anchor))return null}
 else{
  const elapsed=seen-prior.seen,distance=Math.hypot(p.x-anchor.x,p.y-anchor.y);
  if(elapsed<0||elapsed>5000&&!same(p,anchor)||elapsed<=5000&&distance>Math.min(2400,(fleet[car.model][1]*1.15+20)*elapsed/1000+12))return prior;
  if((distance>0||turn(p.angle,anchor.angle)>1e-6)&&!sweptDriveGround({x:anchor.x,y:anchor.y,heading:anchor.angle},{x:p.x,y:p.y,heading:p.angle},(x,y,a)=>dryHull(world,car,{x,y,angle:a})))return prior
 }
 const stationary=prior&&same(p,prior.pose,1.5)?(natural(prior.stationarySince)?prior.stationarySince:prior.seen):seen;
 return {key,seen,pose:p,stationarySince:stationary}
}
export function verifiedParkingResume(car,identity,previous,world=realMap()){
 const p=previousMotion(car,identity,previous)?.pose??null;
 return p&&dryHull(world,car,p)&&doorAt(world,car,p)?p:null
}
function footprintOverlap(a,m,b,n){
 const c=Math.cos(a.angle),s=Math.sin(a.angle),r=Math.cos(b.angle),t=Math.sin(b.angle),dx=a.x-b.x,dy=a.y-b.y;
 const rad=(x,y,L,W,u,v)=>L*Math.abs(x*u+y*v)+W*Math.abs(-x*v+y*u);
 return [[c,s],[-s,c],[r,t],[-t,r]].every(([x,y])=>Math.abs(dx*x+dy*y)<rad(x,y,m[0],m[1],c,s)+rad(x,y,n[0],n[1],r,t)+2)
}
export function vehicleParkingAction(s,id,p,a,spot,peers,check,world=realMap()){
 const car=p.caravan,model=fleet[car?.model],identity={cid:p.cid,generation:p.generation??1};
 check(a&&Object.keys(a).every(k=>['type','op','request','scope','plate','purchased'].includes(k))&&['depart','park'].includes(a.op),'停车命令必须使用真实车辆位置');
 check(eligible(car,s.now)&&model&&car.plate===a.plate&&car.purchased===a.purchased&&permitted(car.model,p,s.firms[p.firm])&&!p.ride&&!p.highwayJourney,'当前登记车或驾驶资格已变更');
 const point=pose(spot),prior=record(car),motion=previousMotion(car,identity,spot?.registeredMotion);
 check(spot?.room==='street'&&!!spot.vehicle&&spot.style===style(car)&&natural(spot.seen)&&dryHull(world,car,point)&&doorAt(world,car,point),'请从实际登记车门上车或在合法干地停车');
 const dims=models[style(car)];
 const vacant=()=>{
  for(const [otherId,other] of Object.entries(s.people)){
   const c=other.caravan,q=record(c),d=models[style(c)];if(otherId===id||q?.status!=='parked'||!d)continue;
   check(!footprintOverlap(point,dims,q.pose,d),'该车位已被其他登记车辆使用')
  }
  for(const other of peers??[]){const pointB=pose(other),dim=models[other.style];if(pointB&&dim)check(!footprintOverlap(point,dims,pointB,dim),'该车位有其他实际车辆，请勿上车或停放')}
 };
 if(a.op==='depart'){
  vacant();
  if(prior?.status==='driving'){
   const resume=verifiedParkingResume(car,identity,motion,world)??(!motion?pose(prior.pose):null);
   check(resume&&same(point,resume),'车辆仍在上次已核验位置，请实际到达车门');
   return '已核验原登记车辆及上次真实行驶位置'
  }
  const anchor=actualAnchor(world,car);
  check(anchor&&same(point,anchor),'必须从登记车辆实际提车位或已保存停车位出发');
  car.vehicleParking={status:'driving',pose:anchor,at:s.now,revision:(prior?.revision??0)+1};
  return '已从登记车辆实际车位出发'
 }
 check(prior?.status==='driving'&&motion&&motion.seen===spot.seen&&same(point,motion.pose,1)&&natural(motion.stationarySince)&&motion.seen-motion.stationarySince>=250,'请在连续核验的位置实际停稳后，再保存停车');
 const parking=legalRegisteredPark(world,car,point);
 check(parking,'请停入标线车位或正式提车场，通过真实车门及固定障碍核验');
 vacant();
 car.vehicleParking={status:'parked',pose:point,kind:parking.kind,key:parking.key,at:s.now,revision:prior.revision+1};
 return '已保存实际登记车辆停车位置；刷新后仍从原车位提车'
}
