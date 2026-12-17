export default {async fetch(request,env){
 const u=new URL(request.url);
 if(u.pathname==='/api/world/clock')return publicWorldClock(request,env);
 if(u.pathname==='/transit'||u.pathname==='/transit/'){
  if(!['GET','HEAD'].includes(request.method))
   return new Response('Method Not Allowed',{status:405,headers:{Allow:'GET, HEAD'}});
  return new Response(null,{status:302,headers:{Location:'/map','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 }
 return fetch(new URL(u.pathname+u.search,'https://xile-shop.pages.dev'),{method:request.method,redirect:'manual'});
}};
async function publicWorldClock(req,env){
 const headers={'cache-control':'no-store','x-content-type-options':'nosniff'};
 if(req.method!=='GET')return Response.json({error:'请求方法不支持。'},{status:405,headers:{...headers,Allow:'GET'}});
 try{
  const activeRatio=await readWorldClockR3(env.WORLD,{activeOnly:true});
  if(activeRatio)
   return Response.json(attachWorldCalendar(activeRatio,readGameCalendarConfig(env.GAME_CALENDAR_ERA)),{headers});
  for(let n=0;n<3;n++){
   const s=await env.WORLD.prepare('SELECT * FROM xile_world_now').first();
   if(!s||!Number.isSafeInteger(s.world_ms)||!Number.isSafeInteger(s.server_ms)||!Number.isSafeInteger(s.rate)||s.rate<1||s.rate>1000||!Number.isSafeInteger(s.revision)||s.revision<1||
     s.world_ms!==s.anchor_world_ms+(s.server_ms-s.anchor_server_ms)*s.rate||s.day_index<s.floor_day_index)break;
   if(s.day_index!==s.floor_day_index){
    const r=await env.WORLD.prepare('UPDATE xile_world_floor SET server_ms=?1,day_index=?2 WHERE singleton=1 AND day_index<=?2 AND server_ms<?1 AND ?3=(SELECT MAX(revision) FROM xile_world_segments)').bind(s.server_ms,s.day_index,s.revision).run();
    if(r.meta.changes!==1)continue;
   }
   const paused=s.paused===1;
   const clockSample={ok:true,worldMs:s.world_ms,serverMs:s.server_ms,rate:paused?0:s.rate,offsetMinutes:480,revision:s.revision,scope:'transit-npc',paused};
   return Response.json(attachWorldCalendar(clockSample, readGameCalendarConfig(env.GAME_CALENDAR_ERA)),{headers});
  }
 }catch{}
 return Response.json({error:'世界时钟暂不可用。'},{status:503,headers});
}


// Display only. An authoritative clock sample and an explicitly supplied
// calendar revision determine the label; this module owns no clock or state.
const MAX_DATE_MS=8640000000000000n;
const UTC8_MS=28800000n;

/**
 * @param {number} worldMs authoritative clock sample, integer milliseconds
 * @param {{version:1,revision:string,anchorWorldMs:number,anchorDisplayMs:number}} config
 * anchorDisplayMs is an absolute UTC instant, not a local-epoch millisecond value.
 * Return null for an unknown revision schema or invalid input; callers can keep
 * their existing calendar label rather than guessing a new epoch.
 * @returns {{revision:string,displayInstantMs:number,localIso:string}|null}
 */
function projectWorldCalendar(worldMs,config){
 if(!config||typeof config!=='object'||Array.isArray(config)||config.version!==1||
    typeof config.revision!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(config.revision)||
    ![worldMs,config.anchorWorldMs,config.anchorDisplayMs].every(Number.isSafeInteger))return null;
 const anchor=BigInt(config.anchorDisplayMs);
 const instant=anchor+BigInt(worldMs)-BigInt(config.anchorWorldMs);
 const local=instant+UTC8_MS;
 if([anchor,anchor+UTC8_MS,instant,local].some(x=>x < -MAX_DATE_MS||x > MAX_DATE_MS))return null;
 return {revision:config.revision,displayInstantMs:Number(instant),
  localIso:new Date(Number(local)).toISOString().slice(0,-1)+'+08:00'};
}

/**
 * Attach display metadata to one already-sampled, authoritative clock feed.
 * The caller owns the anchor revision. The feed's worldMs, pause state, rate,
 * and every other existing field remain authoritative, without conversion.
 * An unsupported display revision yields calendar:null, not a guessed epoch.
 */
function attachWorldCalendar(sample,config){
 if(!sample||typeof sample!=='object'||Array.isArray(sample)||!Number.isSafeInteger(sample.worldMs))return null;
 return {...sample,calendar:projectWorldCalendar(sample.worldMs,config)};
}
function readGameCalendarConfig(raw){
 if(typeof raw!=='string'||raw.length>400)return null;
 try{return JSON.parse(raw)}catch{return null}
}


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
async function readWorldClockR3(db,{activeOnly=false}={}){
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
