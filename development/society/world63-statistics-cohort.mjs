// Read-only statistics of committed population receipts. No per-person lookup,
// source replay, actor materialization or inference of physical presence.
// Only summary may leave the server. scope is for internal, epoch-bound joins.
import { territories } from '../../site/city2d-territories.js';
import { populationIndexInfo } from './world63-pop-generated-index.mjs';
import { previousWindows, makeNationalQualificationRanges } from './world63-pop-national-600k-ranges.mjs';
import { makeNationalInitializationRanges } from './world63-pop-initial-simulation-control.mjs';
import { compactIdentityReviewScopeHash, compactIdentityReviewCampaignHash } from './world63-pop-compact-identity-review.mjs';
import { compactSimulationAdmissionApprovalHash } from './world63-pop-compact-simulation-admission.mjs';
import { formalInitializationApprovalHash } from './world63-pop-initial-simulation-state.mjs';
import { ACTIVITY_POLICY, ACTIVITY_STATE_POLICY, activityNames, formalPopulationActivityApprovalHash } from './world63-pop-national-daily-activity.mjs';

const byId = new Map(territories.map(t => [t.id, t]));
const cohortIndex = populationIndexInfo();
const districts = new Map(cohortIndex.districts.map(d => [d.district, d]));
const national = makeNationalInitializationRanges(previousWindows, makeNationalQualificationRanges());
const stages = ['review', 'admission', 'initialization', 'activity'];
const tables = [
  ['compact_identity_review', 'compact_review_campaign', 'compact_review_revocation'],
  ['simulation_admission', 'simulation_admission_approval', 'simulation_admission_revocation'],
  ['initial_simulation_partition', 'initial_simulation_approval', 'initial_simulation_revocation'],
  ['activity_tick', 'activity_approval', 'activity_revocation']
].map(group => group.map(table => 'world63_pop_' + table + '_v1'));
export const statisticsCohortTables = Object.freeze(tables.flat());
const schemaSQL = "SELECT name FROM sqlite_master WHERE type='table' AND name IN (" +
  statisticsCohortTables.map(name => "'" + name + "'").join(',') + ')';
const maxPartitions = 1536;
const nat = n => Number.isSafeInteger(n) && n >= 0;
const digest = s => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
const key = s => typeof s === 'string' && /^[A-Za-z0-9:_./-]{1,128}$/.test(s);
const encoder = new TextEncoder();
async function hash(values) {
  const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify(values)));
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2,'0')).join('');
}

// Same active allocation boundary as readCompactIdentityReviewLiveScope.
// The generated policy and its complement authenticate the identity space.
// Neither count is a simulation admission or a person-state observation.
const liveSQL = `SELECT w.version worldVersion, json_extract(w.body,'$.now') worldMs, json_extract(w.body,'$.tick') tick,
  e.request_id epochId, e.world_ms epochAt, m.manifest_id manifestId,
  json_extract(m.manifest_json,'$.sourceIdentityRoot') sourceIdentityRoot, m.allocation_hash allocationHash,
  p.plan_hash baseRangePlanHash, t.tranche_id appendTrancheId, max(v.world_version,p.world_version) minVersion
 FROM society_world w CROSS JOIN (
   SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
     AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
   ORDER BY version DESC LIMIT 1
 ) e
 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms
 JOIN world63_c38_allocation_manifest m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash
 JOIN society_pop_append_tranche_scope t ON t.c38_manifest_id=m.manifest_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at
   AND t.old_allocation_hash=m.allocation_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_range_plan_hash=p.plan_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_approvals k ON k.approval_id=v.approval_id AND k.tranche_id=t.tranche_id AND k.expected_world_version=v.world_version
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND w.version>=p.world_version AND w.version>=v.world_version
   AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement'
   AND t.selected_count=24400000 AND t.total_admitted=25000000
   AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
   AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id)
 LIMIT 2`;

const pinsMatch = a => `${a}.epoch_id=h.epochId AND ${a}.epoch_at=h.epochAt AND ${a}.manifest_id=h.manifestId
  AND ${a}.source_identity_root=h.sourceIdentityRoot AND ${a}.allocation_hash=h.allocationHash
  AND ${a}.base_range_plan_hash=h.baseRangePlanHash AND ${a}.append_tranche_id=h.appendTrancheId`;
const covers = a => `${pinsMatch(a)} AND ${a}.origin_district=p.district
  AND ${a}.first_ordinal BETWEEN p.lo AND p.first AND ${a}.last_ordinal BETWEEN p.last AND p.hi`;

