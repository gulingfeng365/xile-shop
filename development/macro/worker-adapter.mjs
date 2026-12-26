/**
 * D1 adapter for the aggregate macro simulator.
 *
 * This module owns persistence boundaries only. Formulae remain in the pure
 * macro modules, so a retry can be reproduced from the same period input and
 * state snapshot. D1 is supplied by the caller and can be replaced with an
 * isolated test double.
 */

import { validateNationalState, upgradeNationalState } from './national.mjs';
import { stableHash } from './statistics.mjs';

export const MACRO_PERSISTENCE_SCHEMA = 'xile-macro-persistence/1';
const MAX_WORLD_MS = 253402271999999;
const PERIOD_RE = /^(?:\d{4}-(?:0[1-9]|1[0-2])|\d{4}-Q[1-4]|\d{4})$/;
const HASH_RE = /^[a-f0-9]{8,128}$/i;
// Keep each D1 value well below the documented row/string limit. The state
// itself can be much larger because a district-level fiscal ledger is retained
// for audit. Chunks are deliberately conservative so future fields and UTF-8
// expansion still leave room for D1 metadata.
const STATE_CHUNK_CODE_UNITS = 200_000;
const STATE_INLINE_MAX_BYTES = 1_500_000;

function fail(message) { throw new TypeError(message); }
function requireString(value, name, pattern = null) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 320 || (pattern && !pattern.test(value))) {
    fail(`${name} is invalid`);
  }
  return value;
}
function requireInteger(value, name, min = 0) {
  if (!Number.isSafeInteger(value) || value < min || value > MAX_WORLD_MS) fail(`${name} is invalid`);
  return value;
}
function clone(value) { return value == null ? value : JSON.parse(JSON.stringify(value)); }
function utf8Bytes(value) { return new TextEncoder().encode(value).byteLength; }
function jsonText(value, name) {
  let text;
  try { text = JSON.stringify(value); } catch { fail(`${name} is not serializable`); }
  if (typeof text !== 'string' || text.length > 8_000_000) fail(`${name} is too large`);
  return text;
}
function splitStateJson(text) {
  const chunks = [];
  for (let start = 0; start < text.length;) {
    let end = Math.min(text.length, start + STATE_CHUNK_CODE_UNITS);
    // Do not leave a UTF-16 high surrogate at the end of a D1 row.
    if (end < text.length) {
      const code = text.charCodeAt(end - 1);
      if (code >= 0xd800 && code <= 0xdbff) end -= 1;
    }
    if (end <= start) end = Math.min(text.length, start + STATE_CHUNK_CODE_UNITS);
    chunks.push(text.slice(start, end));
    start = end;
  }
  return chunks;
}
function serializeStateForD1(state, stateHash) {
  let text;
  try { text = JSON.stringify(state); } catch { fail('state is not serializable'); }
  if (typeof text !== 'string') fail('state is not serializable');
  const bytes = utf8Bytes(text);
  if (bytes <= STATE_INLINE_MAX_BYTES) return { stateJson: text, chunks: null };
  const chunks = splitStateJson(text);
  if (chunks.length > 1000) fail('state is too large for chunked persistence');
  const manifest = JSON.stringify({
    schema: MACRO_PERSISTENCE_SCHEMA,
    storage: 'chunks',
    stateHash: String(stateHash).toLowerCase(),
    chunkCount: chunks.length,
    byteLength: bytes,
    latest: clone(state?.latest ?? null)
  });
  return { stateJson: manifest, chunks };
}
function parseJson(value, name) {
  try { return JSON.parse(value); } catch { fail(`${name} is corrupt`); }
}
function isoNow(value) {
  const date = value == null ? new Date() : new Date(value);
  if (!Number.isFinite(date.getTime())) fail('createdAt is invalid');
  return date.toISOString();
}
function rows(result) { return Array.isArray(result?.results) ? result.results : []; }

