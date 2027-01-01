// Test-only. The sparse population and every receipt here are synthetic.
// This helper never accepts a database connection or filesystem path.
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { populationIndexInfo, resolveGeneratedPopulation } from './world63-pop-generated-index.mjs';
import { makeNationalQualificationRanges, previousWindows } from './world63-pop-national-600k-ranges.mjs';
import { ACTIVITY_POLICY, ACTIVITY_STATE_POLICY, measurePopulationPartition } from './world63-pop-national-daily-activity.mjs';

const scope = {
  epochId: 'national-initial-world.formal.v2', epochAt: 1111111110000,
  manifestId: 'a'.repeat(64), sourceIdentityRoot: 'b'.repeat(64), allocationHash: 'c'.repeat(64),
  baseRangePlanHash: 'd'.repeat(64), appendTrancheId: 'e'.repeat(64)
};
const pins = Object.values(scope);
const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const scopeHash = hash(['formal-compact-identity-scope-v1', ...pins]);
const ranges = [
  ...previousWindows.map(([originDistrict, firstOrdinal, lastOrdinal]) => ({
    originDistrict, firstOrdinal, lastOrdinal,
    campaignId: 'test-review-' + firstOrdinal, approvalId: 'test-admit-' + firstOrdinal
  })),
  ...makeNationalQualificationRanges()
].sort((a, b) => a.firstOrdinal - b.firstOrdinal);

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
// Match the existing initializer's isolated D1 fixture, with a real member
// primary key for range lookups. Load the four receipt schemas unmodified.
const ddl = [
  read('../../database/migrations/city2d-society.sql').split('CREATE TRIGGER')[0],
  read('./world63-pop-formal-durable-candidate.sql').match(/CREATE TABLE IF NOT EXISTS society_pop_members \([\s\S]*?\n\);/)[0]
    .replace(/,\s*FOREIGN KEY[^\n]+/, ''),
  `CREATE TABLE society_pop_generated_policy(epoch_id TEXT,epoch_at INTEGER,plan_hash TEXT,generated_count INTEGER,linked_old_count INTEGER,world_version INTEGER,PRIMARY KEY(epoch_id,epoch_at));
   CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,range_plan_hash TEXT,allocation_hash TEXT,district_ranges_hash TEXT,manifest_json TEXT);
   CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT PRIMARY KEY);
   CREATE TABLE society_pop_append_tranche_scope(tranche_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,old_range_hash TEXT,c38_manifest_id TEXT,old_allocation_hash TEXT,old_range_plan_hash TEXT,scope_kind TEXT,selected_count INTEGER,total_admitted INTEGER);
   CREATE TABLE society_pop_append_tranche_approvals(approval_id TEXT PRIMARY KEY,tranche_id TEXT,expected_world_version INTEGER);
   CREATE TABLE society_pop_append_tranche_activations(tranche_id TEXT,epoch_id TEXT,epoch_at INTEGER,approval_id TEXT,world_version INTEGER);
   CREATE TABLE society_pop_append_tranche_revocations(approval_id TEXT PRIMARY KEY,tranche_id TEXT);
   CREATE TABLE society_pop_append_tranche_shards(tranche_id TEXT,origin_district TEXT,ordinal_first INTEGER,ordinal_last INTEGER,PRIMARY KEY(tranche_id,origin_district));`,
  ...['compact-identity-review', 'compact-simulation-admission', 'initial-simulation-state', 'national-daily-activity']
    .map(name => read('./world63-pop-' + name + '-candidate.sql'))
].join('\n');

export function adapter(sqlite, queries=[]) {
  return {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      function bind(...args) {
        function exec() {
          queries.push(sql);
          if (!statement.columns().length) {
            const {changes} = statement.run(...args);
            return {success: true, meta: {changes}, results: []};
          }
          return {success: true, meta: {changes: 0}, results: statement.all(...args).map(x => ({...x}))};
        }
        return {
          bind, exec, async all() {return exec()}, async run() {return exec()},
          async first(key) {const row = exec().results[0]; return key ? row?.[key] ?? null : row ?? null}
        };
      }
      return bind();
    },
    async batch(statements) {
      sqlite.exec('SAVEPOINT test_batch');
      try {
        const rows = statements.map(s => s.exec());
        sqlite.exec('RELEASE test_batch');
        return rows;
      } catch (error) {
        sqlite.exec('ROLLBACK TO test_batch; RELEASE test_batch');
        throw error;
      }
    }
  };
}

function insertMember(insert, ordinal, worldVersion=3, worldMs=scope.epochAt) {
  const {populationReference, current} = resolveGeneratedPopulation(ordinal, scope);
  const cid = 'npc-cid-' + hash(['world63-pop-formal-generated-cid-v1', populationReference]);
  const state = {...current, lifeState: null, reason: 'formal-materialized-event-overlay'};
  const sortedState = Object.fromEntries(Object.entries(state).sort(([a], [b]) => a.localeCompare(b)));
  insert('society_pop_members', scope.epochId, scope.epochAt, ordinal, populationReference,
    'generated-npc', populationReference, 0, cid, 1, 'registered-' + ordinal, 'proof-' + ordinal,
    hash(['fixture-registration', ordinal]), worldVersion, 1, JSON.stringify(sortedState), hash(sortedState), worldMs, null);
  return [ordinal, cid, 1, 1, hash(sortedState)];
}

