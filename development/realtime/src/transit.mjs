import {metro2SampleAtMotion,metro2JourneyDuration,metro2LegacyRun,metro2Name} from '../../../site/city2d-corridors.js';
import {natural,positive,label} from './protocol.mjs';

const text=s=>typeof s==='string'&&s.length>0&&s.length<160;
const vehicleId=n=>text(n)||natural(n);
function stamp(grant){
 if(!grant||grant.permitted!==true||!label(grant.world)||!label(grant.epoch)||!positive(grant.life)||
   !natural(grant.motionMs)||!positive(grant.version)||!natural(grant.worldMs)||
   (grant.cabin!=null&&!vehicleId(grant.cabin)))return null;
 const {world,epoch,life,version,worldMs,motionMs,cabin=null}=grant;
 return {world,epoch,life,version,worldMs,motionMs,cabin};
}

// Input is the owner's latest authorised passenger view. Physical time
// comes from that same snapshot, never from wall time or a client claim.
// Reaching the scheduled deadline alone cannot move a player to the street.
export function metroPose(person,grant){
 const s=stamp(grant),ride=person?.metro2Journey;
 if(!s||!ride||ride.generation!==s.life||person.generation!==s.life||!text(ride.id)||
   !text(ride.from)||!text(ride.to)||!metro2JourneyDuration(ride)||
   !Number.isSafeInteger(s.motionMs*50))return null;
 const sample=metro2SampleAtMotion(s.motionMs);
 const {id,from,to,depart,until}=ride;
 const after=s.motionMs*50>=until;
 if(until-depart===metro2LegacyRun){
  if(id!==metro2Name+':'+(depart-200000)||s.motionMs*50<depart-200000)return null;
  return {...s,mode:'metro2',service:id,from,to,phase:after?'awaiting-exit':s.motionMs*50<depart?'boarding':'riding',
   fraction:Math.min(1,Math.max(0,(s.motionMs*50-depart)/metro2LegacyRun))};
 }
 if(!after&&(sample?.id!==id||sample.from!==from||sample.to!==to||
   sample.depart!==depart||sample.until!==until))return null;
 return {...s,mode:'metro2',service:id,from,to,phase:after?'awaiting-exit':sample.docked?'boarding':'riding',
  fraction:after?1:sample.fraction};
}

export function busPose(view,grant){
 const s=stamp(grant);
 if(!s||!view?.ok||!text(view.leaseId)||!text(view.route)||!natural(view.cycle)||!vehicleId(view.vehicleId)||
   !text(view.from)||!text(view.to)||!['riding','awaiting-exit'].includes(view.state))return null;
 const {x,y,vehicleId:service,route,cycle,from,to,state:phase}=view;
 if(phase==='riding'&&![x,y].every(Number.isFinite))return null;
 return {...s,mode:'bus',service,route,cycle,from,to,phase,...(phase==='riding'?{x,y}:{})};
}

// Require a real carriage/seat scope before displaying a fellow traveller.
// A common train and departure alone do not authorise cabin visibility.
export function sameCabin(a,b){
 return !!(a&&b&&label(a.world)&&label(a.epoch)&&vehicleId(a.service)&&['bus','metro2'].includes(a.mode)&&a.world===b.world&&a.epoch===b.epoch&&a.mode===b.mode&&a.service===b.service&&
  a.cabin!=null&&a.cabin===b.cabin&&a.route===b.route&&a.cycle===b.cycle&&a.from===b.from&&a.to===b.to);
}

export class PassengerView{
 constructor(actor,read){
  this.actor=actor;this.initial={...actor};this.read=read;this.motion=-1;this.version=0;this.current=null;this.revision=0;
 }
 async refresh(){
  const ticket=++this.revision,before={...this.actor};
  let row;
  try{row=await this.read(before)}catch{}
  if(ticket!==this.revision)return false;
  const s=stamp(row?.grant);
  const active=s&&['world','epoch','life'].every(k=>s[k]===before[k]&&s[k]===this.actor[k]&&s[k]===this.initial[k])&&
   ['owner','alias','handle'].every(k=>this.actor[k]===before[k]&&before[k]===this.initial[k]);
  if(!active){this.current=null;return false}
  if(s.version<this.version||s.motionMs<this.motion)return false;
  const pose=row.mode==='bus'?busPose(row.view,row.grant):row.mode==='metro2'?metroPose(row.view,row.grant):null;
  this.current=pose;this.version=s.version;this.motion=s.motionMs;
  return !!pose;
 }
 clear(){this.revision++;this.current=null}
}
