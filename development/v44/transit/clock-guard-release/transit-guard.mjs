// Isolated transit guard candidate; one route, existing authority and reservations.
// Canonical Pages deployment references 6a330b5bf440bdd70d7443188c9382c767ac4c55.
// Frozen world is readable. Only a new reserve/cancel may mutate, when the same DB is running.
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

var COOKIE_NAME = "__Host-xile_session";
function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers }
  });
}
__name(json, "json");
function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  return Boolean(origin && origin === new URL(request.url).origin);
}
__name(sameOrigin, "sameOrigin");
function cookieValue(request, name) {
  const raw = request.headers.get("Cookie") || "";
  for (const part of raw.split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=");
  }
  return "";
}
__name(cookieValue, "cookieValue");
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
__name(sha256, "sha256");
async function currentUser(request, env) {
  const db = env.XILE_DB;
  if (!db) return { error: "\u8D26\u6237\u670D\u52A1\u5C1A\u672A\u542F\u7528" };
  const token = cookieValue(request, COOKIE_NAME);
  if (!token) return { user: null };
  const tokenHash = await sha256(token);
  const row = await db.prepare(`SELECT u.id, u.username, u.balance, s.expires_at
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?`).bind(tokenHash, (/* @__PURE__ */ new Date()).toISOString()).first();
  return { user: row ? { id: row.id, username: row.username, balance: row.balance } : null, tokenHash };
}
__name(currentUser, "currentUser");
// Authoritative game time lives in D1. This module never samples a browser,
// request timestamp, Worker wall clock or isolate-local mutable clock.
const WORLD_DAY_MS = 86400000;
const WORLD_LOCAL_OFFSET = 28800000;
const WORLD_MAX_MS = 253402271999999; // End of 9999 in the UTC+08 calendar.

function worldSnapshotFromDb(row) {
  if (!row || !['world_ms','server_ms','rate','revision','anchor_server_ms',
      'anchor_world_ms','day_index','week_index','floor_day_index','floor_server_ms']
      .every(k => Number.isSafeInteger(row[k]) && row[k] >= 0) ||
      row.revision < 1 || row.rate < 1 || row.rate > 1000 ||
      row.world_ms > WORLD_MAX_MS || row.server_ms < Math.max(row.anchor_server_ms, row.floor_server_ms) ||
      row.world_ms !== row.anchor_world_ms + (row.server_ms - row.anchor_server_ms) * row.rate ||
      row.day_index !== Math.floor((row.world_ms + WORLD_LOCAL_OFFSET) / WORLD_DAY_MS) ||
      row.week_index !== Math.floor((row.day_index + 3) / 7) ||
      row.day_index < row.floor_day_index) {
    throw new Error('World clock not ready');
  }
  return Object.freeze({
    worldMs: row.world_ms, serverMs: row.server_ms, rate: row.rate,
    revision: row.revision, offsetMinutes: 480, dayIndex: row.day_index,
    weekIndex: row.week_index, anchorWorldMs: row.anchor_world_ms,
    anchorServerMs: row.anchor_server_ms
  });
}

// Use the normal (primary) D1 binding, not a stale replica session. A day is
// confirmed before returning it, once for all clients. If a competing reader or
// a rate change wins the checkpoint, retry from the committed head.
// A state-changing business operation can ask to persist the exact sample as
// a monotone lower bound. It must still check its own stable period key AND
// perform its own effect and receipt in one statement / D1 batch.
async function readWorldClock(db, { commit = false } = {}) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await db.prepare('SELECT * FROM xile_world_now').first();
    const snap = worldSnapshotFromDb(row);
    if (row.paused !== 0) return snap; // A paused or unknown clock is read-only.
    if (row.floor_day_index === snap.dayIndex && (!commit || row.floor_server_ms === snap.serverMs)) return snap;
    const result = await db.prepare(`UPDATE xile_world_floor
      SET server_ms=?1,day_index=?2 WHERE singleton=1 AND day_index<=?2
      AND server_ms<?1 AND ?3=(SELECT MAX(revision) FROM xile_world_segments)
      AND EXISTS(SELECT 1 FROM xile_world_now WHERE paused=0)`)
      .bind(snap.serverMs, snap.dayIndex, snap.revision).run();
    if (result.meta.changes === 1) return snap;
  }
  throw new Error('World clock busy');
}


