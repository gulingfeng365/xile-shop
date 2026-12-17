import {readPublicClock} from './city2d-world-calendar.js';
// Shared physical route timeline only. This in-page marker is bound to the
// compiled route object and may only follow a physical boarding gate. It is
// not a durable receipt. Reload still requires a service-issued receipt tying
// this exact vehicle, cycle, doors-open event and world/role to an accepted seat.
import {apricotBusAt} from './city2d-physical-bus.js';
import {streetBusAccess} from './city2d-vehicles.js';

export const resumableLine='apricot-north-bus:06';
const valid=t=>Number.isFinite(t)&&t>=0;
export function stampApricotBoarding({phase,route,from,to,observed}){
 if(!valid(phase)||route?.key!==resumableLine||!observed||from===to)return null;
 const bus=apricotBusAt(phase,route);
 if(!bus?.stopped||bus.atStop!==from||bus.nextStop!==to||
    observed.route!==bus.route||observed.vehicleId!==bus.vehicleId||observed.groundRevision!==bus.groundRevision||
    observed.cycle!==bus.cycle||observed.atStop!==from||observed.nextStop!==to||observed.alightOnly)return null;
 const door=streetBusAccess(bus),painted=streetBusAccess(observed);
 if(door?.side!==1||painted?.side!==door.side||
    ['thresholdX','thresholdY','curbX','curbY'].some(k=>Math.abs(door[k]-painted[k])>.01))return null;
 const origin=route.stations.findIndex(s=>s.name===from);
 if(origin<0||route.stations[1-origin].name!==to)return null;
 const departure=bus.cycle*route.cycleMs;
 const arrival=departure+(origin?route.cycleMs:route.legs[0].travel+9000);
 if(!valid(arrival)||arrival<=phase)return null;
 const p=route.stations[1-origin];
 return Object.freeze({route:resumableLine,vehicleId:bus.vehicleId,revision:bus.groundRevision,geometry:route,
  cycle:bus.cycle,from,to,boardedPhase:phase,arrivalPhase:arrival,curb:Object.freeze({x:p.footX,y:p.footY})})
}
export function apricotBoardingState(lease,route,phase){
 if(!valid(phase)||!route||lease?.route!==resumableLine||lease.geometry!==route||phase<lease.boardedPhase)return null;
 const bus=apricotBusAt(lease.boardedPhase,route);
 const stamp=stampApricotBoarding({phase:lease.boardedPhase,route,from:lease.from,to:lease.to,observed:bus});
 if(!stamp||stamp.vehicleId!==lease.vehicleId||stamp.revision!==lease.revision||
    stamp.cycle!==lease.cycle||stamp.arrivalPhase!==lease.arrivalPhase||
    stamp.curb.x!==lease.curb?.x||stamp.curb.y!==lease.curb?.y)return null;
 if(phase>=stamp.arrivalPhase)return {state:'arrived',stop:stamp.to,curb:{...stamp.curb}};
 const vehicle=apricotBusAt(phase,route);
 return vehicle?.vehicleId===lease.vehicleId&&vehicle.groundRevision===lease.revision&&
  vehicle.cycle===lease.cycle&&vehicle.nextStop===lease.to?{state:'riding',vehicle}:null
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
