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
