import {regionKey} from './access.mjs';
export const quantum=10,hold=360;
const still=Object.freeze({dx:0,dy:0,run:false});
const moving=i=>i.dx!==0||i.dy!==0;

// Integrate only time the server observed. Repeated packets at one instant
// cannot advance the simulation. Never drain a tab suspension as a burst.
export class FootSteps{
 constructor(rules,{cross=()=>false}={}){
  this.rules=rules;this.cross=cross;this.awake=new Set();this.dirty=false;
 }
 advance(c,at){
  const s=c.motion;
  if(!s||c.closed||c.frozen)return false;
  const until=Math.min(s.until,at);
  if(at-s.at>hold){
   s.at=at;s.input=still;
  }
  while(s.at+quantum<=until&&moving(s.input)){
   const q=this.rules.step(c.actor,s.input,quantum);
   if(!q)return false;
   const next={...c.actor,...q};
   if(regionKey(next,s.bounds)!==s.key){
    if(!this.cross(c,next,s.at+quantum))s.input=still;
    break;
   }
   c.actor=next;s.at+=quantum;
  }
  if(at>=s.until)s.input=still;
  if(!moving(s.input)){
   this.awake.delete(c);s.at=at;
   c.actor.vx=0;c.actor.vy=0;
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
  s.input={dx:q.dx,dy:q.dy,run:q.run};s.until=now+hold;s.next=now+(q.run?50:100);
  c.processed=q.seq;
  if(stop){
   this.awake.delete(c);s.at=now;c.actor.vx=0;c.actor.vy=0;
  }else{
   this.awake.add(c);
   c.actor.vx=q.dx;c.actor.vy=q.dy;
  }
  this.dirty=true;
  return true;
 }
 tick(region,at=region.now(),publish=true){
  for(const c of this.awake){
   if(c.closed||c.frozen){this.awake.delete(c);continue}
   const s=c.motion;
   if(at<s.next&&at<s.until)continue;
   if(!region.check(c,at)||!this.advance(c,at)){
    this.awake.delete(c);region.close(c,'access');this.dirty=true;
   }else{
    const cadence=s.input.run?50:100;
    s.next=Math.max(s.next+cadence,at+quantum);
   }
  }
  const dirty=this.dirty;this.dirty=false;
  if(dirty&&publish)region.broadcast();
  return dirty;
 }
 remove(c){this.awake.delete(c);delete c.motion}
}
