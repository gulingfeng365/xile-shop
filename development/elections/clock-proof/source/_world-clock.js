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
export async function readWorldClock(db, { commit = false } = {}) {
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

// Call only after currentUser + owner + payload validation. The live session is
// checked a second time at commit, not just before awaiting body/network I/O.
// The one INSERT is both the history and the new state. Its SELECT reads the
// previous segment and DB time in that same write transaction. The audit UUID
// guards a retry after an ambiguous network outcome; never consume it twice.
export async function changeWorldRate(db, session, ownerId, command) {
  if (!ownerId || !session?.tokenHash || session.user?.id !== ownerId) {
    return { conflict: 'owner_required', status: 403 };
  }
  const { rate, expectedRevision, requestId } = command;
  const result = await db.prepare(`INSERT INTO xile_world_segments
      (revision,anchor_server_ms,anchor_world_ms,rate,actor_uid,request_id)
    SELECT n.revision+1,n.server_ms,n.world_ms,?1,?2,?3
    FROM xile_world_now n
    WHERE n.revision=?4
      AND NOT EXISTS (SELECT 1 FROM xile_world_segments WHERE request_id=?3)
      AND EXISTS (SELECT 1 FROM sessions
        WHERE token_hash=?5 AND user_id=?2
        AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now'))`)
    .bind(rate, ownerId, requestId, expectedRevision, session.tokenHash).run();
  const replayed = result.meta.changes === 0;
  if (replayed) {
    const prior = await db.prepare(`SELECT revision,actor_uid,rate FROM xile_world_segments
      WHERE request_id=?`).bind(requestId).first();
    if (!prior) {
      const current = await readWorldClock(db);
      if (current.revision === expectedRevision) return { conflict: 'session_expired', status: 401 };
      return { conflict: 'stale_revision', status: 409 };
    }
    if (prior.actor_uid !== ownerId || prior.rate !== rate ||
        prior.revision !== expectedRevision + 1) {
      return { conflict: 'request_id_conflict', status: 409 };
    }
  }
  // Another owner request may have committed later. Never return a historical
  // rate as the live one, even on an exact replay of an older request.
  const current = await readWorldClock(db);
  if (current.revision < expectedRevision + 1) throw new Error('World clock not current');
  return { ...current, appliedRevision: expectedRevision + 1, replayed };
}

// List only closed [start,end) periods after a stored cursor, oldest first.
// No invented catch-up before enrollment, no revision in the key, and no
// payouts here. Consumers must claim (subject,kind,unit,index) uniquely and
// commit the effect and cursor in the same transaction.
export function closedWorldPeriods(snap, unit, completedThrough, limit = 32) {
  const weekly = unit === 'week';
  const active = weekly ? snap.weekIndex : snap.dayIndex;
  if ((!weekly && unit !== 'day') || !Number.isSafeInteger(snap.worldMs) || !Number.isSafeInteger(active) ||
      !Number.isSafeInteger(completedThrough) || completedThrough < -1 ||
      !Number.isSafeInteger(limit) || limit < 1 || limit > 128) {
    throw new RangeError('Invalid world period cursor');
  }
  const periods = [];
  for (let i = completedThrough + 1; i < active && periods.length < limit; i++) {
    const startWorldMs = (weekly ? i * 7 - 3 : i) * WORLD_DAY_MS - WORLD_LOCAL_OFFSET;
    const endWorldMs = startWorldMs + (weekly ? 7 : 1) * WORLD_DAY_MS;
    if (!Number.isSafeInteger(endWorldMs) || endWorldMs > snap.worldMs) {
      throw new RangeError('Period not closed');
    }
    periods.push(Object.freeze({ unit, index: i, startWorldMs, endWorldMs }));
  }
  return Object.freeze(periods);
}

// First real millisecond reaching a past game boundary. Before the activation
// epoch the game calendar is the old UTC+8 real calendar (identity map).
// Never predict a future real deadline across unknown admin changes.
export async function realMsAtWorldBoundary(db, snap, boundaryWorldMs) {
  if (!Number.isSafeInteger(boundaryWorldMs) || boundaryWorldMs < 0 ||
      !Number.isSafeInteger(snap?.worldMs) || boundaryWorldMs > snap.worldMs) {
    throw new RangeError('Only observed past world boundaries can be mapped');
  }
  const row = await db.prepare(`SELECT anchor_world_ms,anchor_server_ms,rate
    FROM xile_world_segments WHERE anchor_world_ms <= ?
    ORDER BY revision DESC LIMIT 1`).bind(boundaryWorldMs).first();
  if (!row) {
    const origin = await db.prepare(`SELECT anchor_world_ms FROM xile_world_segments
      WHERE revision=1`).first();
    if (!origin || origin.anchor_world_ms <= boundaryWorldMs) throw new Error('World epoch unavailable');
    return boundaryWorldMs;
  }
  const ms = row.anchor_server_ms + Math.ceil((boundaryWorldMs - row.anchor_world_ms) / row.rate);
  if (!Number.isSafeInteger(ms) || ms > snap.serverMs) throw new Error('World boundary unavailable');
  return ms;
}