// Advance each stage independently. Missing optional schema leaves its stage
// unknown. A bad latest receipt never falls back to an earlier valid one.
// JSON vectors keep the wire bounded and include just the fields needed to
// validate immutable commitments. No member, household or account is read.
const columns = [
  `CASE WHEN s.ordinal_first IS NOT p.lo OR s.ordinal_last IS NOT p.hi THEN 'invalid'
    WHEN r.receipt_id IS NULL THEN NULL
    WHEN EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id) THEN 'revoked'
    WHEN ${pinsMatch('r')} AND r.last_ordinal=p.last AND r.reviewed_count=p.last-p.first+1
      AND r.observed_world_version BETWEEN h.minVersion AND h.worldVersion AND r.observed_world_ms>=h.epochAt
      AND hex(r.reviewed_bitmap) = replace(hex(zeroblob(r.reviewed_count/8)),'00','FF') ||
        CASE r.reviewed_count%8 WHEN 0 THEN '' WHEN 1 THEN '01' WHEN 2 THEN '03' WHEN 3 THEN '07'
        WHEN 4 THEN '0F' WHEN 5 THEN '1F' WHEN 6 THEN '3F' WHEN 7 THEN '7F' END
      AND length(r.merkle_root)=64 AND r.merkle_root NOT GLOB '*[^a-f0-9]*'
      AND length(r.source_batch_receipt)=64 AND r.source_batch_receipt NOT GLOB '*[^a-f0-9]*'
      AND ${covers('c')} AND r.campaign_hash=c.campaign_hash
    THEN json_array(r.receipt_id,r.identity_scope_hash,
      c.campaign_id,c.first_ordinal,c.last_ordinal,c.approval_receipt,c.campaign_hash)
    ELSE 'invalid' END AS review`,
  `CASE WHEN a.receipt_id IS NULL THEN NULL
    WHEN EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id) THEN 'revoked'
    WHEN a.admitted_world_version BETWEEN r.observed_world_version AND h.worldVersion
      AND a.admitted_world_ms BETWEEN h.epochAt AND h.worldMs
      AND aa.approval_hash=a.approval_hash AND aa.campaign_id=c.campaign_id AND aa.campaign_hash=c.campaign_hash
      AND ${covers('aa')} AND aa.approval_receipt<>c.approval_receipt
    THEN json_array(aa.approval_id,aa.first_ordinal,aa.last_ordinal,aa.approval_receipt,aa.approval_hash)
    ELSE 'invalid' END AS admission`,
  `CASE WHEN i.state_id IS NULL THEN NULL
    WHEN EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=i.initialization_approval_id) THEN 'revoked'
    WHEN i.initialization_approval_hash=ia.approval_hash AND ia.policy_id=i.policy_id
      AND i.policy_id='${ACTIVITY_STATE_POLICY}' AND ia.target_kind='explicit-approved-national-range'
      AND ia.selected_count=r.reviewed_count AND ia.selection_bitmap=r.reviewed_bitmap
      AND i.initialized_count+i.reserved_count=ia.selected_count
      AND i.initialization_world_version BETWEEN a.admitted_world_version AND h.worldVersion
      AND i.initialization_world_ms BETWEEN h.epochAt AND h.worldMs
      AND i.observed_world_version BETWEEN 1 AND i.initialization_world_version
      AND i.observed_world_ms>=i.initialization_world_ms AND i.observed_world_ms>=r.observed_world_ms
    THEN json_array(i.state_id,i.initialization_approval_id,i.initialization_approval_hash,ia.approval_receipt,
      i.state_hash,i.source_digest,i.observed_world_version,i.observed_world_ms,i.initialization_world_version,i.initialization_world_ms,
      CASE WHEN i.initialized_bitmap<>r.reviewed_bitmap THEN lower(hex(i.initialized_bitmap)) END,
      CASE WHEN i.adult_bitmap<>i.initialized_bitmap THEN lower(hex(i.adult_bitmap)) END,
      CASE WHEN i.reserved_overlay_bitmap<>zeroblob(length(r.reviewed_bitmap)) THEN lower(hex(i.reserved_overlay_bitmap)) END,
      i.initialized_count,i.adult_count,i.reserved_count)
    ELSE 'invalid' END AS initialization`,
  `CASE WHEN t.sequence IS NULL THEN NULL
    WHEN EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=t.activity_approval_id) THEN 'revoked'
    WHEN t.receipt_id=i.receipt_id AND t.state_hash=i.state_hash
      AND ta.activity_approval_id=t.activity_approval_id AND ta.initialization_approval_id=i.initialization_approval_id
      AND ta.policy_id='${ACTIVITY_POLICY}' AND ${covers('ta')}
      AND t.approved_real_ms>=ta.issued_real_ms AND t.approved_real_ms<ta.expires_real_ms
      AND t.from_world_ms>=ta.start_world_ms AND t.through_world_ms<=ta.end_world_ms
      AND t.world_version BETWEEN i.initialization_world_version AND h.worldVersion
      AND t.from_world_ms>=i.initialization_world_ms AND t.through_world_ms>t.from_world_ms
      AND t.through_world_ms-t.from_world_ms<=7200000
      AND t.processed_world_ms BETWEEN t.through_world_ms AND h.worldMs AND t.clock_world_ms>=t.processed_world_ms
      AND ((t.sequence=1 AND t.previous_hash=i.state_hash AND t.from_world_ms=i.initialization_world_ms)
        OR (t.sequence>1 AND t.previous_hash=b.tick_hash AND t.from_world_ms=b.through_world_ms
          AND t.world_version>=b.world_version AND t.clock_revision>=b.clock_revision))
    THEN json_array(ta.activity_approval_id,ta.approval_receipt,ta.first_ordinal,ta.last_ordinal,ta.start_world_ms,ta.end_world_ms,
      ta.issued_real_ms,ta.expires_real_ms,ta.approval_hash,t.tick_hash,t.sequence,t.previous_hash,t.from_world_ms,t.through_world_ms,
      t.world_version,t.processed_world_ms,t.clock_world_ms,t.clock_revision,t.approved_real_ms,t.active_count,
      t.overlay_count,t.current_overlay_ordinals,t.overlay_digest,t.activity_ms_json,t.current_activity_json)
    ELSE 'invalid' END AS activity`
];
const joins = [
  `LEFT JOIN society_pop_append_tranche_shards s ON s.tranche_id=h.appendTrancheId AND s.origin_district=p.district
   LEFT JOIN world63_pop_compact_identity_review_v1 r ON r.epoch_id=h.epochId AND r.epoch_at=h.epochAt
      AND r.manifest_id=h.manifestId AND r.append_tranche_id=h.appendTrancheId
      AND r.origin_district=p.district AND r.first_ordinal=p.first
   LEFT JOIN world63_pop_compact_review_campaign_v1 c ON c.campaign_id=r.campaign_id AND c.origin_district=r.origin_district`,
  `LEFT JOIN world63_pop_simulation_admission_v1 a ON a.receipt_id=r.receipt_id
   LEFT JOIN world63_pop_simulation_admission_approval_v1 aa ON aa.approval_id=a.approval_id AND aa.origin_district=r.origin_district`,
  `LEFT JOIN world63_pop_initial_simulation_partition_v1 i ON i.receipt_id=a.receipt_id
   LEFT JOIN world63_pop_initial_simulation_approval_v1 ia ON ia.initialization_approval_id=i.initialization_approval_id AND ia.receipt_id=i.receipt_id`,
  `LEFT JOIN world63_pop_activity_tick_v1 t ON t.state_id=i.state_id AND t.sequence=(
      SELECT sequence FROM world63_pop_activity_tick_v1 z WHERE z.state_id=i.state_id ORDER BY sequence DESC LIMIT 1)
   LEFT JOIN world63_pop_activity_tick_v1 b ON b.state_id=i.state_id AND b.sequence=t.sequence-1
   LEFT JOIN world63_pop_activity_approval_v1 ta ON ta.approval_hash=t.approval_hash`
];
function receiptSQL(depth) {
  return `WITH h AS MATERIALIZED (${liveSQL}), plan AS MATERIALIZED (
    SELECT key idx,json_extract(value,'$[0]') district,json_extract(value,'$[1]') first,
    json_extract(value,'$[2]') last,json_extract(value,'$[3]') lo,json_extract(value,'$[4]') hi FROM json_each(?))
    SELECT p.idx, ${columns.slice(0,depth).join(',\n')}
    FROM h CROSS JOIN plan p ${joins.slice(0,depth).join('\n')}
    ORDER BY p.idx LIMIT ${maxPartitions+1}`;
}

