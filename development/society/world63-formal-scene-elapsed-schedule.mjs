// Read-only formal scene schedule projection. Presentation calendars are
// deliberately not inputs: displaying a different year/day/hour cannot
// change the population chosen for a fixed elapsed instant.
const day=86400000,utc8=28800000,maxWorldMs=253402271999999;
const E1='national-initial-world.formal.v1',E2='national-initial-world.formal.v2';
const safe=x=>Number.isSafeInteger(x)&&x>=0;
// Freeze the existing #970 formal epoch's ORIGINAL 1995 schedule phase.
// These are an immutable scene convention, not a mutable display setting.
// Other legitimate epochs retain the existing raw-clock convention until an
// independently specified immutable schedule anchor is provided.
const scheduleOrigin=Object.freeze({epochId:E2,epochAt:1802479753842,scheduledWorldAt:788889600000});
export function stableFormalSceneSchedule({epochId,epochAt,worldMs}={}){
 if(![E1,E2].includes(epochId)||!safe(epochAt)||epochAt===0||!safe(worldMs)||worldMs<epochAt||worldMs>maxWorldMs)return null;
 const scheduledWorldAt=epochId===scheduleOrigin.epochId&&epochAt===scheduleOrigin.epochAt?scheduleOrigin.scheduledWorldAt:epochAt;
 const elapsedWorldMs=worldMs-epochAt,scheduleOffsetMs=scheduledWorldAt-epochAt,scheduleWorldMs=scheduledWorldAt+elapsedWorldMs;
 if(!Number.isSafeInteger(scheduleOffsetMs)||!safe(scheduleWorldMs)||!safe(scheduleWorldMs+utc8))return null;
 const local=scheduleWorldMs+utc8;
 return Object.freeze({elapsedWorldMs,scheduleOffsetMs,scheduleWorldMs,scheduleDay:Math.floor(local/day),scheduleLocalMs:local%day});
}
