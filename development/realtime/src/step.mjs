import {validPoint,regionKey} from './access.mjs';
export const quantum=10,hold=360;
const still=Object.freeze({dx:0,dy:0,run:false});
const moving=i=>i.dx!==0||i.dy!==0;

// Integrate only time the server observed. Repeated packets at one instant
// cannot advance the simulation. Never drain a tab suspension as a burst.
export class FootSteps{
 constructor(rules,{cross=()=>false,promptStart=false}={}){
  this.promptStart=promptStart===true;
  this.rules=rules;this.cross=cross;this.awake=new Set();this.dirty=false;
 }
 advance(c,at){
  const s=c.motion;
  if(!s||c.closed||c.frozen)return false;
  const until=Math.min(s.until,at);
  if(at-s.at>hold){
   s.at=at;s.input=still;
  }
  // One owned pose per observation. Keep the original position intact
  // for the previous snapshot and for a handoff at the last valid step.
  let pose=null;
  while(s.at+quantum<=until&&moving(s.input)){
   const q=this.rules.step(c.actor,s.input,quantum);
   if(!q)return false;
   const {x,y}=q,{cell}=s.bounds,p=c.actor;
   if(!validPoint({room:p.room,x,y},s.bounds))return false;
   if(p.room==='street'&&(Math.floor(p.x/cell)!==Math.floor(x/cell)||Math.floor(p.y/cell)!==Math.floor(y/cell))){
    const next={...p,x,y};
    if(regionKey(next,s.bounds)===s.key||!this.cross(c,next,s.at+quantum))s.input=still;
    break;
   }
   pose??={...p};pose.x=x;pose.y=y;
   c.actor=pose;c.invalidateProjection?.();s.at+=quantum;
  }
  if(at>=s.until)s.input=still;
  if(!moving(s.input)){
   this.awake.delete(c);s.at=at;
   if(c.actor.vx!==0||c.actor.vy!==0){c.actor.vx=0;c.actor.vy=0;c.invalidateProjection?.()}
  }
  this.dirty=true;
  return true;
 }
 accept(region,c,q,now){
  if(c.frozen||!this.rules.allowed(c.actor))return false;
  if(!c.motion)c.motion={at:now,input:still,until:now,key:region.key,bounds:region.bounds};
  const old=c.motion.input;
  if(moving(q)&&old.dx===q.dx&&old.dy===q.dy&&old.run===q.run&&now<c.motion.until){
   // Keep the existing simulation cadence under a held key. A heartbeat
   // cannot postpone the next movement sample or cause a second microstep.
   c.motion.until=now+hold;c.processed=q.seq;return true;
  }
  if(!this.advance(c,now)||c.frozen)return false;
  const s=c.motion,stop=!moving(q);
  // A real start or turn can publish the first verified quantum promptly.
  // The held-key branch above never resets this deadline. Later samples
  // resume the normal walking or running cadence, without borrowed time.
  s.input={dx:q.dx,dy:q.dy,run:q.run};s.until=now+hold;s.next=now+(this.promptStart?quantum:q.run?50:100);
  c.processed=q.seq;
  if(stop){
   this.awake.delete(c);s.at=now;
   if(c.actor.vx!==0||c.actor.vy!==0){c.actor.vx=0;c.actor.vy=0;c.invalidateProjection?.()}
  }else{
   this.awake.add(c);
   if(c.actor.vx!==q.dx||c.actor.vy!==q.dy){c.actor.vx=q.dx;c.actor.vy=q.dy;c.invalidateProjection?.()}
  }
  this.dirty=true;
  return true;
 }
 // A walk-only region may own one shared 100 ms publication clock.
 // This only aligns sampling. advance() still charges observed time in
 // quanta, with the same collision, hold and permission checks.
 tick(region,at=region.now(),publish=true,aligned=false){
  for(const c of this.awake){
   if(c.closed||c.frozen){this.awake.delete(c);continue}
   const s=c.motion;
   if(!aligned&&at<s.next&&at<s.until)continue;
   if(!region.check(c,at)||!this.advance(c,at)){
    this.awake.delete(c);region.close(c,'access');this.dirty=true;
   }else{
    const cadence=s.input.run?50:100;
    s.next=aligned?at+cadence:Math.max(s.next+cadence,at+quantum);
   }
  }
  const dirty=this.dirty;this.dirty=false;
  if(dirty&&publish)region.broadcast();
  return dirty;
 }
 remove(c){this.awake.delete(c);delete c.motion}
}