function bitCount(v) {
  let n=0;
  for (;v;v &= v-1) n++;
  return n;
}
function validMasks(mask, initialized, adults, reserved, counts) {
  if (![initialized, adults, reserved].every(x => x.length===mask.length)) return false;
  const totals = [0,0,0];
  for (let i=0; i<mask.length; i+=2) {
    const byte = x => parseInt(x.slice(i,i+2),16);
    const a=byte(initialized), b=byte(adults), c=byte(reserved);
    if ((a&c) || (b&~a) || (a|c)!==byte(mask)) return false;
    totals[0]+=bitCount(a); totals[1]+=bitCount(b); totals[2]+=bitCount(c);
  }
  return totals.every((n,i) => n===counts[i]);
}

async function checkState(q, data) {
  const [stateId, initializationApprovalId, approvalHash, approvalReceipt, stateHash, sourceDigest, ...fields] = data;
  // Exact common masks are compressed by SQLite and restored before hashing.
  const initialized = fields[4] ??= q.mask;
  const adults = fields[5] ??= initialized;
  const reserved = fields[6] ??= '0'.repeat(q.mask.length);
  const [n, adultCount, reserveCount] = fields.slice(7);
  if (!digest(sourceDigest) || !validMasks(q.mask, initialized, adults, reserved, [n,adultCount,reserveCount])) return null;
  const policyId = ACTIVITY_STATE_POLICY;
  const approval = {initializationApprovalId, receiptId:q.receiptId, approvalReceipt, policyId,
    targetKind:'explicit-approved-national-range', selectionBitmapHex:q.mask, selectedCount:q.count};
  if (await formalInitializationApprovalHash(approval)!==approvalHash ||
      await hash(['formal-initial-simulation-state-id-v1',q.receiptId,approvalHash,policyId])!==stateId ||
      await hash(['formal-initial-simulation-partition-v1',stateId,q.receiptId,initializationApprovalId,approvalHash,
        policyId,sourceDigest,...fields,q.mask])!==stateHash) return null;
  return {initializationApprovalId, stateId, stateHash, initialized, n, adultCount, reserveCount};
}

