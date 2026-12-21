// Isolated adapter. The caller owns the scene clock, actor identities,
// world-space poses and projected positions. Never use registration form
// data for them. One surface snapshot covers the entire search area.
import {reserveOrigin} from './origin-reservation.mjs';
import {roadVehicleFootprint,roadVehicleContact,stationaryRoadOverlap} from '../../site/city2d-traffic.js';

function validPoint(p){
 return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)
}
function pose(p){
 if(!validPoint(p)||!Number.isFinite(p.angle))throw Error('车辆位置无效');
 return p
}
function pathClear(p,a,b,radius){
 const dx=b.x-a.x,dy=b.y-a.y;
 const t=Math.min(1,Math.max(0,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
 return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)>=radius
}

export function originSceneClear(point,scene,now){
 if(!validPoint(point)||!Number.isFinite(now)||!Number.isFinite(scene?.at)||
    scene.at>now||now-scene.at>250||scene.complete!==true||
    !Array.isArray(scene.people)||!Array.isArray(scene.vehicles))throw Error('现场数据不完整或已过期');
 for(const person of scene.people){
  const end=person?.next??person;
  if(!validPoint(person)||!validPoint(end))throw Error('人物位置无效');
  if(!pathClear(point,person,end,32))return false
 }
 const foot={x:point.x,y:point.y,halfLength:12,halfWidth:12,c:1,s:0,level:'surface'};
 for(const vehicle of scene.vehicles){
  if(!['surface','underpass'].includes(vehicle?.level))throw Error('缺少车辆道路层级');
  if(vehicle.level==='underpass'&&(!vehicle.next||vehicle.next.level==='underpass'))continue;
  const start=roadVehicleFootprint(pose(vehicle));
  const {x,y,angle}=pose(vehicle.next??vehicle);
  const end=vehicle.next?roadVehicleFootprint({...vehicle,x,y,angle}):start;
  // Touching at the start also counts. The drive solver normally allows
  // an already-overlapping vehicle to move away.
  if(stationaryRoadOverlap(start,foot)||stationaryRoadOverlap(end,foot)||
     roadVehicleContact([foot],start,end))return false
 }
 return true
}
export function reserveSceneOrigin(db,world,actor,choice,readScene,clock=Date.now){
 if(typeof readScene!=='function'||typeof clock!=='function')throw Error('缺少现场数据源');
 // reserveOrigin evaluates the guard again just before the atomic debit.
 return reserveOrigin(db,world,actor,choice,p=>originSceneClear(p,readScene(),clock()))
}
