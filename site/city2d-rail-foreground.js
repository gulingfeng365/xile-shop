import {readPublicClock} from './city2d-world-calendar.js';

const protocol='world63-dual-phase-v1';
const identity=v=>typeof v==='string'&&v.length>0;
const nat=v=>Number.isSafeInteger(v)&&v>=0;
const scopeId=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const cid=v=>typeof v==='string'&&v.length?v:null;

// Only authenticated GET has visualReturnScope. Ordinary command replies
// replace the local snapshot but cannot issue or update that authority.
export function railReadIdentity(packet){
 const m=packet?.me;
 return m&&scopeId(packet.visualReturnScope)&&nat(m.generation??0)
  ?{scope:packet.visualReturnScope,generation:m.generation??0,cid:cid(m.cid)}:null;
}
export function railWakeSnapshot(packet,proof){
 const m=packet?.me;
 if(!m||!proof||(m.generation??0)!==proof.generation||cid(m.cid)!==proof.cid||
    (packet.visualReturnScope!=null&&packet.visualReturnScope!==proof.scope))return null;
 return {me:m,visualReturnScope:proof.scope};
}
function matchRide(a,b){
 return a?.id===b.id&&a.generation===b.generation&&a.line===b.line&&a.from===b.from&&a.to===b.to&&
  a.departMotion===b.departMotion&&a.arriveMotion===b.arriveMotion
}

// A resumed tab must not project a pre-background clock into a new
// arrival attempt. Keep a rail-only display hold until the ordinary read
// returns the same rider and ride (or its actual arrival receipt).
export function railForegroundView(){
 let wake=null;
 return {
  request(packet){
   const m=packet?.me,r=m?.railJourney,scope=packet?.visualReturnScope;
   if(!identity(scope)||!identity(r?.id)||!identity(r?.line)||!identity(r?.from)||!identity(r?.to)||r.from===r.to||
      !nat(r.generation)||r.generation!==(m?.generation??0)||r.motionProtocol!==protocol||
      !nat(r.departMotion)||!nat(r.arriveMotion)||r.departMotion>=r.arriveMotion)return false;
   if(!wake||wake.scope!==scope||wake.cid!==cid(m.cid)||!matchRide(r,wake.ride)||wake.anchor)
    wake={scope,cid:cid(m.cid),ride:r,anchor:null};
   return true
  },
  issuing:()=>wake,
  invalidate(){if(wake)wake={...wake,anchor:null};},
  observe(issued,packet,frameAt){
   if(!issued||issued!==wake||!Number.isFinite(frameAt)||packet?.visualReturnScope!==wake.scope)return false;
   const m=packet.me,clock=readPublicClock(packet.trafficClock),r=wake.ride;
   if((m?.generation??0)!==r.generation||cid(m?.cid)!==wake.cid||!clock||clock.epoch!==protocol||
      clock.paused!==packet.paused||clock.phase<r.departMotion)return false;
   const arrival=Array.isArray(m?.railHistory)&&m.railHistory.some(h=>h?.id===r.id&&h.generation===r.generation&&h.line===r.line&&h.from===r.from&&h.to===r.to);
   if(!matchRide(m?.railJourney,r)&&!arrival)return false;
   if(wake.anchor&&(clock.revision<wake.anchor.revision||clock.phase<wake.anchor.phase))return false;
   wake.anchor={phase:clock.phase,revision:clock.revision,paused:clock.paused,frameAt};return true
  },
  time(ride,now,normal){
   if(!wake||!matchRide(ride,wake.ride))return normal;
   const a=wake.anchor;
   return a&&Number.isFinite(now)?a.phase+(a.paused?0:Math.max(0,now-a.frameAt)):null
  }
 };
}
