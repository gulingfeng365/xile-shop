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
    if (row.floor_day_index === snap.dayIndex && (!commit || row.floor_server_ms === snap.serverMs)) return snap;
    const result = await db.prepare(`UPDATE xile_world_floor
      SET server_ms=?1,day_index=?2 WHERE singleton=1 AND day_index<=?2
      AND server_ms<?1 AND ?3=(SELECT MAX(revision) FROM xile_world_segments)`)
      .bind(snap.serverMs, snap.dayIndex, snap.revision).run();
    if (result.meta.changes === 1) return snap;
  }
  throw new Error('World clock busy');
}


async function worldNowMs(db) {
  if (!db) throw new Error('World clock unavailable');
  return (await readWorldClock(db)).worldMs;
}
const worldClockEndpoint=async ({request,env})=>{
  const h={'cache-control':'no-store'};
  if(request.method!=='GET')return json({error:'请求方法不支持。'},405,{...h,'allow':'GET'});
  if(!env.XILE_WORLD_DB)return json({error:'世界时钟暂不可用。'},503,h);
  try {
    const s=await readWorldClock(env.XILE_WORLD_DB);
    return json({ok:true,worldMs:s.worldMs,serverMs:s.serverMs,rate:s.rate,offsetMinutes:s.offsetMinutes,revision:s.revision,scope:'transit-npc'},200,h);
  } catch {return json({error:'世界时钟暂不可用。'},503,h);}
};