// This is the latest durable tick at its own historical cutoff, not a claim
// about current members. Later appointments and overlay changes belong only
// to the separate event ledgers. Expiry prevents new writes, not past reads.
async function checkActivity(head, q, state, data) {
  const [activityApprovalId, approvalReceipt, firstOrdinal, lastOrdinal, startWorldMs, endWorldMs,
    issuedRealMs, expiresRealMs, approvalHash, tickHash, ...fields] = data;
  const [sequence,, fromMs, throughMs] = fields;
  const [n, overlayCount, ordinals, overlayDigest, times, current] = fields.slice(9);
  const a = {...head, activityApprovalId, initializationApprovalId:state.initializationApprovalId,
    approvalReceipt, policyId:ACTIVITY_POLICY, originDistrict:q.originDistrict, firstOrdinal, lastOrdinal,
    startWorldMs, endWorldMs, issuedRealMs, expiresRealMs};
  if (!key(activityApprovalId) || !key(approvalReceipt) || !digest(overlayDigest) || !nat(sequence) ||
      !nat(fromMs) || !nat(throughMs) || !nat(n) || !nat(overlayCount) || n>state.n || overlayCount>q.count ||
      await formalPopulationActivityApprovalHash(a)!==approvalHash ||
      await hash([ACTIVITY_POLICY,state.stateId,q.receiptId,state.stateHash,activityApprovalId,approvalHash,...fields])!==tickHash) return null;
  const overlays = JSON.parse(ordinals);
  if (!Array.isArray(overlays) || overlays.length!==overlayCount) return null;
  // The overlay also lists people reserved at initialization. Only bits
  // that were actually initialized may leave the simulated activity count.
  let excluded=0, prior=q.firstOrdinal-1;
  for (const ordinal of overlays) {
    if (!nat(ordinal) || ordinal<=prior || ordinal>q.lastOrdinal) return null;
    const offset=ordinal-q.firstOrdinal, pos=(offset>>3)*2;
    if (parseInt(state.initialized.slice(pos,pos+2),16) & (1 << (offset&7))) excluded++;
    prior=ordinal;
  }
  const counts=JSON.parse(current), durations=JSON.parse(times);
  const conserved=(values,total)=>Array.isArray(values) && values.length===activityNames.length &&
    values.every(nat) && values.reduce((a,b)=>a+b,0)===total;
  if (state.n!==n+excluded || !conserved(counts,n) || !conserved(durations,n*(throughMs-fromMs))) return null;
  return {n, excluded, throughMs, counts};
}

async function verify(row, lane, head, scopeHash, depth) {
  const {originDistrict, firstOrdinal, lastOrdinal} = lane;
  const count = lastOrdinal - firstOrdinal + 1;
  const result = {level:0, count};
  for (let i=0; i<depth; i++) {
    const stage=stages[i], raw=row[stage];
    if (raw===null) break;
    if (raw==='revoked') { result.issue=stage+'-revoked'; break; }
    result.issue=stage+'-invalid';
    if (raw==='invalid') break;
    try {
      const values = JSON.parse(raw);
      if (stage==='review') {
        const [receiptId, observedScope, campaignId, first, last, approvalReceipt, campaignHash] = values;
        const c = {...head, campaignId, originDistrict, firstOrdinal:first, lastOrdinal:last, approvalReceipt};
        const mask = 'ff'.repeat(count>>3) + (count%8 ? ((1<<(count%8))-1).toString(16).padStart(2,'0') : '');
        if (!key(campaignId) || !key(approvalReceipt) || observedScope!==scopeHash ||
            (lane.campaignId!=null && campaignId!==lane.campaignId) ||
            await compactIdentityReviewCampaignHash(c)!==campaignHash ||
            await hash(['formal-compact-review-slice-v1',scopeHash,originDistrict,firstOrdinal,count])!==receiptId) break;
        Object.assign(result, {receiptId, mask, campaignId, campaignHash});
      } else if (stage==='admission') {
        const [approvalId, first, last, approvalReceipt, approvalHash] = values;
        const a = {...head, campaignId:result.campaignId, campaignHash:result.campaignHash,
          originDistrict, approvalId, firstOrdinal:first, lastOrdinal:last, approvalReceipt};
        if (!key(approvalId) || !key(approvalReceipt) || (lane.approvalId!=null && approvalId!==lane.approvalId) ||
            await compactSimulationAdmissionApprovalHash(a)!==approvalHash) break;
      } else if (stage==='initialization') {
        result.state = await checkState(result, values);
        if (!result.state) break;
      } else {
        result.tick = await checkActivity(head, {...lane,...result}, result.state, values);
        if (!result.tick) break;
      }
      result.issue=null;
      result.level++;
    } catch { break; }
  }
  return result;
}

function branchOf(id, ancestor) {
  let node = byId.get(id);
  while (node && node.id!==ancestor && node.parentId!==ancestor) node=byId.get(node.parentId);
  return node?.id;
}