/** Read aggregate inputs waiting in the account-D1 queue. */
export async function readPendingMacroInputs(db, { beforeWorldMs, limit = 1000 } = {}) {
  if (!db || typeof db.prepare !== 'function') fail('D1 binding is required');
  requireInteger(beforeWorldMs, 'beforeWorldMs');
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 10_000) fail('limit is invalid');
  const result = await db.prepare(`SELECT event_id,kind,amount,industry,region_id,world_ms,source,payload_json,created_at
    FROM xile_macro_input_queue
    WHERE status='pending' AND (world_ms IS NULL OR world_ms<=?)
    ORDER BY world_ms,created_at,event_id LIMIT ?`).bind(beforeWorldMs, limit).all();
  return rows(result).map((row) => {
    requireString(row.event_id, 'event_id');
    if (!['sale', 'wage', 'investment', 'tax', 'transfer', 'import', 'export'].includes(row.kind)) fail('queue kind is invalid');
    if (!Number.isSafeInteger(row.amount) || row.amount <= 0) fail('queue amount is invalid');
    if (row.world_ms !== null && row.world_ms !== undefined) requireInteger(row.world_ms, 'world_ms');
    return {
      eventId: row.event_id,
      kind: row.kind,
      amount: row.amount,
      industry: row.industry ?? null,
      region: row.region_id ?? null,
      // A checkout can still be accepted while the world-clock binding is
      // temporarily unavailable. Such an event is assigned to the first open
      // period read by the scheduler and remains auditable in its payload.
      worldMs: row.world_ms == null ? beforeWorldMs : row.world_ms,
      worldTimeMissing: row.world_ms == null,
      source: row.source,
      payload: parseJson(row.payload_json, 'payload_json'),
      createdAt: row.created_at
    };
  });
}

/** Mark queue events only after the destination macro period commits. */
export async function acknowledgeMacroInputs(db, eventIds, periodKey, appliedAt = new Date().toISOString()) {
  if (!db || typeof db.prepare !== 'function' || typeof db.batch !== 'function') fail('D1 binding is required');
  requireString(periodKey, 'periodKey', PERIOD_RE);
  if (!Array.isArray(eventIds) || eventIds.length > 10_000) fail('eventIds is invalid');
  const unique = [...new Set(eventIds.map((id) => requireString(id, 'eventId')))];
  if (!unique.length) return 0;
  const timestamp = isoNow(appliedAt);
  const statements = unique.map((eventId) => db.prepare(`UPDATE xile_macro_input_queue
    SET status='applied',applied_period=?,applied_at=?
    WHERE event_id=? AND status='pending'`).bind(periodKey, timestamp, eventId));
  const results = await db.batch(statements);
  return results.reduce((count, result) => count + (Number(result?.meta?.changes) || 0), 0);
}

/** Read the latest aggregate state. Missing state is a first-install condition. */
export async function readMacroState(db) {
  if (!db || typeof db.prepare !== 'function') fail('D1 binding is required');
  const row = await db.prepare(`SELECT schema_version,last_period_key,last_world_ms,revision,state_json,state_hash,updated_at
    FROM xile_macro_state WHERE singleton=1`).first();
  if (!row) return null;
  requireInteger(row.last_world_ms, 'last_world_ms');
  requireInteger(row.revision, 'revision');
  requireString(row.last_period_key, 'last_period_key', PERIOD_RE);
  requireString(row.state_hash, 'state_hash', HASH_RE);
  let storedState = parseJson(row.state_json, 'state_json');
  if (storedState?.storage === 'chunks') {
    if (storedState.schema !== MACRO_PERSISTENCE_SCHEMA || !Number.isSafeInteger(storedState.chunkCount) || storedState.chunkCount < 1 || storedState.chunkCount > 1000) fail('state chunk manifest is invalid');
    let chunkRows;
    try {
      const result = await db.prepare(`SELECT chunk_index,chunk_count,chunk_bytes,state_hash,chunk_text
        FROM xile_macro_state_chunks WHERE singleton=1 ORDER BY chunk_index`).all();
      chunkRows = rows(result);
    } catch { fail('state chunks are unavailable'); }
    if (chunkRows.length !== storedState.chunkCount) fail('state chunks are incomplete');
    const parts = [];
    for (let index = 0; index < chunkRows.length; index += 1) {
      const chunk = chunkRows[index];
      if (chunk.chunk_index !== index || chunk.chunk_count !== storedState.chunkCount || chunk.state_hash.toLowerCase() !== row.state_hash.toLowerCase()) fail('state chunk metadata is invalid');
      if (utf8Bytes(chunk.chunk_text) !== chunk.chunk_bytes) fail('state chunk byte length is invalid');
      parts.push(chunk.chunk_text);
    }
    const payload = parts.join('');
    if (storedState.byteLength !== utf8Bytes(payload)) fail('state chunk byte total is invalid');
    storedState = parseJson(payload, 'state chunks');
    if (storedState?.latest && stableHash(storedState.latest) !== row.state_hash.toLowerCase()) fail('state chunks latest hash mismatch');
  }
  if (row.state_hash.toLowerCase() !== stableHash(storedState.latest)) fail('state_hash does not match state_json.latest');
  let state = storedState;
  try { validateNationalState(state); } catch {
    try { state = upgradeNationalState(storedState); validateNationalState(state); } catch (error) { fail(`state_json is invalid: ${error.message}`); }
  }
  return Object.freeze({
    schema: MACRO_PERSISTENCE_SCHEMA,
    schemaVersion: row.schema_version,
    lastPeriodKey: row.last_period_key,
    lastWorldMs: row.last_world_ms,
    revision: row.revision,
    state,
    stateHash: row.state_hash,
    updatedAt: row.updated_at
  });
}

