import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HUMAN_CAPITAL_SCHEMA,
  parsePeriodKey,
  createHumanCapitalState,
  advanceHumanCapital,
  summarizeHumanCapital,
  validateHumanCapitalState
} from '../human-capital.mjs';

const baseline = {
  population: {
    children: 25_000, primaryAge: 14_000, secondaryAge: 11_000,
    tertiaryAge: 9_000, workingAge: 52_000, olderAdults: 14_000,
    total: 91_000, lifeExpectancy: 75
  },
  facilities: {
    schools: { primary: 600, secondary: 500, tertiary: 200 },
    teachers: { primary: 600, secondary: 500, tertiary: 200 },
    hospitals: 8, beds: 640, clinicians: 250, researchInstitutes: 5
  },
  fiscal: { education: 180, health: 140, research: 80, socialProtection: 60 }
};

test('period parser supports month, quarter and year', () => {
  assert.deepEqual(parsePeriodKey('2080-01'), { key: '2080-01', kind: 'month', months: 1, index: 24960 });
  assert.equal(parsePeriodKey('2080-Q2').months, 3);
  assert.equal(parsePeriodKey('2080').index, 24960);
  assert.throws(() => parsePeriodKey('2080-13'), /periodKey/);
});

test('baseline contains only fictional aggregate cohorts and validates', () => {
  const state = createHumanCapitalState({ ...baseline, startPeriod: '2080-01' });
  assert.equal(state.schema, HUMAN_CAPITAL_SCHEMA);
  assert.equal(validateHumanCapitalState(state), true);
  assert.equal(state.population.total, 91_000);
  assert.ok(state.education.enrollment.primary > 0);
  assert.ok(state.education.enrollment.secondary > 0);
  assert.ok(state.education.enrollment.tertiary > 0);
});

test('education funding changes capacity, skill attainment and research through a lagged period', () => {
  const state = createHumanCapitalState({ ...baseline, startPeriod: '2080-01' });
  const next = advanceHumanCapital(state, {
    periodKey: '2080-12',
    population: baseline.population,
    fiscal: { education: 6_000, health: 140, research: 1_500, socialProtection: 60 },
    facilities: baseline.facilities,
    labor: { laborDemand: 32_000, averageSkillDemand: 0.5, trainingCapacity: 200 }
  });
  assert.ok(next.education.capacity.primary >= state.education.capacity.primary);
  assert.ok(next.education.averageYears >= 0);
  assert.ok(next.research.researchers > 0);
  assert.ok(next.research.innovations >= 0);
  assert.ok(next.employment.employed <= baseline.population.workingAge);
  assert.equal(validateHumanCapitalState(next), true);
});

test('public health shock raises demand, preserves bounded utilization, then decays', () => {
  const state = createHumanCapitalState({ ...baseline, startPeriod: '2080-01' });
  const shock = advanceHumanCapital(state, {
    periodKey: '2080-02', population: baseline.population, fiscal: baseline.fiscal,
    facilities: baseline.facilities,
    healthShock: { id: 'fictional-fever-2080', label: '虚构公共卫生事件', severity: 0.8, monthsRemaining: 2 }
  });
  assert.ok(shock.health.demand > state.health.demand);
  assert.ok(shock.health.untreated >= 0);
  assert.ok(shock.health.utilization >= 0 && shock.health.utilization <= 1);
  assert.equal(shock.health.shock.id, 'fictional-fever-2080');
  const recovery = advanceHumanCapital(shock, {
    periodKey: '2080-03', population: baseline.population, fiscal: { ...baseline.fiscal, health: 2_000 },
    facilities: { ...baseline.facilities, beds: 2_000, clinicians: 1_000 }
  });
  assert.ok(recovery.health.capacity > shock.health.capacity);
  assert.ok(recovery.health.untreated <= shock.health.untreated);
  assert.ok(recovery.health.index >= 0 && recovery.health.index <= 1);
});

test('period retries are idempotent and out-of-order periods fail', () => {
  const state = createHumanCapitalState({ ...baseline, startPeriod: '2080-01' });
  const next = advanceHumanCapital(state, { periodKey: '2080-02', population: baseline.population, fiscal: baseline.fiscal, facilities: baseline.facilities });
  const replay = advanceHumanCapital(next, { periodKey: '2080-02', population: { total: 1 }, fiscal: { health: 999 } });
  assert.deepEqual(replay, next);
  assert.throws(() => advanceHumanCapital(next, { periodKey: '2080-01' }), /precedes/);
});

test('summary exposes consistent cross-system measures', () => {
  const state = createHumanCapitalState({ ...baseline, startPeriod: '2080-01' });
  const summary = summarizeHumanCapital(state);
  assert.equal(summary.population, baseline.population.total);
  assert.equal(summary.periodKey, '2080-01');
  assert.ok(summary.employmentRate >= 0 && summary.employmentRate <= 1);
  assert.ok(summary.healthIndex >= 0 && summary.healthIndex <= 1);
});
