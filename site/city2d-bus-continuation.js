import {readPublicClock} from './city2d-world-calendar.js';
// Shared physical route timeline only. This module cannot grant a seat.
// A board stamp must originate after the owner's physical boarding gate
// (in-page view), or from an already-accepted authoritative boarding record.
import {apricotBusAt} from './city2d-physical-bus.js';
import {streetBusAccess} from './city2d-vehicles.js';

export const resumableLine='apricot-north-bus:06';
const valid=t=>Number.isFinite(t)&&t>=0;
export function stampApricotBoarding({phase,route,from,to,observed}){
 if(!valid(phase)||route?.key!==resumableLine||!observed||from===to)return null;
 const bus=apricotBusAt(phase,route);
 if(!bus?.stopped||bus.atStop!==from||bus.nextStop!==to||observed.route!==bus.route||
    observed.cycle!==bus.cycle||observed.atStop!==bus.atStop)return null;
 const origin=route.stations.findIndex(s=>s.name===from);
 if(origin<0||route.stations[1-origin].name!==to)return null;
 const departure=bus.cycle*route.cycleMs;
 const arrival=departure+(origin?route.cycleMs:route.legs[0].travel+9000);
 if(!valid(arrival)||arrival<=phase)return null;
 const p=route.stations[1-origin];
 return {route:resumableLine,cycle:bus.cycle,from,to,boardedPhase:phase,arrivalPhase:arrival,
  curb:{x:p.footX,y:p.footY}}
}
export function apricotBoardingState(lease,route,phase){
 if(!valid(phase)||lease?.route!==resumableLine||phase<lease.boardedPhase)return null;
 const bus=apricotBusAt(lease.boardedPhase,route);
 const stamp=stampApricotBoarding({phase:lease.boardedPhase,route,from:lease.from,to:lease.to,observed:bus});
 if(!stamp||stamp.cycle!==lease.cycle||stamp.arrivalPhase!==lease.arrivalPhase||
    stamp.curb.x!==lease.curb?.x||stamp.curb.y!==lease.curb?.y)return null;
 if(phase>=stamp.arrivalPhase)return {state:'arrived',stop:stamp.to,curb:{...stamp.curb}};
 return {state:'riding',vehicle:apricotBusAt(phase,route)}
}

// The timeline says when a trip could have arrived, not when a passenger
// was observed next to the original right door. A later cycle never qualifies.
export function observedApricotArrival(lease,route,bus,rendered){
 if(lease?.route!==resumableLine||route?.key!==resumableLine||!bus||!rendered)return null;
 const expectedCycle=lease.cycle+(route.stations[0]?.name===lease.to?1:0);
 const vehicle=v=>v.vehicleId??v.route;
 if(bus.route!==resumableLine||bus.cycle!==expectedCycle||bus.stopped!==true||
    bus.atStop!==lease.to||bus.nextStop!==lease.from||!vehicle(bus)||
    rendered.route!==bus.route||vehicle(rendered)!==vehicle(bus)||rendered.cycle!==bus.cycle||
    rendered.stopped!==true||rendered.atStop!==bus.atStop||rendered.nextStop!==bus.nextStop||
    rendered.groundRevision!==bus.groundRevision)return null;
 if(!['x','y','angle','doorX','doorY','footX','footY'].every(k=>Number.isFinite(bus[k])&&Number.isFinite(rendered[k]))||
    Math.hypot(rendered.x-bus.x,rendered.y-bus.y)>.01||Math.abs(rendered.angle-bus.angle)>.001||
    Math.hypot(rendered.doorX-bus.doorX,rendered.doorY-bus.doorY)>.01||
    !['footX','footY'].every((k,i)=>bus[k]===rendered[k]&&bus[k]===(i?lease.curb?.y:lease.curb?.x)))return null;
 const door=streetBusAccess(bus,'公交'),seenDoor=streetBusAccess(rendered,'公交');
 if(door?.side!==1||seenDoor?.side!==1||!['thresholdX','thresholdY'].every(k=>
   Number.isFinite(door[k])&&Math.abs(door[k]-seenDoor[k])<.01))return null;
 return {x:bus.footX,y:bus.footY};
}

// One open-page ride only. The verified server phase must not be earlier
// than the last seen phase or outrun elapsed real time on the 50× clock.
// Wall time permits Android sleep; the page still never manufactures motion.
export function confirmedBusResumePhase({before,wallBefore,sample,wallAfter,slackMs=2000}){
 if(!valid(before)||!valid(wallBefore)||!valid(wallAfter)||wallAfter<wallBefore||
    !Number.isSafeInteger(sample?.worldMs)||sample.worldMs<0||typeof sample.paused!=='boolean')return null;
 const phase=readPublicClock(sample)?.phase;
 if(!Number.isFinite(phase))return null;
 return phase>=before-slackMs&&phase<=before+(wallAfter-wallBefore)+slackMs?phase:null;
}

// Missing scope is not proof of a different world or character. Never
// infer either identity or arrival when an authenticated read was lost.
export function busSeatScope(boarded,current,authRejected=false){
 const verified=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 if(authRejected||!verified(boarded))return 'changed';
 if(!verified(current))return 'pending';
 return boarded===current?'same':'changed';
}

// Not a clock, position, or proof source. Only retries reconciliation
// while the same ride is still waiting in the foreground.
export function armBusClockRetry(ride,{current,hidden,retry,schedule,cancel}){
 if(!ride)return false;
 cancel(ride.clockRetry);ride.clockRetry=null;
 const eligible=()=>current()===ride&&ride.waitingClock&&!ride.scopeChanged&&!hidden();
 if(!eligible())return false;
 const token=schedule(()=>{
  if(ride.clockRetry!==token)return;
  ride.clockRetry=null;
  if(eligible())retry()
 },1550);
 ride.clockRetry=token;
 return true
}

// Visual continuity only for a brief world-clock outage. A held frame is
// neither a timetable prediction, a collider, nor proof of a door or seat.
// Take only buses that really passed the preceding viewport paint filter.
export const busVisualHoldMs=8000;
export function createBusVisualContinuity(){
 let captured=null;
 const verified=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 const discard=({world,city,scope,rejected,now})=>!world||!Number.isSafeInteger(city)||city<0||city>=63||rejected||!Number.isFinite(now)||
  scope!=null&&!verified(scope)||
  captured&&(world!==captured.world||city!==captured.city||verified(scope)&&scope!==captured.scope||now<captured.now);
 return {
  remember(context,painted){
   if(discard(context)){captured=null;return}
   if(!Number.isFinite(context.phase))return;
   if(!verified(context.scope)){captured=null;return}
   const buses=[];
   for(const v of painted){
    if(v?.bus!==true||!v.route||![v.x,v.y].every(Number.isFinite))continue;
    buses.push(Object.freeze({...v}));
    if(buses.length>=24)break;
   }
   captured={world:context.world,city:context.city,scope:context.scope,now:context.now,buses};
  },
  visualOnly(context){
   if(discard(context)||captured&&context.now-captured.now>=busVisualHoldMs)captured=null;
   if(!captured||Number.isFinite(context.phase))return [];
   const opacity=1-(context.now-captured.now)/busVisualHoldMs;
   return captured.buses.map(bus=>({...bus,opacity}));
  }
 }
}
