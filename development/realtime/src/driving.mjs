import {unit,positive,natural,label} from './protocol.mjs';
import {validPoint,regionKey} from './access.mjs';
import {activity} from './checkpoints.mjs';

const poseOk=p=>!!p&&[p.x,p.y,p.angle].every(Number.isFinite);
const intent=q=>({throttle:q.throttle,steer:q.steer,brake:q.brake});
const valid=q=>q&&unit(q.throttle)&&unit(q.steer)&&typeof q.brake==='boolean';
const still=Object.freeze({throttle:0,steer:0,brake:true});

// Private R849 registered parking and #1413 cabin adapters. The owner's
// proof, title, licence, one-use pickup and sequence remain mandatory.
// Never accept these arguments from a socket or turn a display into a permit.
export function driverAnchor(record,{family=false,expected,verify}){
 if(!record||!natural(expected)||typeof verify!=='function'||verify(record,expected)!==true)return null;
 const pose=family?record.pose:record.verifiedVehicleResume;
 const stage=family?record.stage:record.caravan?.vehicleParking?.status;
 if(stage!=='driving'||family&&record.sequence!==expected||!poseOk(pose))return null;
 return {x:pose.x,y:pose.y,angle:pose.angle};
}

function eligible(c,role){
 const p=c.actor;
 return !c.closed&&!c.frozen&&p.vehicle&&p.canRide&&p.room==='street'&&p.seat===role&&
  label(p.trip)&&positive(p.seatVersion);
}

// Owner frames are projected by the host for both driver and passengers.
// Positions cannot acknowledge a fare, damage, parking, a traffic event,
// an exit, or change the owner. Stale frame after a door change is ignored.
export function vehicleFrame(c,frame,area,{canRead,transfer}){
 const p=c.actor;
 if((!eligible(c,'driver')&&!eligible(c,'passenger'))||!frame||frame.trip!==p.trip||
   p.world!==frame.world||p.epoch!==frame.epoch||frame.seatVersion!==p.seatVersion||
   !positive(frame.number)||frame.number<=(p.vehicleFrame??0)||!poseOk(frame.pose)||
   !Number.isFinite(frame.speed)||frame.speed<0||!Number.isFinite(frame.at)||frame.at>area.now()||frame.at<(p.frameAt??-Infinity)||
   !area.check(c,area.now())||canRead(c,frame)!==true)return false;
 const {x,y,angle}=frame.pose;
 const q={...p,x,y,angle,brake:frame.brake===true,speed:frame.speed,vehicleFrame:frame.number,frameAt:frame.at};
 if(!validPoint(q,area.bounds))return false;
 if(regionKey(q,area.bounds)!==area.key)return transfer(c,q,frame)===true&&!!c.frozen;
 c.actor=q;c.invalidateProjection?.();return true;
}

