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
