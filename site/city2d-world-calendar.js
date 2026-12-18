import {shiftMs} from './city2d-jobs.js';
// Optional read metadata from the already-sampled official world clock only.
const localDate=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}\+08:00$/;
const revisionId=/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;

/** Return only the public, self-consistent date fields, or null. */
export function readWorldCalendar(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||
    typeof value.revision!=='string'||!revisionId.test(value.revision)||
    !Number.isSafeInteger(value.displayInstantMs)||typeof value.localIso!=='string'||!localDate.test(value.localIso))return null;
 const local=new Date(value.displayInstantMs+28800000);
 if(!Number.isFinite(local.getTime())||local.toISOString().slice(0,-1)+'+08:00'!==value.localIso)return null;
 const {revision,displayInstantMs,localIso}=value;
 return {revision,displayInstantMs,localIso};
}

export function renderWorldCalendar(parent,value){
 const calendar=readWorldCalendar(value);
 if(!calendar)return;
 const date=parent.ownerDocument.createElement('time');
 date.dateTime=calendar.localIso;
 date.textContent='　游戏日期 '+calendar.localIso.slice(0,10);
 date.title=calendar.localIso;
 parent.append(date);
}

// The official scene follows the same public clock and displayed calendar as
// the HUD. It never starts from wall time, the page's age or a legacy save.
export function createWorldSceneClock(){
 let sample=null;
 const clockWorldMs=frameAt=>{
  if(!sample||!Number.isFinite(frameAt))return null;
  const delta=sample.paused?0:Math.max(0,frameAt-sample.receivedAt)*sample.rate;
  return Math.max(sample.floorWorldMs,sample.worldMs+delta)
 };
 const preciseHour=frameAt=>{
  const raw=clockWorldMs(frameAt);
  if(raw===null)return null;
  const h=(raw+sample.offset+28800000)/3600000;
  return ((h%24)+24)%24
 };
 return {
  observe(clock,calendar,receivedAt){
   const next=readPublicClock(clock);
   if(!clockAnchorAccepted(sample,next,receivedAt))return false;
   const display=readWorldCalendar(calendar);
   // A clock-only reply still has an authoritative instant and pause state.
   // Keep the last verified calendar offset instead of switching time bases.
   const candidateOffset=display?display.displayInstantMs-clock.worldMs:null;
   const offset=Number.isSafeInteger(candidateOffset)?candidateOffset:sample?.offset??0;
   const instant=clock.worldMs+offset;
   if(!Number.isSafeInteger(instant))return false;
   const floorWorldMs=next.epoch!==null?clockWorldMs(receivedAt)??next.worldMs:next.worldMs;
   sample={...next,offset,floorWorldMs,receivedAt};
   return true;
  },
  clear(){sample=null},
  ready(){return sample!==null},
  preciseHour,worldMs:clockWorldMs,
  hour(frameAt){
   const h=preciseHour(frameAt);return h===null?null:Math.floor(h)
  }
 };
}

// Smooth, periodic artist's light curve. It never advances shared time.
export function nightLighting(hour){
 if(!Number.isFinite(hour))return 0;
 const unit=Math.max(0,Math.min(1,hour<12?(6.5-hour)/1.5:(hour-18)/1.5));
 return unit*unit*(3-2*unit)
}

// Blend only the street tint after a document was hidden. The caller keeps
// authoritative scene time and every movement/clock consumer independent.
export function createStreetLightResume(){
 let seen=null,hold=null,fade=null;
 const reset=()=>{seen=hold=fade=null};
 return {
  hide(){hold=seen;fade=null},
  sample(alpha,at,scope){
   if(!scope||!Number.isFinite(at)||!Number.isFinite(alpha)){reset();return alpha}
   if(seen?.scope!==scope)reset();
   if(hold){
    if(hold.scope===scope&&Math.abs(hold.alpha-alpha)>=.08)fade={at,alpha:hold.alpha};
    hold=null;
   }
   let shown=alpha;
   if(fade){
    const t=Math.max(0,Math.min(1,(at-fade.at)/720));
    if(t===1)fade=null;
    else shown=fade.alpha+(alpha-fade.alpha)*t*t*(3-2*t);
   }
   seen={scope,alpha:shown};return shown;
  },
  reset
 }
}

