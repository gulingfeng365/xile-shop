import {originY,width} from '../../site/city2d-region.js';
import {rail,railY,railways,stations} from '../../site/city2d-corridors.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {tramPlatformAnchor} from '../../site/city2d-transit.js';
import {tramGroundBody} from '../../site/city2d-vehicles.js';
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';

// Read-only motion-to-passenger handoff for one real westbound 杏林 T1 leg.
// Callers must read world clock, run, prior/current frames, and role position
// from authority-owned records. None is a client argument. This code does
// not create a run, derive one from decorative trackScene, issue a boarding
// receipt or treat the street sign as a platform approach.
export const tramPassengerPilot=Object.freeze({
 line:'杏林 T1',from:'杏林书院',to:'杏林广场',direction:-1
});
const {line,from,to,direction}=tramPassengerPilot;
const ageMs=500,atDoorRadius=8,maxTravelPerMs=.48;
const finite=Number.isFinite;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const id=v=>typeof v==='string'&&v.length>0&&v.length<=120;

export function tramPilotPlatforms(world){
 const route=railways[0];
 if(route?.name!==line||route.path[0]!==to||route.path[1]!==from)return null;
 const validate=name=>{
  const s=stations.find(q=>q.name===name&&q.city===route.railCity);
  const tile=s&&world?.at(s.i*width,originY(s.j));
  const entrance=tramPlatformAnchor(s,tile);
  if(!entrance||tile.network?.tunnel||tile.avenue.edge)return null;
  const centre={x:tile.x+631,y:tile.y+railY(direction)};
  const hull=tramGroundBody(centre.x,centre.y,direction);
  if(!hull)return null;
  // The centre articulation section's painted aperture is at local -1;
  // mirror in westbound direction. The north boarding pad is at rail.platform.
  const door={x:centre.x-direction,y:centre.y+hull.halfWidth*direction};
  const pad={x:door.x,y:tile.y+rail.mid+rail.platform*direction};
  if(Math.abs(pad.y-door.y)<=7||pedestrianRoadPlace(tile,pad.x,pad.y))return null;
  for(let y=pad.y;y<=door.y;y++)if(blocker('street',pad.x,y,world,true))return null;
  return {name,entrance,centre,door,pad};
 };
 const origin=validate(from),destination=validate(to);
 return origin&&destination&&origin.centre.y===destination.centre.y&&
  origin.centre.x>destination.centre.x?{origin,destination}:null;
}

export function readTramPassengerService({world,clock,run,previous,frame,account}={}){
 const denied=null;
 let t;
 try{t=admittedWorldClock(clock,{dual:true})}catch{return denied}
 if(t.protocol!==dualPhaseV1||t.paused||
    ![run?.world,run?.runId,run?.vehicleId,account?.cid].every(id)||
    run.world!==account.world||!natural(account.generation)||run.line!==line||run.from!==from||run.to!==to||
    run.direction!==direction)return denied;
 const match=f=>f?.world===run.world&&f.runId===run.runId&&f.vehicleId===run.vehicleId&&
  f.line===line&&f.direction===direction&&f.clockRevision===t.revision&&
  natural(f.motionMs)&&f.motionMs<=t.motionMs&&[f.x,f.y,f.speed].every(finite)&&f.speed>=0;
 if(!match(previous)||!match(frame)||previous.seq+1!==frame.seq||previous.motionMs>=frame.motionMs||
    frame.motionMs-previous.motionMs>ageMs||t.motionMs-frame.motionMs>ageMs)return denied;
 const geometry=tramPilotPlatforms(world);
 if(!geometry)return denied;
 const {origin,destination}=geometry;
 const onTrack=f=>f.y===origin.centre.y&&f.x>=destination.centre.x&&f.x<=origin.centre.x;
 if(!onTrack(previous)||!onTrack(frame)||frame.x>previous.x||
    previous.x-frame.x>maxTravelPerMs*(frame.motionMs-previous.motionMs))return denied;
 const at=(p,f)=>f.stop===p.name&&f.doors==='north-open'&&f.platformClear===true&&f.speed===0&&f.x===p.centre.x&&f.y===p.centre.y;
 const platform=at(origin,previous)&&at(origin,frame)?origin:
  at(destination,previous)&&at(destination,frame)?destination:null;
 return {t,geometry,platform};
}

export function tramPassengerHandoff(input={}){
 const {run,frame,account,presence,receipt}=input,denied={kind:'unverified'};
 const read=readTramPassengerService(input);
 if(!read)return denied;
 const {t,geometry:{origin,destination},platform}=read;
 const publicView={runId:run.runId,vehicleId:run.vehicleId,x:frame.x,y:frame.y,direction,motionMs:frame.motionMs};
 if(receipt){
  // A persisted server boarding receipt from this exact run and role;
  // old runs, identities, phase revisions and voided receipts cannot resume.
  if(receipt.world!==run.world||receipt.vehicleId!==run.vehicleId||receipt.runId!==run.runId||
     receipt.from!==from||receipt.to!==to||receipt.cid!==account.cid||receipt.generation!==account.generation||receipt.clockRevision!==t.revision||
     receipt.state!=='aboard'||!natural(receipt.boardedMotionMs)||receipt.boardedMotionMs>frame.motionMs||
     origin.centre.x-frame.x>maxTravelPerMs*(frame.motionMs-receipt.boardedMotionMs))return denied;
  if(platform===destination)return {kind:'alight-at-door',...publicView,platform};
  return {kind:'follow',...publicView};
 }
 if(platform!==origin||presence?.world!==run.world||presence.cid!==account.cid||presence.generation!==account.generation||
    presence.mode!=='street'||presence.level!=='surface'||presence.approachClear!==true||presence.clockRevision!==t.revision||
    !natural(presence.motionMs)||presence.motionMs>t.motionMs||t.motionMs-presence.motionMs>ageMs||
    ![presence.x,presence.y].every(finite)||Math.hypot(presence.x-origin.pad.x,presence.y-origin.pad.y)>atDoorRadius){
  return {kind:'wait'};
 }
 // Eligibility, not a ticket or a state transition. An eventual boarding
 // transaction must match this vehicle and recheck open door and approach.
 return {kind:'at-open-door',...publicView,platform};
}
