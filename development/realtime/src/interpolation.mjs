import {hold,quantum} from './step.mjs';
const zero=Object.freeze({dx:0,dy:0,run:false});
const differs=(a,b)=>a.dx!==b.dx||a.dy!==b.dy||a.run!==b.run;
const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

// Send intent, never a displacement. Coalesce identical held controls.
// A change of direction or an explicit stop never waits for the interval.
export class FootInput{
 constructor(send,{interval=110}={}){
  this.send=send;this.interval=interval;
  this.reset();
 }
 reset(){this.previous=zero;this.at=-Infinity;this.next=-Infinity}
 sample(dx,dy,run,at){
  const n=Math.max(1,Math.hypot(dx,dy));
  if(!Number.isFinite(n)||!Number.isFinite(at)||at<this.at)return false;
  const active=!!(dx||dy),q={dx:dx/n,dy:dy/n,run:active&&!!run};
  const changed=differs(q,this.previous);
  if(!changed&&(!active||at<this.next))return false;
  const seq=this.send(q,at);
  if(!seq)return false;
  // Carry at most half a period of frame jitter. Never replay missed ticks.
  this.next=changed||at-this.next>this.interval/2?at+this.interval:this.next+this.interval;
  this.previous=q;this.at=at;return seq;
 }
 cancel(at){return this.sample(0,0,false,at)}
}

// Projection for the local avatar. Never supplied to business checks. Rewind
// only to the latest *movement* confirmation, then replay unacknowledged keys.
export class Prediction{
 constructor(step,{maxPending=24,maxError=96}={}){
  this.step=step;this.maxPending=maxPending;this.maxError=maxError;this.reset();
 }
 reset(){this.pending=[];this.last=null;this.pose=null;this.ack=0;this.at=0}
 input(seq,intent,at){
  if(!this.pose||seq<=(this.pending.at(-1)?.seq??this.ack)||this.pending.length>=this.maxPending)return false;
  this.pending.push({seq,intent,at});return true;
 }
 confirm(p,ack,at,{reset=false}={}){
  if(!reset&&this.pose&&(at<this.at||ack<this.ack))return false;
  const clear=reset||!this.pose||p.alias!==this.pose.alias||p.room!==this.pose.room||
   p.vehicle!==this.pose.vehicle||length(this.pose,p)>this.maxError;
  if(clear)this.reset();
  while(this.pending.length&&this.pending[0].seq<=ack)this.last=this.pending.shift();
  this.pose={...p};this.ack=ack;this.at=at;
  return true;
 }
 point(now){
  if(!this.pose)return null;
  let p={...this.pose},cursor=this.at,last=this.last;
  if(now-cursor>2*hold){
   // A still avatar may legitimately have no new snapshots for minutes.
   // Replay only a NEW local press from that quiet pose. Never integrate
   // the idle interval, reuse last controls, or advance a moving stale base.
   const first=this.pending[0];
   if(!first||first.at>now||now-first.at>hold||p.vx||p.vy||
     last&&(last.intent.dx||last.intent.dy))return p;
   cursor=first.at;last=null;
  }
  const project=until=>{
   if(last){
    const end=Math.min(last.at+hold,until);
    while(cursor+quantum<=end){
     const d=this.step(p,last.intent,quantum);
     if(!d)return false;
     p={...p,...d};cursor+=quantum;
    }
   }
   cursor=Math.max(cursor,until);return true;
  };
  for(const q of this.pending){
   if(q.at>now)break;
   if(!project(q.at))return p;
   last=q;
  }
  project(now);
  return p;
 }
}

// Positions at the receiver are a bounded presentation buffer, never hit
// candidates. Sampling before the first point or across a hard jump snaps.
export class RemoteTracks{
 constructor({delay=110,ahead=65,jump=240,maxSpeed=400,depth=8}={}){
  this.delay=delay;this.ahead=ahead;this.jump=jump;this.maxSpeed=maxSpeed;this.depth=depth;
  this.tracks=new Map();
 }
 reset(){this.tracks.clear()}
 update(q){
  if(q.type==='full')this.reset();
  for(const key of q.remove)this.tracks.delete(key);
  for(const p of q.up){
   let track=this.tracks.get(p.alias);
   const last=track?.at(-1);
   if(last&&q.at<last.at)continue;
   if(!last||last.p.vehicle!==p.vehicle||last.p.kind!==p.kind||p.snap||length(last.p,p)>this.jump){
    track=[];this.tracks.set(p.alias,track);
   }
   if(track.at(-1)?.at===q.at)track.pop();
   track.push({at:q.at,p});
   if(track.length>this.depth)track.shift();
  }
 }
 point(p,serverNow){
  const frames=this.tracks.get(p.alias);
  if(!frames||!Number.isFinite(serverNow))return p;
  const at=serverNow-this.delay;
  if(frames.length===1||at<=frames[0].at)return frames[0].p;
  let i=1;
  while(i<frames.length-1&&at>frames[i].at)i++;
  const a=frames[i-1],b=frames[i],dt=b.at-a.at;
  const dx=b.p.x-a.p.x,dy=b.p.y-a.p.y;
  let phase=Math.min(1,(at-a.at)/dt);
  const moving=b.p.vx||b.p.vy;
  if(at>b.at&&moving&&dt<=300&&dx*b.p.vx+dy*b.p.vy>0){
   const speed=Math.hypot(dx,dy)*1000/dt;
   phase+=Math.min(this.ahead,at-b.at)/dt*Math.min(1,this.maxSpeed/(speed||1));
  }
  return {...b.p,x:a.p.x+dx*phase,y:a.p.y+dy*phase,dx:-dx,dy:-dy};
 }
}