const activityId = 'fixture-activity', initializationId = 'fixture-init';
const start = scope.epochAt + 100000, end = start + 7200000;
const hex = x => Buffer.from(x).toString('hex');
function seedState(insert, lane, overlay, nonAdults) {
  const {count, receiptId, mask, firstOrdinal} = lane;
  const approval = [initializationId, receiptId, 'test-init', ACTIVITY_STATE_POLICY, 'explicit-approved-national-range'];
  const approvalHash = hash(['formal-initial-simulation-approval-v1', ...approval, hex(mask), count]);
  insert('world63_pop_initial_simulation_approval_v1', ...approval, mask, count, approvalHash);
  const stateId = hash(['formal-initial-simulation-state-id-v1', receiptId, approvalHash, ACTIVITY_STATE_POLICY]);
  const state = [stateId, receiptId, initializationId, approvalHash, ACTIVITY_STATE_POLICY, hash(['test', receiptId])];
  const base = mask.slice(), reserved = new Uint8Array(mask.length);
  for (const [ordinal] of overlay) {
    const offset = ordinal - firstOrdinal, bit = 1 << (offset & 7);
    base[offset >> 3] &= ~bit;
    reserved[offset >> 3] |= bit;
  }
  const n = count - overlay.length;
  const adults = nonAdults.length ? base.slice() : base;
  let adultCount = n;
  for (const ordinal of nonAdults) {
    const offset = ordinal - firstOrdinal;
    if (offset < 0 || offset >= count) continue;
    const bit = 1 << (offset & 7);
    if (adults[offset >> 3] & bit) adultCount--;
    adults[offset >> 3] &= ~bit;
  }
  const fields = [3, start, 3, start], counts = [n, adultCount, overlay.length];
  const stateHash = hash(['formal-initial-simulation-partition-v1', ...state, ...fields,
    hex(base), hex(adults), hex(reserved), ...counts, hex(mask)]);
  insert('world63_pop_initial_simulation_partition_v1', ...state, stateHash, ...fields, base, adults, reserved, ...counts);
  return {...lane, stateId, stateHash, initializedBitmap: base, adultBitmap: adults, reservedOverlayBitmap: reserved,
    currentOverlayBitmap: reserved, sourceObservedWorldMs: start, overlay};
}

function seedTick(insert, state, approvedRealMs, until, prior) {
  const {stateId, receiptId, stateHash, activityHash, overlay} = state;
  const from = prior?.until ?? start;
  const {activeCount, activityMs, currentActivityCounts} = measurePopulationPartition(state, from, until);
  const first = [stateId, receiptId, stateHash, activityId, activityHash, prior ? 2 : 1, prior?.digest ?? stateHash];
  const rest = [from, until, 4, end, end, 1, approvedRealMs, activeCount, overlay.length,
    JSON.stringify(overlay.map(entry => entry[0])), hash(['formal-initial-simulation-overlay-v1', receiptId, overlay]),
    JSON.stringify(activityMs), JSON.stringify(currentActivityCounts)];
  const digest = hash([ACTIVITY_POLICY, ...first, ...rest]);
  insert('world63_pop_activity_tick_v1', ...first, digest, ...rest);
  return {digest, until};
}

