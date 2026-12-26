import { RATE, WORLD_YEAR_MS, generateCity, advanceCity } from './city-lab-engine.mjs';
import { createHistory, developmentReport, recordSnapshot } from './city-lab-history.mjs';

export const SCENARIOS = Object.freeze({
  baseline: Object.freeze({ name: 'baseline', populationGrowth: .012, jobGrowth: .009, housingBias: 1, officeBias: 1, transitInvestment: 1 }),
  housingFirst: Object.freeze({ name: 'housing-first', populationGrowth: .015, jobGrowth: .008, housingBias: 1.7, officeBias: .85, transitInvestment: 1 }),
  transitFirst: Object.freeze({ name: 'transit-first', populationGrowth: .012, jobGrowth: .011, housingBias: 1, officeBias: 1, transitInvestment: .7 }),
  industryFirst: Object.freeze({ name: 'industry-first', populationGrowth: .011, jobGrowth: .015, housingBias: .85, officeBias: 1.7, transitInvestment: 1.15 })
});

const integer = value => Number.isSafeInteger(value);

function resolvePolicy(policy) {
  if (typeof policy === 'string') {
    const selected = SCENARIOS[policy];
    if (!selected) throw new RangeError(`unknown city policy: ${policy}`);
    return { ...selected };
  }
  if (!policy || typeof policy !== 'object') return { ...SCENARIOS.baseline };
  return { ...SCENARIOS.baseline, ...policy, name: policy.name || 'custom' };
}

export function runScenario({ seed = 'ginkgo-scenario', cityId = 'ginkgo-scenario', startWorldMs = 0, years = 5, policy = 'baseline', scope = 'urban-core' } = {}) {
  if (!integer(years) || years < 1 || years > 50) throw new RangeError('scenario years must be between 1 and 50');
  if (!integer(startWorldMs) || startWorldMs < 0) throw new RangeError('scenario startWorldMs must be a non-negative integer');
  const resolvedPolicy = resolvePolicy(policy);
  let city = generateCity({ seed, cityId, startWorldMs, scenario: resolvedPolicy, scope });
  let history = createHistory(city, { maxSnapshots: Math.min(256, years + 2) });
  for (let year = 1; year <= years; year += 1) {
    city = advanceCity(city, { worldMs: startWorldMs + year * WORLD_YEAR_MS, rate: RATE }).state;
    history = recordSnapshot(history, city, { reason: `year-${year}` }).history;
  }
  return { city, history, report: developmentReport(history), policy: resolvedPolicy };
}

export function compareScenarios({ seed = 'ginkgo-scenario', years = 5, policies = Object.keys(SCENARIOS), startWorldMs = 0, scope = 'urban-core' } = {}) {
  return policies.map(policy => {
    const result = runScenario({ seed, years, policy, startWorldMs, cityId: `scenario-${policy}`, scope });
    return {
      policy: result.policy.name,
      years,
      population: result.city.metrics.population,
      jobs: result.city.metrics.jobs,
      housingDemand: result.city.metrics.housingDemand,
      officeDemand: result.city.metrics.officeDemand,
      congestion: result.city.metrics.congestion,
      roads: result.city.roads.length,
      buildings: result.city.buildings.length,
      projectsCompleted: result.report.milestones.buildingsCompleted,
      publicBudget: result.city.metrics.publicBudget
    };
  });
}
