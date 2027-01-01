// This adapter has no terrain, vehicle or speed catalogue of its own.
import {blocker} from '../../../site/city2d-geometry.js';
import {pedestrianVehicleBlocked} from '../../../site/city2d-traffic.js';
import {footGait} from '../../../site/city2d-journey-guide.js';
import {validPoint} from './access.mjs';

export function walkingRules({world,bounds,permission,body,bodies,canEnter}){
 if(!world||![permission,body,bodies,canEnter].every(f=>typeof f==='function'))throw Error('missing map adapters');
 function fits(p,x,y,profile){
  if(!validPoint({room:p.room,x,y},bounds)||canEnter(p,x,y)!==true)return false;
  // Custom rooms and coast overlays stay with their owners. A missing
  // special-surface rule is a denial, not a grant to use the base map.
  if(profile.special)return profile.fits?.(p,x,y)===true;
  return !blocker(p.room,x,y,world,true,false);
 }
 function step(p,input,ms){
  if(p.vehicle||!Number.isFinite(ms)||ms<=0||ms>100||permission(p)!==true)return null;
  const profile=body(p);
  if(!profile||!fits(p,p.x,p.y,profile))return null;
  const {dx,dy,run}=input;
  if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)>1||Math.abs(dy)>1)return null;
  if(!dx&&!dy||profile.paused)return {x:p.x,y:p.y};
  // Running requires the existing effort/fitness provider. It owns the
  // reserve and suspension rules and may decline acceleration.
  const {pace}=footGait({wantsRun:run===true&&profile.stride?.canRun===true,moving:true,
   outside:p.room==='street',formal:profile.formal===true,stride:profile.stride,seconds:ms/1000});
  if(!Number.isFinite(pace)||pace<0||!Number.isFinite(profile.maxPace)||pace>profile.maxPace)return null;
  const distance=pace*ms/1000/Math.max(1,Math.hypot(dx,dy));
  const steps=Math.max(1,Math.ceil(distance*Math.hypot(dx,dy)/2));
  if(steps>64)return null;
  const road=p.room==='street'?bodies(p):[];
  if(!Array.isArray(road))return null;
  let {x,y}=p;
  for(let i=0;i<steps;i++){
   const u=x+dx*distance/steps,v=y+dy*distance/steps;
   if(dx&&!pedestrianVehicleBlocked(road,x,y,u,y)&&fits(p,u,y,profile))x=u;
   if(dy&&!pedestrianVehicleBlocked(road,x,y,x,v)&&fits(p,x,v,profile))y=v;
  }
  return {x,y};
 }
 return {step,allowed:p=>!p.vehicle&&permission(p)===true};
}