function validateRange(r, previous) {
  const d=districts.get(r?.originDistrict);
  if (!d || !nat(r.firstOrdinal) || !nat(r.lastOrdinal) || r.firstOrdinal<=previous ||
      r.firstOrdinal<d.ordinalFirst || r.lastOrdinal>d.ordinalLast || r.lastOrdinal<r.firstOrdinal ||
      (r.campaignId!=null && !key(r.campaignId)) || (r.approvalId!=null && !key(r.approvalId))) {
    throw new RangeError('unsorted or overlapping cohort page');
  }
}

function planFor(territoryId, ranges) {
  if (!byId.has(territoryId)) throw new RangeError('unknown territory');
  if (!Array.isArray(ranges) || ranges.length===0 || ranges.length>maxPartitions) throw new RangeError('invalid cohort page');
  const lanes = [];
  let previous = 0;
  for (const r of ranges) {
    validateRange(r,previous);
    previous=r.lastOrdinal;
    const branch=branchOf(r.originDistrict,territoryId);
    if (!branch) continue;
    for (let first=r.firstOrdinal; first<=r.lastOrdinal; first+=512) {
      if (lanes.length===maxPartitions) throw new RangeError('cohort page too large');
      lanes.push({originDistrict:r.originDistrict,firstOrdinal:first,lastOrdinal:Math.min(first+511,r.lastOrdinal),
        campaignId:r.campaignId,approvalId:r.approvalId,branch});
    }
  }
  return lanes;
}

// When the reader joins event totals or another page, pin the append-only
// logs too. A new revocation or tick need not advance the world clock.
// All four guarded schemas use implicit rowids and forbid edits.
function trackedHeadSQL(depth) {
  const latest=tables.slice(0,depth).flat().map(t=>'(SELECT max(rowid) FROM '+t+')');
  return 'SELECT h.*,json_array('+latest.join(',')+') AS frontier FROM ('+liveSQL+') h';
}

function receiptCursor(scopeHash,head,depth) {
  return JSON.stringify([scopeHash,head.minVersion,head.worldVersion,head.worldMs,head.tick,depth,head.frontier]);
}

async function snapshot(db, lanes, trackCursor=false) {
  const metadata = await db.prepare(schemaSQL).all();
  if (metadata.success===false) throw new Error('schema read failed');
  const present = new Set(metadata.results.map(r => r.name));
  const missing = tables.findIndex(group => !group.every(name => present.has(name)));
  let depth = missing===-1 ? stages.length : missing;
  if (!depth) return {depth, issue:'review-unavailable'};
  const input = lanes.map(({originDistrict:id,firstOrdinal:first,lastOrdinal:last}) => {
    const d=districts.get(id);
    return [id,first,last,d.ordinalFirst,d.ordinalLast];
  });
  // D1 batch makes the current epoch, permissions, world time and all stages
  // a single snapshot even if another writer is processing a wave.
  let heads, result;
  for (;;) {
    try {
      [heads, result] = await db.batch([
        db.prepare(trackCursor ? trackedHeadSQL(depth) : liveSQL), db.prepare(receiptSQL(depth)).bind(JSON.stringify(input))
      ]);
      break;
    } catch (error) {
      // Staged rollouts can expose an older optional schema. Only retry a
      // less demanding projection for a schema error, never a failed read.
      if (depth===1 || !/no such (?:table|column):/i.test(error.message)) throw error;
      depth--;
    }
  }
  if (heads.success===false || result.success===false || heads.results.length!==1) return {depth:0,issue:'scope-unavailable'};
  const head=heads.results[0], rows=result.results;
  const scopeHash=await compactIdentityReviewScopeHash(head);
  if (!scopeHash || !nat(head.worldMs) || head.worldMs<head.epochAt || !nat(head.worldVersion) || head.worldVersion<1 ||
      rows.length!==lanes.length || rows.some((r,i)=>r.idx!==i)) return {depth:0,issue:'scope-unavailable'};
  const checks = [];
  for (let start=0; start<lanes.length; start+=64) {
    checks.push(...await Promise.all(rows.slice(start,start+64).map((r,i)=>verify(r,lanes[start+i],head,scopeHash,depth))));
  }
  const cursor=trackCursor && receiptCursor(scopeHash,head,depth);
  return {depth, head, checks, cursor};
}