// The signed response from the official same-origin endpoint may advertise a
// versioned service phase, independent of the game-world rate. Legacy 50×
// responses have no such field and use their original projection only.
export function readPublicClock(clock){
 if(!clock||!Number.isSafeInteger(clock.worldMs)||clock.worldMs<0||typeof clock.paused!=='boolean')return null;
 const {worldMs,paused,protocol,motionMs,revision}=clock,rate=clock.rate??(paused?0:50);
 if(paused?rate!==0:rate!==50&&rate!==1.5)return null;
 if(protocol===undefined&&motionMs===undefined)return rate===1.5?null:{worldMs,paused,rate,phase:worldMs/50,epoch:null};
 if(protocol!=='world63-dual-phase-v1'||!Number.isSafeInteger(motionMs)||motionMs<0||
    !Number.isSafeInteger(revision)||revision<0||!Object.hasOwn(clock,'rate'))return null;
 return {worldMs,paused,rate,phase:motionMs,epoch:protocol,revision};
}
export function clockAnchorAccepted(previous,next,at){
 if(!next||!Number.isFinite(at)||at<0)return false;
 if(!previous||previous.epoch===null&&next.epoch===null)return true;
 if(previous.epoch!==null&&(previous.epoch!==next.epoch||next.revision<previous.revision))return false;
 return at>=previous.receivedAt&&next.worldMs>=previous.worldMs&&next.phase>=Math.floor(previous.phase);
}

export const rentalTerms='日租含保险，租期为 24 个游戏小时，期满不自动续租。';

// The lease is stored against server worldMs, not the calendar's display
// offset, traffic motionMs, or the browser clock. Never promise a real ETA.
export function rentalTimeText(end,snapshot,{official=false,offline=false}={}){
 const prefix='日租 · ';
 if(offline)return prefix+'当前离线，联网后查看剩余租期';
 const sample=official?readPublicClock(snapshot?.trafficClock):null;
 const worldMs=official?sample?.worldMs:snapshot?.now;
 if(!Number.isSafeInteger(worldMs)||worldMs<0||!Number.isSafeInteger(end)||end<0)
  return prefix+'世界时间暂未同步，无法核对剩余租期';
 const left=end-worldMs;
 if(left<=0)return '租期结束，结清订单后请还车';
 const minutes=Math.floor(left/60000),hours=Math.floor(minutes/60);
 const duration=hours?hours+' 小时'+(minutes%60?' '+minutes%60+' 分钟':''):
  minutes?minutes+' 分钟':'不足 1 分钟';
 return prefix+(sample?.paused||snapshot?.paused?'世界已暂停，':'截至上次同步，')+'剩余 '+duration+'（游戏时间），不自动续租';
}


// Home rent follows the authoritative game clock and uses the same cutoff
// as the lease service. This is a read-only projection of a received sample,
// NOT a live local countdown. A paused server sample remains frozen.
export function homeLeaseTiming(snapshot){
 const clock=readPublicClock(snapshot?.trafficClock),tick=snapshot?.tick,until=snapshot?.me?.lease?.until;
 if(!clock||snapshot.paused!==clock.paused||!Number.isSafeInteger(tick)||tick<0||
    !Number.isSafeInteger(until)||until<0||!Number.isSafeInteger(tick*shiftMs)||
    !Number.isSafeInteger(until*shiftMs))return null;
 const remainingMs=Math.max(0,until*shiftMs-Math.max(clock.worldMs,tick*shiftMs));
 return {active:remainingMs>0,remainingMs,paused:clock.paused}
}
export function homeLeaseTimingText(timing){
 if(!timing)return '租期暂未核实，请等待与正式世界同步。';
 if(!timing.active)return '原租约已到期。';
 const minutes=Math.floor(timing.remainingMs/60000),hours=Math.floor(minutes/60);
 const remaining=hours?hours+' 小时'+(minutes%60?' '+minutes%60+' 分钟':''):
  minutes?minutes+' 分钟':'不足 1 分钟';
 return (timing.paused?'世界已暂停 · ':'截至同步 · ')+'租期剩余 '+remaining+'（游戏时间）';
}
