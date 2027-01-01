// A per-viewer subscription to original route samples. No NPC registry,
// household state, timetable, navigation, dialogue or economic writes.
// The host supplies visible candidates and current permissions per frame.
import {identity,locate,nearbyRoutineReply} from '../../../site/city2d-routine.js';
import {pedestrianVehicleBlocked} from '../../../site/city2d-traffic.js';
import {label,natural,positive} from './protocol.mjs';
import {sameActor,validPoint} from './access.mjs';

export function routineFeed(c,{map,bounds,permitted,current}){
 if(typeof permitted!=='function'||typeof current!=='function')throw Error('routine owner');
 const p={...c.actor},handle=c.generation;
 let at=-1,version=0,people=new Map(),frame=null,following=null;
 function live(){
  const a=c.actor;
  return !c.closed&&!c.frozen&&c.ready&&c.generation===handle&&sameActor(a,p)&&
    p.owner===a.owner&&p.room===a.room&&current(c)===true;
 }
 function allowed(id,row){
  try{return permitted(c.actor,id,row)===true&&!row.riding?.has(id)}
  catch{return false}
 }
 function clear(){frame=null;people.clear();following=null}
 function update(row,ids){
  if(!row||!live()||row.epoch!==p.epoch||row.world!==p.world||
     !natural(row.worldMs)||!positive(row.version)||!Array.isArray(row.companies)||
     !row.changes||!Array.isArray(ids)){clear();return false}
  if(row.worldMs<at||row.version<version)return false;
  const next=new Map();
  try{
   for(const id of new Set(ids)){
    if(!label(id)||id===p.alias||!allowed(id,row))continue;
    const person=identity(id);
    if(!person||person.visitor||person.id!==id)continue;
    const q=locate(map,person,row.worldMs,row.companies,row.changes,false,true);
    if(!q||q.id!==id||q.room!==p.room||!validPoint(q,bounds))continue;
    next.set(id,{alias:id,world:p.world,epoch:p.epoch,room:q.room,x:q.x,y:q.y,vehicle:false,
      action:q.step?'walking':'stationary'});
   }
   if(!live()){clear();return false}
  }catch{clear();return false}
  at=row.worldMs;version=row.version;
  // A change in generation, vehicle, floor, roster or line of sight must
  // remove the old on-foot sample. Never keep the previous pose as fallback.
  frame=row;people=next;
  if(!people.has(following)||row.outing?.id!==following||!natural(row.outing?.until)||row.outing.until<=at||c.actor.vehicle)following=null;
  return true;
 }
 function active(id){
  if(!live()){clear();return false}
  if(!people.has(id)||!allowed(id,frame)){
   people.delete(id);if(following===id)following=null;
   return false;
  }
  return true;
 }
 function peers(){
  if(!live())clear();
  for(const id of people.keys())active(id);
  return new Map([...people].map(([k,v])=>[k,{...v}]));
 }
 function follow(id){
  following=null;
  if(!active(id)||frame.outing?.id!==id||!natural(frame.outing.until)||
    frame.outing.until<=at||c.actor.vehicle)return false;
  following=id;return true;
 }
 function target(bodies){
  if(!following||!active(following)||!Array.isArray(bodies)||c.actor.vehicle)return null;
  const q=people.get(following);
  // Return the owner's obstruction decision. A blocked direct path must
  // not run through a vehicle. Existing pathing may wait or detour.
  const blocked=pedestrianVehicleBlocked(bodies,c.actor.x,c.actor.y,q.x,q.y);
  return {id:following,blocked,...(blocked?{}:{x:q.x,y:q.y})};
 }
 function reply(id){
  if(!active(id))return null;
  return nearbyRoutineReply(map,identity(id),at,frame.companies,frame.changes,c.actor);
 }
 return {update,clear,peers,follow,target,reply,manual:()=>{following=null}};
}
