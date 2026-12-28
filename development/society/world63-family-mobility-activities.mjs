// Private venue resolution, not an appointment, wage or attendance writer.
import {address,frontage,jobAt} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';
import {metre} from '../../site/city2d-grid.js';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {travelOptions} from './world63-family-mobility.mjs';
import {atWork} from './attendance.mjs';

export function familyStopFields(intent){
 const {purpose,siteId,pose,activity:a}=intent??{};
 return [purpose,siteId,pose?.x,pose?.y,pose?.angle,a?.receipt,a?.city,a?.sector,
  a?.originCity,a?.passengerCid,a?.passengerGeneration,a?.homeId,a?.i,a?.j];
}
const tasks=['school','shopping','escort','long-distance','home'];
const open=f=>f?.open&&!f.sealed;
const door=(world,site)=>site&&world.at(site.i*width,originY(site.j))?.stops?.[site.id]?.slice(0,2);
const same=(a,b)=>a&&b&&a.site===b.site&&a.firm===b.firm&&a.role===b.role&&
 a.entry.every((x,i)=>x===b.entry[i]);

export function currentWorkplace(state,uid,world,siteId){
 const p=state.people[uid],f=state.firms[p?.firm];
 if(!open(f)||!f.staff?.includes(uid)||!jobAt(f,p.role)||p.work||p.assignment||
   !Number.isSafeInteger(p.firm)||!Number.isSafeInteger(p.role))return null;
 const sites=f.sites?.length?f.sites.map(i=>frontage(f.city,i)):[address(f.city,f.sector)];
 const site=siteId?sites.find(s=>s.id===siteId):sites.length===1?sites[0]:null;
 const entry=door(world,site);
 if(!entry||!atWork(f,{room:site.id+':1'}))return null;
 return {site:site.id,entry,city:f.city,firm:p.firm,role:p.role};
}

// A host supplies approved appointments and parking *candidates*. A planned
// destination is neither reserved nor the driver's current physical position.
export function planFamilyStop({state,uid,car,world,intent,family,alternatives=[]}){
 const no=reason=>({drive:null,reason,modes:travelOptions(alternatives,false)});
 const m=family.members.find(m=>m.sourceKind==='player'&&m.sourceKey===uid);
 if(!m||!car)return no('no-available-car');
 const {purpose,pose,siteId,activity}=intent??{};
 let target;
 if(purpose==='work'){
  target=currentWorkplace(state,uid,world,siteId);
 }else if(tasks.includes(purpose)){
  if(!activity||activity.uid!==uid||activity.cid!==m.cid||activity.generation!==m.generation||
    activity.householdId!==family.householdId||activity.worldVersion!==family.worldVersion||
    activity.purpose!==purpose||activity.siteId!==siteId||typeof activity.receipt!=='string'||!activity.receipt.trim()||
    !Number.isSafeInteger(activity.start)||!Number.isSafeInteger(activity.end)||
    !(activity.start<=state.now&&state.now<activity.end))return no('activity-unverified');
  const {city,sector,i,j}=activity;
  if(!Number.isSafeInteger(city)||city<0||city>=63||!Number.isSafeInteger(i)||!Number.isSafeInteger(j))return no('site');
  if(purpose==='home'){
   if(!activity.residenceVerified||activity.homeId!==siteId)return no('residence');
  }else{
   if(!Number.isInteger(sector)||sector<0||sector>=12||address(city,sector).id!==siteId||
     address(city,sector).i!==i||address(city,sector).j!==j||
     !open(state.firms[city*12+sector]))return no('site');
   if(purpose==='school'&&sector!==5||purpose==='shopping'&&sector!==6||
     purpose==='escort'&&(!activity.passengerCid||!family.members.some(p=>p.cid!==m.cid&&
      p.cid===activity.passengerCid&&p.generation===activity.passengerGeneration))||
     purpose==='long-distance'&&(!Number.isInteger(activity.originCity)||activity.originCity<0||activity.originCity>=63||city===activity.originCity))
     return no('purpose');
  }
  const entry=door(world,{id:siteId,i,j});
  if(entry)target={site:siteId,entry,city};
 }
 if(!target)return no('no-verified-destination');
 if(!Number.isSafeInteger(pose?.x)||!Number.isSafeInteger(pose.y)||!Number.isFinite(pose.angle))return no('parking');
 const bay=legalRegisteredPark(world,car,pose);
 // Scope the walking leg to a nearby entrance. Its actual route still has
 // to be walked, including any obstacles between this bay and the entrance.
 if(!bay||Math.hypot(pose.x-target.entry[0],pose.y-target.entry[1])>250*metre||
   bay.key===car.vehicleParking?.key)return no('parking');
 return {drive:{purpose,destinationBay:bay.key,target},modes:travelOptions(alternatives,true)};
}

export function reachedWorkEntrance(state,uid,world,trip,position){
 if(trip?.purpose!=='work'||!trip.arrived||!Array.isArray(position)||position.length!==2)return false;
 const current=currentWorkplace(state,uid,world,trip.target.site);
 return !!(same(current,trip.target)&&Math.hypot(position[0]-current.entry[0],position[1]-current.entry[1])<=20);
}