// Counts are numbers of receipt partitions, not inhabitants. 1,322 covers
// the exact 600k national plan, including the 32,256 prior participants.
export function createCohortFixture({
  partitions = 3, admitted = partitions, initialized = admitted, ticks = initialized, reserved = [],
  nonAdults = [], materializedAfterInit = [],
  secondTick = false, historical = false, includeTables = 4, windows = ranges
} = {}) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA temp_store=MEMORY');
  const queries = [], statements = new Map(), lanes = [], states = [];
  const insert = (table, ...args) => {
    if (!statements.has(table)) statements.set(table, sqlite.prepare(
      'INSERT INTO ' + table + ' VALUES (' + args.map(() => '?').join(',') + ')'));
    statements.get(table).run(...args);
  };
  const {epochId, epochAt, manifestId, sourceIdentityRoot, allocationHash, baseRangePlanHash, appendTrancheId} = scope;
  const issued = Date.now() - 1000;
  const rangeHash = 'f'.repeat(64);
  sqlite.exec(ddl);
  sqlite.exec('BEGIN');
  insert('society_world', 1, 3, JSON.stringify({format: 2, now: start}));
  insert('society_receipts', '', epochId, 'initial-national-world', 0, 2, epochAt);
  insert('society_pop_generated_policy', epochId, epochAt, baseRangePlanHash, 600000, 0, 2);
  insert('world63_c38_allocation_manifest', manifestId, epochId, epochAt, baseRangePlanHash, allocationHash,
    rangeHash, JSON.stringify({sourceIdentityRoot}));
  insert('society_pop_append_tranche_scope', appendTrancheId, epochId, epochAt, rangeHash, manifestId,
    allocationHash, baseRangePlanHash, 'all-complement', 24400000, 25000000);
  insert('society_pop_append_tranche_approvals', 'test-approval', appendTrancheId, 2);
  insert('society_pop_append_tranche_activations', appendTrancheId, epochId, epochAt, 'test-approval', 2);
  for (const d of populationIndexInfo().districts) {
    insert('society_pop_append_tranche_shards', appendTrancheId, d.district, d.ordinalFirst, d.ordinalLast);
  }
  const members = [...reserved].sort((a,b) => a-b).map(n => insertMember(insert, n));
  for (const r of windows) {
    if (lanes.length >= partitions) break;
    const {originDistrict, firstOrdinal, lastOrdinal, campaignId, approvalId} = r;
    const bounds = [originDistrict, firstOrdinal, lastOrdinal];
    const campaign = [campaignId, ...pins, ...bounds, 'test-review'];
    const campaignHash = hash(['formal-compact-review-campaign-v1', ...campaign]);
    insert('world63_pop_compact_review_campaign_v1', ...campaign, campaignHash);
    const approval = [approvalId, campaignId, campaignHash, ...bounds, 'test-admit', ...pins];
    const approvalHash = hash(['formal-compact-simulation-admission-approval-v1', ...approval]);
    insert('world63_pop_simulation_admission_approval_v1', ...approval, approvalHash);
    const activity = [activityId, initializationId, 'test-activity', ACTIVITY_POLICY, ...pins, ...bounds, start, end, issued, issued+3600000];
    const activityHash = hash([ACTIVITY_POLICY, ...activity]);
    insert('world63_pop_activity_approval_v1', ...activity, activityHash);
    for (let first = firstOrdinal; first <= lastOrdinal && lanes.length < partitions; first += 512) {
      const last = Math.min(first + 511, lastOrdinal), count = last - first + 1;
      const receiptId = hash(['formal-compact-review-slice-v1', scopeHash, originDistrict, first, count]);
      const mask = new Uint8Array(Math.ceil(count / 8)).fill(255);
      if (count % 8) mask[mask.length - 1] = (1 << (count % 8)) - 1;
      insert('world63_pop_compact_identity_review_v1', receiptId, campaignId, campaignHash, scopeHash, ...pins,
        originDistrict, first, last, count, mask, 3, start, hash(['test-source', first]), hash(['test-merkle', first]));
      const lane = {firstOrdinal:first, lastOrdinal:last, originDistrict, count, receiptId, mask, activityHash, campaignId, approvalId};
      lanes.push(lane);
      if (lanes.length > admitted) continue;
      insert('world63_pop_simulation_admission_v1', receiptId, approvalId, approvalHash, 3, start);
      if (lanes.length > initialized) continue;
      states.push(seedState(insert, lane, members.filter(([n]) => first <= n && n <= last), nonAdults));
    }
  }
  sqlite.prepare('UPDATE society_world SET version=4,body=?').run(JSON.stringify({format:2,now:end}));
  const selected = states.slice(0, ticks);
  const prior = secondTick ? selected.map(state => seedTick(insert, state, issued+1, start+3600000)) : null;
  // Materialize only after the optional first tick. The real insert guards
  // check the complete overlay against the member table at each commit.
  const later = materializedAfterInit.map(n => insertMember(insert, n, 4, end));
  for (const [i, state] of selected.entries()) {
    if (later.length) {
      const added = later.filter(([n]) => state.firstOrdinal <= n && n <= state.lastOrdinal);
      state.overlay = [...state.overlay, ...added].sort(([a],[b]) => a-b);
      state.currentOverlayBitmap = state.reservedOverlayBitmap.slice();
      for (const [ordinal] of added) {
        const offset = ordinal - state.firstOrdinal;
        state.currentOverlayBitmap[offset >> 3] |= 1 << (offset & 7);
      }
    }
    seedTick(insert, state, issued+2, end, prior?.[i]);
  }
  const worldMs = historical ? end + 3600000 : end, worldVersion = historical ? 5 : 4;
  if (historical) sqlite.prepare('UPDATE society_world SET version=?,body=?').run(worldVersion, JSON.stringify({format:2,now:worldMs}));
  sqlite.exec('COMMIT');
  if (includeTables < 4) sqlite.exec('DROP TABLE world63_pop_activity_tick_v1');
  if (includeTables < 3) sqlite.exec('DROP TABLE world63_pop_initial_simulation_partition_v1');
  if (includeTables < 2) sqlite.exec('DROP TABLE world63_pop_initial_simulation_approval_v1; DROP TABLE world63_pop_simulation_admission_v1');
  return {db:adapter(sqlite, queries), sqlite, queries, lanes,
    appendTick:i=>seedTick(insert,states[i],issued+2,end),scope:{...scope,worldMs,worldVersion}};
}