function accumulate(territoryId, lanes, snapshot, previous) {
  const {depth, checks, issue} = snapshot;
  const count = level => depth>=level ? 0 : null;
  const result = previous ?? {
    territoryId, modelPopulation:0, target:0, targetPartitions:0, reviewed:count(1), reviewedPartitions:count(1),
    admitted:count(2), admittedPartitions:count(2), initialized:count(3), reserved:count(3), initializedPartitions:count(3),
    initializedAdults:count(3), activityCovered:count(4), activityExcluded:count(4),
    active:count(4), activePartitions:count(4), throughMinMs:null, throughMaxMs:null, activities:null, issues:new Set()
  };
  if (!previous) {
    for (const d of districts.values()) if (branchOf(d.district,territoryId)) result.modelPopulation+=d.population;
  }
  const {issues}=result;
  if (issue) issues.add(issue);
  else if (depth<stages.length) issues.add(stages[depth]+'-unavailable');
  for (let i=0; i<lanes.length; i++) {
    const lane=lanes[i];
    if (lane.branch!==territoryId && !branchOf(lane.originDistrict,territoryId)) continue;
    result.target+=lane.lastOrdinal-lane.firstOrdinal+1;
    result.targetPartitions++;
    const checked=checks?.[i];
    if (!checked) continue;
    if (checked.issue) issues.add(checked.issue);
    if (checked.level<1) continue;
    result.reviewed+=checked.count;
    result.reviewedPartitions++;
    if (checked.level<2) continue;
    result.admitted+=checked.count;
    result.admittedPartitions++;
    if (checked.level<3) continue;
    result.initialized+=checked.state.n;
    // Adult qualification is pinned to initialization, even after a later
    // transfer to a canonical record.
    result.initializedAdults+=checked.state.adultCount;
    result.reserved+=checked.state.reserveCount;
    result.initializedPartitions++;
    if (checked.level<4) continue;
    const {throughMs,n,excluded,counts}=checked.tick;
    result.activityCovered+=checked.state.n;
    result.activityExcluded+=excluded;
    result.active+=n;
    result.activePartitions++;
    result.throughMinMs=Math.min(result.throughMinMs ?? throughMs, throughMs);
    result.throughMaxMs=Math.max(result.throughMaxMs ?? throughMs, throughMs);
    result.activities ??= Object.fromEntries(activityNames.map(name=>[name,0]));
    activityNames.forEach((name,j)=>result.activities[name]+=counts[j]);
  }
  return result;
}

function accumulateReport(territoryId, lanes, state, previous) {
  const summary=accumulate(territoryId,lanes,state,previous);
  const children=previous?.children;
  summary.children=territories.filter(t=>t.parentId===territoryId)
    .map((t,i)=>accumulate(t.id,lanes,state,children?.[i]));
  return summary;
}

function finalize(result) {
  result.children?.forEach(finalize);
  const {issues}=result;
  // Revocation gives a known exclusion. Corrupt receipts make their
  // contribution unknown; report lower bounds only where valid rows exist.
  const metrics = ['reviewed','admitted','initialized','active'];
  const invalid=stages.findIndex(stage=>issues.has(stage+'-invalid'));
  if (invalid>=0) {
    for (const metric of metrics.slice(invalid)) {
      if (!result[metric+'Partitions']) result[metric]=null;
    }
    if (result.initialized===null) result.reserved=result.initializedAdults=null;
    if (result.active===null) result.activityCovered=result.activityExcluded=null;
  }
  // R643 counts both initialization outcomes. R645 activity runs only on
  // the initialized mask. Missing or revoked ticks leave that population
  // pending. An unreadable log or damaged receipt cannot prove the gap.
  result.initializationCovered=result.initialized===null ? null : result.initialized+result.reserved;
  result.activityPending=invalid>=0 || result.activityCovered===null ? null : result.initialized-result.activityCovered;
  result.issues=[...issues];
  const complete = !issues.size && result.activePartitions===result.targetPartitions;
  result.status=result.reviewed===null ? 'unavailable' : complete ? 'ok' : 'partial';
  return result;
}

function summarize(territoryId, lanes, state) {
  return finalize(accumulate(territoryId,lanes,state));
}

// Coalesce only adjoining, verified receipts within one origin district.
// Windows are inclusive and intentionally separate from the public totals.
function admittedScope(lanes, {depth,head,checks}) {
  if (depth<2) return null;
  const windows=[];
  for (let i=0; i<lanes.length; i++) {
    if (checks[i].level<2) continue;
    const {firstOrdinal:first, lastOrdinal:last, originDistrict:district}=lanes[i];
    const prior=windows.at(-1);
    if (prior && prior[2]===district && prior[1]+1===first) prior[1]=last;
    else windows.push([first,last,district]);
  }
  const {epochId,epochAt,worldVersion,worldMs,tick}=head;
  return {epochId,epochAt,worldVersion,worldMs,tick,windows};
}

// For future expansion the server may run disjoint approved pages, each up
// to 1,536 exact receipt partitions. Never accept a plan from an HTTP client.
// Roll up pages only at an identical epoch and world cursor. modelPopulation
// is the territory baseline; it must not be summed across pages.
export async function readStatisticsCohortPage(db, approvedRanges, territoryId='YD',trackCursor=false) {
  const lanes=planFor(territoryId,approvedRanges);
  let state;
  try {
    state=trackCursor && approvedRanges===national && territoryId==='YD'
      ? await currentNational(db,lanes) : await snapshot(db,lanes,trackCursor);
  }
  catch {state={depth:0,issue:'source-unavailable'}}
  const summary=summarize(territoryId,lanes,state);
  summary.children=territories.filter(t=>t.parentId===territoryId).map(t=>summarize(t.id,lanes,state));
  // Keep raw range keys out of JSON and object spreads by construction.
  const result=Object.defineProperty({summary},'scope',{
    value:summary.admitted===null ? null : admittedScope(lanes,state)
  });
  if (state.cursor) {
    const {cursor,depth}=state;
    Object.defineProperty(result,'stillCurrent',{value:async()=>{
      const now=await db.prepare(trackedHeadSQL(depth)).all();
      if (now.success===false || now.results.length!==1) return false;
      const head=now.results[0];
      return receiptCursor(await compactIdentityReviewScopeHash(head),head,depth)===cursor;
    }});
  }
  return result;
}