/** Return historical reports, newest first, with an explicit row limit. */
export async function readMacroHistory(db, { frequency = null, limit = 120 } = {}) {
  if (!db || typeof db.prepare !== 'function') fail('D1 binding is required');
  if (frequency !== null && !['month', 'quarter', 'year'].includes(frequency)) fail('frequency is invalid');
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 2000) fail('limit is invalid');
  const where = frequency === null ? '' : ' WHERE frequency=?';
  const query = `SELECT period_key,frequency,world_ms,state_revision,state_hash,report_json,created_at
    FROM xile_macro_history${where} ORDER BY world_ms DESC LIMIT ?`;
  const statement = frequency === null
    ? db.prepare(query).bind(limit)
    : db.prepare(query).bind(frequency, limit);
  const result = await statement.all();
  return rows(result).map((row) => ({
    periodKey: row.period_key,
    frequency: row.frequency,
    worldMs: row.world_ms,
    stateRevision: row.state_revision,
    stateHash: row.state_hash,
    report: parseJson(row.report_json, 'report_json'),
    createdAt: row.created_at
  }));
}

/**
 * Persist one deterministic period. The receipt is inserted before payloads,
 * and all payload keys are unique. A retried identical period therefore
 * returns the existing receipt without duplicating history, events, or ledger.
 */
