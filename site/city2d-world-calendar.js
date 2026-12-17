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
 const preciseHour=frameAt=>{
  if(!sample||!Number.isFinite(frameAt))return null;
  const delta=sample.paused?0:Math.max(0,frameAt-sample.receivedAt)*50;
  const h=(sample.instant+delta+28800000)/3600000;
  return ((h%24)+24)%24
 };
 return {
  observe(clock,calendar,receivedAt){
   if(!clock||!Number.isSafeInteger(clock.worldMs)||clock.worldMs<0||
      typeof clock.paused!=='boolean'||!Number.isFinite(receivedAt)||receivedAt<0)return false;
   const display=readWorldCalendar(calendar);
   // A clock-only reply still has an authoritative instant and pause state.
   // Keep the last verified calendar offset instead of switching time bases.
   const candidateOffset=display?display.displayInstantMs-clock.worldMs:null;
   const offset=Number.isSafeInteger(candidateOffset)?candidateOffset:sample?.offset??0;
   const instant=clock.worldMs+offset;
   if(!Number.isSafeInteger(instant))return false;
   sample={instant,offset,paused:clock.paused,receivedAt};
   return true;
  },
  clear(){sample=null},
  ready(){return sample!==null},
  preciseHour,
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
