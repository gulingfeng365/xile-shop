// Server-side replacement reader for the existing authoritative producer,
// not provisioned as a new Worker or browser clock.
const valid=n=>Number.isSafeInteger(n)&&n>=0;
function toWorldClockR3(row){
 if(!row||![row.revision,row.server_ms,row.world_ms,row.world_twice,row.motion_ms,row.anchor_server_ms].every(valid)||
  row.revision<1||row.server_ms<row.anchor_server_ms||row.world_ms!==Math.floor(row.world_twice/2)||
  ![0,1].includes(row.rational)||![0,1].includes(row.paused)||
  (row.paused?(row.rate_num!==0||row.rate_den!==(row.rational?2:1)):
   (row.rational?![3,100].includes(row.rate_num)||row.rate_den!==2:row.rate_num!==50||row.rate_den!==1)))
  throw new Error('World clock not ready');
 return Object.freeze({ok:true,...(row.rational?{protocol:'world63-dual-phase-v1',motionMs:row.motion_ms}:{}),
  worldMs:row.world_ms,serverMs:row.server_ms,paused:!!row.paused,rate:row.rate_num/row.rate_den,
  revision:row.revision,offsetMinutes:480,scope:'transit-npc'});
}


// Same daily floor and retry pattern as the verified active GET producer.
// Before the activation operation, the caller must keep its exact legacy path.
export async function readWorldClockR3(db,{activeOnly=false}={}){
 for(let n=0;n<3;n++){
  const row=await db.prepare('SELECT * FROM xile_world_clock_r3_now').first();
  if(row?.rational===0&&activeOnly)return null;
  const snap=toWorldClockR3(row);
  if(row.rational===0)return snap;
  if(!valid(row.day_index)||!valid(row.floor_day_index)||row.day_index<row.floor_day_index)
   throw new Error('World date not ready');
  if(row.day_index!==row.floor_day_index){
   const r=await db.prepare(`UPDATE xile_world_clock_r3_floor SET server_ms=?1,day_index=?2
    WHERE singleton=1 AND day_index<=?2 AND server_ms<?1
    AND ?3=(SELECT MAX(revision) FROM xile_world_clock_r3_control)`)
    .bind(snap.serverMs,row.day_index,snap.revision).run();
   if(r.meta.changes!==1)continue;
  }
  return snap;
 }
 throw new Error('World clock busy');
}