export async function persistMacroPeriod(db, input = {}) {
  if (!db || typeof db.prepare !== 'function' || typeof db.batch !== 'function') fail('D1 binding is required');
  const periodKey = requireString(input.periodKey, 'periodKey', PERIOD_RE);
  const worldMs = requireInteger(input.worldMs, 'worldMs');
  const stateRevision = requireInteger(input.stateRevision ?? 0, 'stateRevision');
  const inputHash = requireString(input.inputHash, 'inputHash', HASH_RE).toLowerCase();
  const outputHash = requireString(input.outputHash, 'outputHash', HASH_RE).toLowerCase();
  const serializedState = serializeStateForD1(input.state, outputHash);
  const stateJson = serializedState.stateJson;
  const reportJson = jsonText(input.report ?? {}, 'report');
  const frequency = input.frequency ?? (periodKey.includes('-Q') ? 'quarter' : /^\d{4,}$/.test(periodKey) ? 'year' : 'month');
  if (!['month', 'quarter', 'year'].includes(frequency)) fail('frequency is invalid');
  const createdAt = isoNow(input.createdAt);
  const events = Array.isArray(input.events) ? input.events : [];
  const ledger = Array.isArray(input.ledger) ? input.ledger : [];
  const prior = await db.prepare(`SELECT period_key,world_ms,input_hash,output_hash,state_revision,status,created_at
    FROM xile_macro_period_receipts WHERE period_key=?`).bind(periodKey).first();
  if (prior) {
    if (prior.input_hash !== inputHash || prior.output_hash !== outputHash || prior.world_ms !== worldMs) {
      fail('period input conflicts with committed receipt');
    }
    return Object.freeze({
      periodKey: prior.period_key,
      worldMs: prior.world_ms,
      inputHash: prior.input_hash,
      outputHash: prior.output_hash,
      stateRevision: prior.state_revision,
      replayed: true,
      createdAt: prior.created_at
    });
  }
  const eventStatements = events.map((event, index) => {
    const eventId = requireString(event?.eventId ?? `${periodKey}:event:${index}`, 'eventId');
    const kind = requireString(event?.kind ?? 'macro', 'event kind', /^[A-Za-z0-9._:-]{1,80}$/);
    const regionId = event?.regionId == null ? null : requireString(String(event.regionId), 'regionId');
    return db.prepare(`INSERT INTO xile_macro_events(event_id,period_key,kind,region_id,payload_json,created_at)
      SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM xile_macro_period_receipts WHERE period_key=? AND input_hash=?)
      ON CONFLICT(event_id) DO NOTHING`).bind(eventId, periodKey, kind, regionId, jsonText(event.payload ?? event, 'event payload'), createdAt, periodKey, inputHash);
  });
  const ledgerStatements = ledger.map((entry, index) => {
    const entryId = requireString(entry?.entryId ?? `${periodKey}:ledger:${index}`, 'entryId');
    const account = requireString(entry?.account ?? 'macro', 'account');
    const amount = entry?.amount;
    if (!Number.isSafeInteger(amount)) fail('ledger amount is invalid');
    const source = requireString(entry?.source ?? 'macro-simulation', 'source');
    return db.prepare(`INSERT INTO xile_macro_ledger(entry_id,period_key,account,amount,source,payload_json,created_at)
      SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM xile_macro_period_receipts WHERE period_key=? AND input_hash=?)
      ON CONFLICT(entry_id) DO NOTHING`).bind(entryId, periodKey, account, amount, source, entry.payload == null ? null : jsonText(entry.payload, 'ledger payload'), createdAt, periodKey, inputHash);
  });
  const receiptInsert = db.prepare(`INSERT INTO xile_macro_period_receipts
    (period_key,world_ms,input_hash,output_hash,state_revision,status,created_at)
    VALUES(?,?,?,?,?,'applied',?) ON CONFLICT(period_key) DO NOTHING`)
    .bind(periodKey, worldMs, inputHash, outputHash, stateRevision, createdAt);
  const stateUpsert = db.prepare(`INSERT INTO xile_macro_state
    (singleton,schema_version,last_period_key,last_world_ms,revision,state_json,state_hash,updated_at)
    VALUES(1,1,?,?,?,?,?,?)
    ON CONFLICT(singleton) DO UPDATE SET schema_version=excluded.schema_version,last_period_key=excluded.last_period_key,
      last_world_ms=excluded.last_world_ms,revision=excluded.revision,state_json=excluded.state_json,
      state_hash=excluded.state_hash,updated_at=excluded.updated_at
      WHERE EXISTS (SELECT 1 FROM xile_macro_period_receipts WHERE period_key=? AND input_hash=?)`)
    .bind(periodKey, worldMs, stateRevision, stateJson, outputHash, createdAt, periodKey, inputHash);
  const chunkStatements = serializedState.chunks
    ? [
      db.prepare('DELETE FROM xile_macro_state_chunks WHERE singleton=1'),
      ...serializedState.chunks.map((chunk, chunkIndex) => db.prepare(`INSERT INTO xile_macro_state_chunks
        (singleton,chunk_index,chunk_count,chunk_bytes,state_hash,chunk_text)
        VALUES(?,?,?,?,?,?)`).bind(1, chunkIndex, serializedState.chunks.length, utf8Bytes(chunk), outputHash, chunk))
    ]
    : [];
  const historyInsert = db.prepare(`INSERT INTO xile_macro_history
    (period_key,frequency,world_ms,state_revision,state_hash,report_json,created_at)
    SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM xile_macro_period_receipts WHERE period_key=? AND input_hash=?)
    ON CONFLICT(period_key) DO NOTHING`)
    .bind(periodKey, frequency, worldMs, stateRevision, outputHash, reportJson, createdAt, periodKey, inputHash);
  await db.batch([receiptInsert, stateUpsert, historyInsert, ...chunkStatements, ...eventStatements, ...ledgerStatements]);
  const receipt = await db.prepare(`SELECT period_key,world_ms,input_hash,output_hash,state_revision,status,created_at
    FROM xile_macro_period_receipts WHERE period_key=?`).bind(periodKey).first();
  if (!receipt) fail('macro receipt was not committed');
  if (receipt.input_hash !== inputHash || receipt.output_hash !== outputHash) fail('period input conflicts with committed receipt');
  return Object.freeze({
    periodKey: receipt.period_key,
    worldMs: receipt.world_ms,
    inputHash: receipt.input_hash,
    outputHash: receipt.output_hash,
    stateRevision: receipt.state_revision,
    replayed: receipt.status === 'replayed',
    createdAt: receipt.created_at
  });
}

