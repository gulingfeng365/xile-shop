import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPublicPolicyState,
  advancePublicPolicyPeriod,
  publicPolicySummary,
  validatePublicPolicyState,
  PUBLIC_POLICY_SCHEMA
} from './public-policy.mjs';

const month = (year, month) => Date.UTC(year, month, 1) - 8 * 60 * 60 * 1000 - 1;

function input(periodKey, options = {}) {
  return {
    periodKey,
    worldMs: month(2026, Number(periodKey.slice(5)) ),
    population: 244000,
    institutions: { consultationReach: 0.8, legislativeThroughput: 0.75 },
    opinion: { serviceSatisfaction: 0.7, economicConfidence: 0.65, publicTrust: 0.66, issueSupport: { housing: 0.72 } },
    targetObservations: { employmentRate: 0.93, educationQuality: 0.72 },
    ...options
  };
}

test('creates an aggregate public policy state without election fields', () => {
  const state = createPublicPolicyState({
    worldMs: month(2026, 0),
    periodKey: '2026-01',
    population: 244000,
    agenda: [{ id: 'housing-1', title: '租赁住房计划', domain: 'housing', priority: 0.9, budget: 1000000, targetMetric: 'housingBurden', targetValue: 0.3, impact: { housingBurden: -0.08 } }]
  });
  assert.equal(state.schema, PUBLIC_POLICY_SCHEMA);
  assert.equal(validatePublicPolicyState(state), true);
  assert.equal(Object.hasOwn(state, 'ballots'), false);
  assert.equal(Object.hasOwn(state, 'votes'), false);
  assert.equal(Object.hasOwn(state, 'partyMembers'), false);
});

test('policy agenda advances through institutions and creates lagged effects', () => {
  let state = createPublicPolicyState({ worldMs: month(2026, 0), periodKey: '2026-01', population: 244000 });
  const policy = { id: 'transport-1', title: '公共交通扩容', domain: 'transport', budget: 5000000, support: 0.65, targetMetric: 'transitCapacity', targetValue: 1.2, impact: { transitCapacity: 0.35, congestion: -0.18 } };
  const first = advancePublicPolicyPeriod(state, input('2026-01', { agenda: [policy] }));
  state = first.state;
  assert.equal(first.receipt.replayed, false);
  assert.ok(state.agenda['transport-1'].progress > 0);
  assert.ok(state.agenda['transport-1'].consultationCount >= 0);
  for (let index = 2; index <= 12; index += 1) {
    const key = `2026-${String(index).padStart(2, '0')}`;
    state = advancePublicPolicyPeriod(state, input(key)).state;
  }
  const row = state.agenda['transport-1'];
  assert.ok(['consultation', 'legislative', 'enacted', 'implementation', 'evaluating', 'closed'].includes(row.stage));
  assert.ok(Math.abs(row.realized.congestion) <= 1);
  assert.ok(state.opinion.approval >= 0 && state.opinion.approval <= 1);
  assert.equal(validatePublicPolicyState(state), true);
});

test('policy targets are evaluated from observed aggregate outcomes', () => {
  const state = createPublicPolicyState({
    worldMs: month(2026, 0), periodKey: '2026-01', population: 244000,
    agenda: [{ id: 'education-1', title: '教育质量计划', domain: 'education', targetMetric: 'educationQuality', targetValue: 0.8, impact: { educationQuality: 0.2 } }]
  });
  const next = advancePublicPolicyPeriod(state, input('2026-01', { targetObservations: { educationQuality: 0.8 } })).state;
  assert.equal(next.agenda['education-1'].evaluation.score, 1);
  assert.equal(next.agenda['education-1'].evaluation.lastPeriodKey, '2026-01');
  assert.equal(publicPolicySummary(next).averageEvaluation, 1);
});

test('same period replay is idempotent and conflicts are rejected', () => {
  const state = createPublicPolicyState({ worldMs: month(2026, 0), periodKey: '2026-01', population: 244000 });
  const payload = input('2026-01', { agenda: [{ id: 'health-1', title: '基层医疗', domain: 'health', impact: { healthQuality: 0.12 } }] });
  const first = advancePublicPolicyPeriod(state, payload);
  const replay = advancePublicPolicyPeriod(first.state, payload);
  assert.equal(replay.replayed, true);
  assert.deepEqual(publicPolicySummary(replay.state), publicPolicySummary(first.state));
  assert.throws(() => advancePublicPolicyPeriod(first.state, { ...payload, opinion: { publicTrust: 0.1 } }), /conflict/);
});

test('invalid order and out-of-range policy values are rejected', () => {
  const state = createPublicPolicyState({ worldMs: month(2026, 1), periodKey: '2026-02', population: 100 });
  assert.throws(() => advancePublicPolicyPeriod(state, input('2026-01')), /backwards/);
  assert.throws(() => createPublicPolicyState({ agenda: [{ id: 'x', title: 'bad', domain: 'unknown', priority: 3 }] }), /invalid policy domain|invalid policy priority|invalid policy/);
});