// The traffic owner supplies step() and revalidates driving rights. A
// passenger never obtains a control stream. Only latest held controls are
// coalesced, never a receipt. Each physical step has a bounded duration.
export class DriveSteps{
 constructor({current,step,canRead,transfer,release,urgent=()=>{},reconcile=null}){
  if(![current,step,canRead,transfer,release,urgent].every(f=>typeof f==='function'))throw Error('drive source');
  if(reconcile!==null&&typeof reconcile!=='function')throw Error('drive recovery');
  Object.assign(this,{current,step,canRead,transfer,release,urgent,reconcile});
  this.active=new Map();this.stats={samples:0,brakes:0,fast:0,late:0,reanchored:0,rejected:0};
 }
 ready(c){
  return eligible(c,'driver')&&this.current(c)===true;
 }
 accept(area,c,q,at){
  if(!valid(q)||!this.ready(c)||!Number.isFinite(at))return false;
  const previous=c.actor.vehicleFrame;
  let s=this.active.get(c);
  if(!s){
   s={trip:c.actor.trip,seat:c.actor.seatVersion,at,control:still,until:at};
   this.active.set(c,s);
  }else if(!this.advance(area,c,s,at,true))return false;
  if(c.frozen)return area.send(c,{type:'freeze',generation:c.generation,version:c.actor.owner,seq:q.seq,reason:'transfer'});
  // An input can consume a whole step just before the broadcast timer.
  // Preserve that owner's frame until the timer sees it, coalescing repeats.
  if(previous!==c.actor.vehicleFrame)s.changed=true;
  if(q.brake&&!s.control.brake){
   this.stats.brakes++;this.urgent(c,'brake',at);
  }
  s.control=intent(q);s.until=at+250;c.processed=q.seq;
  return true;
 }
 advance(area,c,s,at,onChange=false){
  if(s.trip!==c.actor.trip||s.seat!==c.actor.seatVersion||!this.ready(c)||!area.check(c,at))return false;
  if(at-s.at>250){
   // No catch-up after a suspension. Reconcile with the traffic owner.
   // The same stall can be discovered first by the input path or by
   // the timer. Only a new, current owner frame can keep the socket.
   // Discard expired controls, never simulate across an unobserved gap.
   this.stats.late++;
   if(this.reconcile){
    try{
     const frame=this.reconcile(c,at);
     if(frame?.at===at&&this.ready(c)&&s.trip===c.actor.trip&&s.seat===c.actor.seatVersion&&
        vehicleFrame(c,frame,area,this)){
      this.stats.reanchored++;s.at=s.until=at;s.control=still;
      return true;
     }
    }catch{}
   }
   area.close(c,'unavailable');return false;
  }
  while(at>s.at){
   const fast=c.actor.fast===true,interval=1000/activity[fast?'fast':'drive'][0];
   const left=at-s.at;
   if(left<interval&&!onChange)break;
   const held=s.at<s.until;
   const ms=Math.min(interval,left,held?s.until-s.at:Infinity);
   if(ms<=0)return false;
   s.at+=ms;
   const frame=this.step(c,held?s.control:still,ms,s.at);
   if(!vehicleFrame(c,frame,area,this))return false;
   this.stats.samples++;if(fast)this.stats.fast++;
   if(c.frozen)break;
  }
  return true;
 }
 tick(area,at=area.now()){
  let dirty=false;
  for(const [c,s] of this.active){
   if(c.closed||c.frozen){this.remove(c);continue}
   const before=s.at;
   try{
    if(!this.advance(area,c,s,at)){
     this.stats.rejected++;area.close(c,'unavailable');this.remove(c);dirty=true;
    }else if(c.frozen)this.remove(c);
    else if(s.at>=s.until&&c.actor.speed===0)this.active.delete(c);
   }catch{area.close(c,'unavailable');this.remove(c);dirty=true}
   if(s.changed||s.at>before)dirty=true;
   s.changed=false;
  }
  return dirty;
 }
 remove(c){
  const s=this.active.get(c);
  if(!s)return;
  this.active.delete(c);
  // Owner reconciles any pending events. No synthetic park, transfer,
  // refund, disembark, fine or damage on a failed transport.
  this.release(c,s.trip,s.seat);
 }
}

// Direct steering from the map. Gear choice remains in the existing
// transmission. Without an active channel the original controls continue.
export function drivingChannel({now=()=>performance.now(),send}){
 let last=null,time=-Infinity;
 function write(q,force=false){
  if(!valid(q))return false;
  const at=now(),changed=!last||last.brake!==q.brake||last.throttle!==q.throttle||last.steer!==q.steer;
  const stop=q.brake&&!last?.brake||q.throttle===0&&last?.throttle!==0;
  if(!force&&at-time<(stop?0:changed?40:75))return false;
  if(!send(intent(q)))return false;
  time=at;last=intent(q);return true;
 }
 return {write,cancel(){if(last)write(still,true);last=null;time=-Infinity}};
}