async function worldNowMs(db) {
  if (!db) throw new Error('World clock unavailable');
  return (await readWorldClock(db)).worldMs;
}
// M44. Requires currentUser, sameOrigin, json and worldNowMs from the shared Worker.
// One account, one transit record. The station is NOT a cross-map teleport.
const transitStops=Object.freeze({bus:'银杏路',sq:'石桥邮局',nw:'南湾港',dh:'东湖花市'});
const transitMinute=60000,transitDay=86400000,transitOffset=28800000;
const transitChange=4*transitMinute,transitLead=6*transitMinute;
const transitLines=[
  // line, origin, destination, minutes after 06:00, interval, travel minutes, capacity
  ['Y1','bus','sq',0,30,10,3],['Y2','sq','bus',15,30,10,3],
  ['S1','sq','nw',12,30,8,2],['S3','sq','nw',16,30,8,2],
  ['S2','nw','sq',2,15,8,2],
  ['F1','nw','dh',29,30,12,1],['F2','dh','nw',14,30,12,1],
  ['D1','bus','dh',5,60,50,3],['D2','dh','bus',7,60,50,3]
];
function transitSchedule(now){
  const dayStart=Math.floor((now+transitOffset)/transitDay)*transitDay-transitOffset;
  const out=[];
  for(const day of [dayStart,dayStart+transitDay]){
    for(const [line,from,to,offset,every,duration,seats] of transitLines){
      for(let m=360+offset;m<1440;m+=every){
        const departure=day+m*transitMinute,arrival=departure+duration*transitMinute;
        if(departure>now&&departure<=now+transitDay&&arrival<=253402271999999)
          out.push({id:line+'@'+departure,line,from,to,departure,arrival,seats});
      }
    }
  }
  return out.sort((a,b)=>a.departure-b.departure||a.id.localeCompare(b.id));
}
// Earliest arrival dominates because all transfers share the same dwell.
// A short head start on displayed routes makes them bookable at 50x.
function transitSearch(now,from,available,ready=0){
  const best=new Map([[from,{arrival:Math.max(now+transitLead,ready),legs:[]}]]);
  for(const l of transitSchedule(now)){
    const origin=best.get(l.from);
    if(!origin||l.departure<=origin.arrival+(origin.legs.length?transitChange:0))continue;
    if((best.get(l.to)?.arrival??Infinity)<=l.arrival)continue;
    const left=l.seats-(available.get(l.id)||0);
    if(left<=0)continue;
    best.set(l.to,{arrival:l.arrival,legs:[...origin.legs,{...l,left}]});
  }
  best.delete(from);
  return Object.fromEntries([...best].map(([to,result])=>[to,result.legs]));
}
function transitTicket(t,now){
  const legs=JSON.parse(t.route_json);
  const state=t.cancelled_ms!==null?'cancelled':now>=t.arrival_ms?'arrived':
    now<t.departure_ms?'reserved':legs.some(l=>l.departure<=now&&now<l.arrival)?'moving':'transfer';
  return {id:t.id,legs,state};
}
async function transitView(db,owner,now,query){
  const capacity=db.prepare('SELECT service,COUNT(*) AS n FROM xile_transit_seat WHERE released=0 AND departure_ms>? AND departure_ms<=? GROUP BY service').bind(now,now+transitDay);
  const requests=[capacity,db.prepare('SELECT * FROM xile_world_now')];
  if(owner){
    requests.push(db.prepare('SELECT id,route_json,dest,departure_ms,arrival_ms,cancelled_ms FROM xile_transit_ticket WHERE owner=? AND cancelled_ms IS NULL ORDER BY arrival_ms DESC LIMIT 1').bind(owner));
    requests.push(db.prepare('SELECT id,route_json,departure_ms,arrival_ms,cancelled_ms FROM xile_transit_ticket WHERE owner=? ORDER BY created_ms DESC,rowid DESC LIMIT 5').bind(owner));
  }
  const [seats,clock,latest,past]=await db.batch(requests);
  const last=latest?.results[0];
  const active=last&&last.arrival_ms>now?transitTicket(last,now):null;
  const station=active?null:(last?.dest||(!owner&&Object.hasOwn(transitStops,query)?query:'bus'));
  const choices=active?{}:transitSearch(now,station,new Map(seats.results.map(x=>[x.service,x.n])),last?last.arrival_ms+transitChange:0);
  const history=(past?.results||[]).filter(t=>t.id!==active?.id).map(t=>transitTicket(t,now));
  const clockRow=clock.results[0];
  const clockVerified=clockRow?.paused===0||clockRow?.paused===1;
  return {ok:true,worldMs:now,rate:clockRow?.paused===0?clockRow.rate:0,clockVerified,
    signedIn:Boolean(owner),station,active,choices,history,stops:transitStops};
}
async function transitPayload(request){
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json'||!request.body)return null;
  const reader=request.body.getReader(),data=new Uint8Array(1024);let n=0;
  try{
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      if(n+value.length>1024){await reader.cancel();return null;}
      data.set(value,n);n+=value.length;
    }
    const c=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,n)));
    const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
    if(!c||!uuid(c.requestId)||Object.keys(c).length!==3)return null;
    if(c.op==='cancel'&&uuid(c.ticket))return c;
    if(c.op==='reserve'&&Array.isArray(c.services)&&c.services.length>=1&&c.services.length<=3&&
        c.services.every(x=>typeof x==='string'&&/^[YSFD][1-3]@[0-9]{1,15}$/.test(x)))return c;
  }catch{}
  return null;
}
async function transitReplay(db,owner,c){
  const old=await db.prepare('SELECT id,request_id,route_json,cancel_id FROM xile_transit_ticket WHERE owner=? AND (request_id=? OR cancel_id=?) LIMIT 1').bind(owner,c.requestId,c.requestId).first();
  if(!old)return null;
  const same=c.op==='cancel'?old.cancel_id===c.requestId&&old.id===c.ticket:
    old.request_id===c.requestId&&JSON.stringify(c.services)===JSON.stringify(JSON.parse(old.route_json).map(l=>l.id));
  return same?json({ok:true,replayed:true,ticket:old.id}):json({error:'请求编号已用于其他操作，请刷新。'},409);
}
async function transitReserve(db,owner,c,now){
  const schedule=transitSchedule(now),byId=new Map(schedule.map(l=>[l.id,l]));
  const legs=c.services.map(s=>byId.get(s));
  if(legs.some(l=>!l))return json({error:'班次已发出或不在当日班表，请刷新。'},409);
  const visited=new Set([legs[0].from]);
  for(const [i,l] of legs.entries()){
    if(visited.has(l.to)||i&&(legs[i-1].to!==l.from||legs[i-1].arrival+transitChange>=l.departure))
      return json({error:'行程衔接无效，换乘须预留四分钟。'},400);
    visited.add(l.to);
  }
  const first=legs[0],last=legs.at(-1),id=crypto.randomUUID();
  // Reread authoritative world_ms IN the same write as the seat admission.
  // No observer can interleave between validation, ticket and all seat inserts.
  const admit=db.prepare(`INSERT INTO xile_transit_ticket(id,owner,request_id,route_json,origin,dest,created_ms,departure_ms,arrival_ms)
    SELECT ?1,?2,?3,?4,?5,?6,w.world_ms,?7,?8 FROM xile_world_now w
    WHERE w.paused=0 AND w.rate>0 AND w.world_ms>=?9 AND w.world_ms<?7
      AND NOT EXISTS(SELECT 1 FROM xile_transit_ticket WHERE owner=?2 AND (request_id=?3 OR cancel_id=?3))
      AND NOT EXISTS(SELECT 1 FROM xile_transit_ticket WHERE owner=?2 AND cancelled_ms IS NULL
                     AND (arrival_ms>w.world_ms OR arrival_ms+240000>=?7))
      AND ?5=COALESCE((SELECT dest FROM xile_transit_ticket WHERE owner=?2 AND cancelled_ms IS NULL ORDER BY arrival_ms DESC LIMIT 1),'bus')
      AND (SELECT count(*) FROM xile_transit_ticket WHERE owner=?2 AND created_ms>w.world_ms-3600000)<8
      AND NOT EXISTS(SELECT 1 FROM json_each(?4) l
        WHERE (SELECT COUNT(*) FROM xile_transit_seat s
          WHERE s.service=json_extract(l.value,'$.id') AND released=0)>=json_extract(l.value,'$.seats'))`)
    .bind(id,owner,c.requestId,JSON.stringify(legs),first.from,last.to,first.departure,last.arrival,now);
  const seats=db.prepare(`INSERT INTO xile_transit_seat(ticket,seq,service,departure_ms,capacity,seat)
    SELECT t.id,l.key,json_extract(l.value,'$.id'),json_extract(l.value,'$.departure'),json_extract(l.value,'$.seats'),
      (SELECT MIN(slot) FROM (SELECT 1 AS slot UNION ALL SELECT 2 UNION ALL SELECT 3)
         WHERE slot<=json_extract(l.value,'$.seats')
           AND NOT EXISTS(SELECT 1 FROM xile_transit_seat s WHERE s.service=json_extract(l.value,'$.id') AND s.seat=slot AND s.released=0))
    FROM xile_transit_ticket t,json_each(t.route_json) l WHERE t.id=?`).bind(id);
  const [result]=await db.batch([admit,seats]);
  if(result.meta.changes)return json({ok:true,replayed:false,ticket:id},201);
  return await transitReplay(db,owner,c)||await transitClockPause(db)||json({error:'预留未成功。请刷新核对在途行程、车站、余位和发车时间；每游戏小时最多预留 8 次。'},409);
}
async function transitCancel(db,owner,c,now){
  const release=db.prepare(`UPDATE xile_transit_ticket SET cancel_id=?1,cancelled_ms=(SELECT world_ms FROM xile_world_now)
    WHERE id=?2 AND owner=?3 AND cancelled_ms IS NULL
      AND EXISTS(SELECT 1 FROM xile_world_now WHERE paused=0 AND rate>0)
      AND (SELECT world_ms FROM xile_world_now)>=MAX(created_ms,?4)
      AND departure_ms>(SELECT world_ms FROM xile_world_now)
      AND NOT EXISTS(SELECT 1 FROM xile_transit_ticket WHERE owner=?3 AND (request_id=?1 OR cancel_id=?1))`).bind(c.requestId,c.ticket,owner,now);
  const clear=db.prepare(`UPDATE xile_transit_seat SET released=1 WHERE ticket=? AND released=0
    AND EXISTS(SELECT 1 FROM xile_transit_ticket WHERE id=? AND owner=? AND cancel_id=?)`).bind(c.ticket,c.ticket,owner,c.requestId);
  const [changed]=await db.batch([release,clear]);
  if(changed.meta.changes)return json({ok:true,replayed:false,ticket:c.ticket});
  return await transitReplay(db,owner,c)||await transitClockPause(db)||json({error:'未找到可取消的预留，或首班已经发出。'},409);
}
async function transitClockPause(db){
  const clock=await db.prepare('SELECT * FROM xile_world_now').first();
  if(clock?.paused===1)return json({error:'世界时间已暂停，仍可查看班表和行程，暂不能预留或取消。'},423);
  return clock?.paused===0&&clock.rate>0?null:json({error:'无法确认世界时钟状态，暂不能预留或取消。'},503);
}
async function worldTransit(request,env){
  const db=env.XILE_WORLD_DB;
  if(!['GET','POST'].includes(request.method))return json({error:'请求方式不支持。'},405,{allow:'GET, POST'});
  const write=request.method==='POST';
  if(write&&!sameOrigin(request))return json({error:'请从本站操作。'},403);
  if(!db)return json({error:'车站服务暂不可用。'},503);
  try{
    const {user,error}=await currentUser(request,env);
    if(error)return json({error:'账户服务暂不可用。'},503);
    const owner=typeof user?.id==='string'&&user.id?user.id:null;
    if(write&&!owner)return json({error:'请先登录。'},401);
    const c=write?await transitPayload(request):null;
    if(write&&!c)return json({error:'请检查行程和操作编号。'},400);
    if(write){
      const prior=await transitReplay(db,owner,c);
      if(prior)return prior;
    }
    if(write){
      const paused=await transitClockPause(db);
      if(paused)return paused;
    }
    const now=await worldNowMs(db);
    if(!Number.isSafeInteger(now)||now<0||now>253402271999999)throw Error('transit clock');
    if(!write)return json(await transitView(db,owner,now,new URL(request.url).searchParams.get('from')));
    return await (c.op==='cancel'?transitCancel(db,owner,c,now):transitReserve(db,owner,c,now));
  }catch{return json({error:'暂时无法确认行程，请稍后刷新或重试同一操作。'},503)}
}

export default {fetch(request,env){
  if(new URL(request.url).pathname!=='/api/world/transit')return json({error:'未开放。'},404);
  return worldTransit(request,env);
}};