/** Persist an aggregate quarter/year report without moving the current state cursor. */
export async function persistMacroReport(db, input = {}) {
  if (!db || typeof db.prepare !== 'function') fail('D1 binding is required');
  const periodKey = requireString(input.periodKey, 'periodKey', PERIOD_RE);
  const frequency = input.frequency;
  if (!['quarter', 'year'].includes(frequency)) fail('aggregate frequency is invalid');
  const worldMs = requireInteger(input.worldMs, 'worldMs');
  const stateRevision = requireInteger(input.stateRevision ?? 0, 'stateRevision');
  const stateHash = requireString(input.stateHash, 'stateHash', HASH_RE).toLowerCase();
  const reportJson = jsonText(input.report ?? {}, 'report');
  const createdAt = isoNow(input.createdAt);
  await db.prepare(`INSERT INTO xile_macro_history
    (period_key,frequency,world_ms,state_revision,state_hash,report_json,created_at)
    VALUES(?,?,?,?,?,?,?) ON CONFLICT(period_key) DO NOTHING`)
    .bind(periodKey, frequency, worldMs, stateRevision, stateHash, reportJson, createdAt).run();
  const row = await db.prepare(`SELECT period_key,frequency,world_ms,state_revision,state_hash,created_at
    FROM xile_macro_history WHERE period_key=?`).bind(periodKey).first();
  if (!row || row.frequency !== frequency || row.state_hash !== stateHash) fail('aggregate report conflicts with committed history');
  return Object.freeze({ periodKey: row.period_key, frequency: row.frequency, worldMs: row.world_ms, stateRevision: row.state_revision, stateHash: row.state_hash, replayed: row.created_at !== createdAt, createdAt: row.created_at });
}

/** Mark a receipt as replayed after verifying the same input fingerprint. */
export async function markMacroReplay(db, periodKey, inputHash) {
  requireString(periodKey, 'periodKey', PERIOD_RE);
  requireString(inputHash, 'inputHash', HASH_RE);
  const result = await db.prepare(`UPDATE xile_macro_period_receipts SET status='replayed'
    WHERE period_key=? AND input_hash=? AND status='applied'`).bind(periodKey, inputHash).run();
  return Number(result?.meta?.changes) === 1;
}

export async function readMacroEvents(db, periodKey, limit = 200) {
  requireString(periodKey, 'periodKey', PERIOD_RE);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 2000) fail('limit is invalid');
  const result = await db.prepare(`SELECT event_id,period_key,kind,region_id,payload_json,created_at
    FROM xile_macro_events WHERE period_key=? ORDER BY event_id LIMIT ?`).bind(periodKey, limit).all();
  return rows(result).map((row) => ({ eventId: row.event_id, periodKey: row.period_key, kind: row.kind,
    regionId: row.region_id, payload: parseJson(row.payload_json, 'payload_json'), createdAt: row.created_at }));
}

export async function readMacroLedger(db, periodKey, limit = 500) {
  requireString(periodKey, 'periodKey', PERIOD_RE);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 5000) fail('limit is invalid');
  const result = await db.prepare(`SELECT entry_id,period_key,account,amount,source,payload_json,created_at
    FROM xile_macro_ledger WHERE period_key=? ORDER BY entry_id LIMIT ?`).bind(periodKey, limit).all();
  return rows(result).map((row) => ({ entryId: row.entry_id, periodKey: row.period_key, account: row.account,
    amount: row.amount, source: row.source, payload: row.payload_json ? parseJson(row.payload_json, 'payload_json') : null,
    createdAt: row.created_at }));
}