// Offline export reads the current cohort once. Child totals remain
// independent flat summaries, so no subtree is serialized twice.
export async function readStatisticsCohortTree(db) {
  const lanes=planFor('YD',national);
  const state=await snapshot(db,lanes);
  const totals=new Map(territories.map(t=>[t.id,summarize(t.id,lanes,state)]));
  const summaries=new Map();
  for (const [id,c] of totals) {
    const children=territories.filter(t=>t.parentId===id).map(t=>totals.get(t.id));
    summaries.set(id,{...c,children});
  }
  const scope=totals.get('YD').admitted===null ? null : admittedScope(lanes,state);
  return Object.defineProperty({summaries},'scope',{value:scope});
}

// Fixed R641 union: 32,256 existing + 567,744 new. The plan supplies the
// target and routing keys only. Actual counts come from current receipts.
export function readStatisticsCohort(db, territoryId='YD',trackCursor=false) {
  return readStatisticsCohortPage(db,national,territoryId,trackCursor);
}

// Offline expansion only. Keep the existing R641 receipt boundaries intact
// and require named review and admission grants even for the added ranges.
// Copy the compact manifest once, before reading any data.
function approvedManifest(ranges) {
  if (!Array.isArray(ranges) || !ranges.length || ranges.length>maxPartitions) {
    throw new RangeError('invalid national cohort manifest');
  }
  let previous=cohortIndex.nationalOrdinalFirst-1, kept=0;
  const manifest=[];
  for (const r of ranges) {
    validateRange(r,previous);
    const {originDistrict, firstOrdinal, lastOrdinal, campaignId, approvalId}=r;
    if (firstOrdinal!==previous+1 || !key(campaignId) || !key(approvalId)) {
      throw new RangeError('national cohort gap or unnamed approval');
    }
    const current=national[kept];
    if (current && lastOrdinal>=current.firstOrdinal) {
      if (firstOrdinal!==current.firstOrdinal || lastOrdinal!==current.lastOrdinal ||
          (current.campaignId && campaignId!==current.campaignId) ||
          (current.approvalId && approvalId!==current.approvalId)) throw new RangeError('R641 plan mismatch');
      kept++;
    }
    manifest.push({originDistrict,firstOrdinal,lastOrdinal,campaignId,approvalId});
    previous=lastOrdinal;
  }
  if (previous!==cohortIndex.nationalOrdinalLast || kept!==national.length) throw new RangeError('national cohort incomplete');
  return manifest;
}

function* nationalPages(manifest, size) {
  let page=[], left=size;
  for (const r of manifest) {
    for (let first=r.firstOrdinal; first<=r.lastOrdinal;) {
      const last=Math.min(r.lastOrdinal,first+left*512-1);
      page.push({...r, firstOrdinal:first, lastOrdinal:last});
      left-=Math.ceil((last-first+1)/512);
      first=last+1;
      if (left===0) {
        yield page;
        page=[];
        left=size;
      }
    }
  }
  if (page.length) yield page;
}

// Trusted server job only. Never bind a manifest, cursor or page limit from
// a request. One call reads at most one page, retaining only totals. A
// changed source invalidates the whole run. No intermediate national totals
// or range keys can be exported, resumed from a client or counted twice.
export function createNationalCohortRollup(approvedRanges, partitionsPerPage=maxPartitions) {
  if (!nat(partitionsPerPage) || !partitionsPerPage || partitionsPerPage>maxPartitions) {
    throw new RangeError('invalid cohort page size');
  }
  const pages=nationalPages(approvedManifest(approvedRanges),partitionsPerPage);
  let next=pages.next(), page=0, busy=false, closed=false, source, cursor, totals;
  return Object.freeze({
    async readNextPage(db) {
      if (closed || busy) throw new Error('cohort rollup closed or in progress');
      busy=true;
      try {
        if (page && db!==source) throw new Error('cohort database changed');
        source=db;
        const lanes=planFor('YD',next.value);
        const state=await snapshot(db,lanes,true);
        if (!state.cursor || typeof state.head?.frontier!=='string') throw new Error('cohort cursor unavailable');
        if (page && state.cursor!==cursor) throw new Error('cohort cursor changed');
        cursor=state.cursor;
        totals=accumulateReport('YD',lanes,state,totals);
        next=pages.next();
        closed=next.done;
        const result={done:closed, page:++page, partitions:lanes.length};
        if (closed) {
          const {worldVersion,worldMs}=state.head;
          Object.assign(result,{worldVersion,worldMs,summary:finalize(totals)});
        }
        return result;
      } catch (error) {
        closed=true;
        throw error;
      } finally {
        busy=false;
      }
    }
  });
}

// An isolate keeps one verified 600k projection per database. Only append-only
// receipt stages are reused. Current duty, motion and balances always run
// against their own time window, even on a cache hit.
const projections=new WeakMap();
const activityIndex=tables.slice(0,3).flat().length;
const deltaLimit=8192;
function compactCheck({level,count,issue,tick,state}) {
  if(!state)return {level,count,issue};
  const {stateId,n,adultCount,reserveCount}=state;
  return {level,count,issue,tick,state:{stateId,n,adultCount,reserveCount}};
}

async function advance(db,lanes,prior) {
  if(!prior || prior.depth!==4 || prior.checks.length!==lanes.length)return null;
  const rows=await db.prepare(trackedHeadSQL(4)).all();
  if(!rows.success || rows.results.length!==1)return null;
  const head=rows.results[0],old=prior.head;
  const scopeHash=await compactIdentityReviewScopeHash(head);
  if(!scopeHash || scopeHash!==await compactIdentityReviewScopeHash(old) ||
    head.minVersion!==old.minVersion || !nat(head.worldMs) || !nat(head.worldVersion) || (head.tick!==null && !nat(head.tick)) ||
    head.worldMs<old.worldMs || head.worldVersion<old.worldVersion || (head.tick===null)!==(old.tick===null) || head.tick<old.tick)return null;
  const before=JSON.parse(old.frontier),after=JSON.parse(head.frontier);
  if(before.length!==12 || after.length!==12 || after.some((v,i)=>i!==activityIndex && v!==before[i]))return null;
  const lo=before[activityIndex]??0,hi=after[activityIndex]??0;
  if(!nat(lo)||!nat(hi)||hi<lo||hi-lo>deltaLimit)return null;
  const cursor=receiptCursor(scopeHash,head,4);
  const next={head,cursor,depth:4,checks:prior.checks,verified:0};
  if(lo===hi)return next;
  const changes=await db.prepare('SELECT rowid AS seq,state_id FROM world63_pop_activity_tick_v1 WHERE rowid>? AND rowid<=? ORDER BY rowid LIMIT 8192').bind(lo,hi).all();
  if(!changes.success || changes.results.length!==hi-lo ||
     changes.results.some((v,i)=>v.seq!==lo+i+1 || !digest(v.state_id)))return null;
  const ids=new Set(changes.results.map(x=>x.state_id));
  const changed=[];
  for(let i=0;i<lanes.length;i++)if(ids.has(prior.checks[i].state?.stateId))changed.push(i);
  next.checks=prior.checks.slice();
  for(let i=0;i<changed.length;i+=maxPartitions){
    const indexes=changed.slice(i,i+maxPartitions);
    const update=await snapshot(db,indexes.map(k=>lanes[k]),true);
    if(update.cursor!==cursor)throw Error('changed during incremental read');
    indexes.forEach((k,j)=>{next.checks[k]=compactCheck(update.checks[j])});
  }
  next.verified=changed.length;
  return next;
}

async function currentNational(db,lanes) {
  let state;
  try {state=await advance(db,lanes,projections.get(db))} catch {}
  if(!state)state=await snapshot(db,lanes,true);
  if(state.depth===4 && state.cursor && !state.checks.some(c=>c.issue)){
    projections.set(db,{...state,checks:state.checks.map(compactCheck)});
  }else projections.delete(db);
  return state;
}

// Trusted expansion only. Retain compact partition counts in memory, scoped to
// a single verified plan and connection. Publish only after a final cursor check.
export function createIncrementalNationalStatistics(db,approvedRanges) {
  const lanes=[];
  for(const page of nationalPages(approvedManifest(approvedRanges),maxPartitions))
    lanes.push(...planFor('YD',page));
  let prior,busy=false;
  return async function refresh(){
    if(busy)throw Error('refresh already in progress');
    busy=true;
    try{
      let state=await advance(db,lanes,prior);
      if(!state){
        for(let start=0;start<lanes.length;start+=maxPartitions){
          const part=await snapshot(db,lanes.slice(start,start+maxPartitions),true);
          if(!part.cursor || (state && state.cursor!==part.cursor))throw Error('cohort cursor changed');
          state??={depth:part.depth,head:part.head,cursor:part.cursor,checks:[],verified:lanes.length};
          state.checks.push(...part.checks.map(compactCheck));
        }
      }
      const end=await db.prepare(trackedHeadSQL(state.depth)).all();
      if(!end.success || end.results.length!==1 || receiptCursor(await compactIdentityReviewScopeHash(end.results[0]),
         end.results[0],state.depth)!==state.cursor)throw Error('cohort cursor changed');
      const summary=finalize(accumulateReport('YD',lanes,state));
      prior=summary.issues.length?undefined:state;
      return {summary,worldMs:state.head.worldMs,worldVersion:state.head.worldVersion,
        verifiedPartitions:state.verified,reusedPartitions:lanes.length-state.verified};
    }catch(error){prior=undefined;throw error}
    finally{busy=false}
  };
}
