import test from 'node:test';
import assert from 'node:assert/strict';
import { createNationalState, advanceNationalState, createNationalCheckpoint, restoreNationalCheckpoint, nationalSummary, validateNationalState, upgradeNationalState, WORLD_RATE } from './national.mjs';
import { APPROVED_TERRITORY_ROWS } from './territories/registry.mjs';
import { buildCandidateDistrictPopulationInput } from './district-input.mjs';

const endOf = (year, month) => Date.UTC(year, month, 1) - 8 * 60 * 60 * 1000 - 1;

test('creates a coherent fictional national baseline with the fixed world rate', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'isolated-test' });
  assert.equal(state.worldRate, WORLD_RATE);
  assert.equal(state.latest.population.total, 244000);
  assert.equal(state.city.regions.length, 3);
  assert.equal(state.environment.schema, 'xile-environment/1');
  assert.equal(state.publicSafety.schema, 'xile-macro/public-safety-1');
  assert.equal(state.food.schema, 'xile-food/1');
  assert.equal(state.households.schema, 'xile-macro-households/1');
  assert.equal(state.housing.schema, 'xile-housing-market/1');
  assert.equal(state.transport.schema, 'xile-transport/1');
  assert.equal(state.governance.schema, 'xile-macro/governance-1');
  assert.equal(state.socialProtection.schema, 'xile-macro/social-protection/1');
  assert.equal(state.credit.schema, 'xile-macro/credit-1');
  assert.equal(state.fiscalRisk.schema, 'xile-macro/fiscal-risk-1');
  assert.equal(state.publicPolicy.schema, 'xile-public-policy/1');
  assert.equal(state.resilience.schema, 'xile-macro/resilience-1');
  assert.equal(state.latest.indicators.districtCount, 3);
  assert.ok(state.latest.indicators.dependencyRatio >= 0);
  assert.equal(validateNationalState(state), true);
});

test('advances monthly population, enterprise, fiscal, services and city state', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'isolated-test' });
  const result = advanceNationalState(state, endOf(2026, 1), {
    includeCurrent: true,
    projectsByRegion: { central: [{ projectId: 'school-1', cost: 1000000 }] },
    transactions: [{ eventId: 'isolated-sale-1', kind: 'sale', amount: 250000, industry: 'services', region: 'central' }]
  });
  assert.equal(result.periods.length, 1);
  assert.equal(result.state.lastPeriodKey, '2026-01');
  assert.ok(result.state.population.history.length >= 1);
  assert.ok(result.state.economy.history.length >= 1);
  assert.ok(result.state.fiscal.ledger.length > 0);
  assert.ok(result.state.humanCapital.education.enrollment.primary >= 0);
  assert.ok(result.state.city.history.length >= 1);
  assert.ok(result.state.environment.history.length >= 1);
  assert.ok(result.state.publicSafety.history.length >= 1);
  assert.equal(result.state.food.periodKey, '2026-01'); // baseline month is seeded before the first food settlement
  assert.equal(result.state.households.periodKey, '2026-01'); // baseline month is seeded before the first household settlement
  assert.equal(result.state.housing.periodKey, '2026-01'); // baseline month is seeded before the first housing settlement
  assert.equal(result.state.transport.periodKey, '2026-01'); // baseline month is seeded before the first transport settlement
  assert.equal(result.state.governance.lastPeriodKey, '2026-01');
  assert.ok(result.state.governance.revision >= 1);
  assert.equal(result.state.socialProtection.periodKey, '2026-01');
  assert.equal(result.state.credit.periodKey, '2026-01');
  assert.equal(result.state.fiscalRisk.lastPeriodKey, '2026-01');
  assert.equal(result.state.publicPolicy.lastPeriodKey, '2026-01');
  assert.equal(result.state.resilience.periodKey, '2026-01');
  assert.ok(result.state.latest.stateHash === undefined);
  assert.equal(validateNationalState(result.state), true);
});

test('applies balanced district migration events through the national period boundary', () => {
  const candidate = buildCandidateDistrictPopulationInput();
  const districtBaseline = Object.fromEntries(candidate.districts.map(row => [row.id, row]));
  const state = createNationalState({
    startPeriod: '2026-01', seed: 'national-population-migration',
    territoryMode: 'approved-district', districtBaseline
  });
  const source = state.population.regions.find(row => row.urban > 1 && row.ageGroups['25-44'] > 1);
  const destination = state.population.regions.find(row => row.id !== source.id && row.rural > 0);
  const worldMs = endOf(2026, 2);
  const event = {
    version: 1, sourceRevision: 'life-migration-candidate-r1', eventId: 'national-migration-feb-1',
    worldMs, fromRegionId: source.id, toRegionId: destination.id,
    fromResidence: 'urban', toResidence: 'rural', ageGroups: { '25-44': 1 }
  };
  const january = advanceNationalState(state, {
    worldMs: endOf(2026, 1), periodKey: '2026-01', paused: false, revision: 1
  }, { includeCurrent: true, maxPeriods: 1 });
  const sample = { worldMs, periodKey: '2026-02', paused: false, revision: 2 };
  const options = { includeCurrent: true, maxPeriods: 4 };
  const control = advanceNationalState(january.state, sample, options);
  const moved = advanceNationalState(january.state, sample, {
    ...options, periods: { '2026-02': { populationMigrationEvents: [event] } }
  });
  const controlSource = control.state.population.regions.find(row => row.id === source.id);
  const movedSource = moved.state.population.regions.find(row => row.id === source.id);
  const controlDestination = control.state.population.regions.find(row => row.id === destination.id);
  const movedDestination = moved.state.population.regions.find(row => row.id === destination.id);
  const priorPopulation = january.state.population.regions.reduce((total, row) => total + row.population, 0);
  const periodFlows = moved.state.population.lastFlows.totals;
  assert(periodFlows.births > 0);
  assert(periodFlows.deaths > 0);
  assert.equal(periodFlows.population, priorPopulation + periodFlows.births - periodFlows.deaths
    + periodFlows.inMigration - periodFlows.outMigration);
  assert.equal(periodFlows.births, control.state.population.lastFlows.totals.births);
  assert.equal(periodFlows.deaths, control.state.population.lastFlows.totals.deaths);
  assert.equal(moved.state.population.lastMigrationEvents.eventCount, 1);
  assert.equal(moved.state.population.lastMigrationEvents.events[0].eventId, event.eventId);
  assert.equal(moved.state.population.lastFlows.worldMs, worldMs);
  assert.equal(moved.state.population.history.at(-1).worldMs, worldMs);
  assert.equal(movedSource.population, controlSource.population - 1);
  assert.equal(movedSource.urban, controlSource.urban - 1);
  assert.equal(movedDestination.population, controlDestination.population + 1);
  assert.equal(movedDestination.rural, controlDestination.rural + 1);
  assert.equal(moved.state.population.lastFlows.totals.inMigration, control.state.population.lastFlows.totals.inMigration + 1);
  assert.equal(moved.state.population.lastFlows.totals.outMigration, control.state.population.lastFlows.totals.outMigration + 1);
  assert.equal(moved.state.latest.population.inMigration, control.state.latest.population.inMigration + 1);
  assert.equal(moved.state.latest.population.outMigration, control.state.latest.population.outMigration + 1);
  assert.equal(moved.state.latest.population.total, control.state.latest.population.total);
  assert.equal(moved.state.city.regions.find(row => row.id === source.id).population,
    control.state.city.regions.find(row => row.id === source.id).population - 1);
  assert.equal(moved.state.city.regions.find(row => row.id === destination.id).population,
    control.state.city.regions.find(row => row.id === destination.id).population + 1);
  assert.equal(moved.state.housing.national.urbanPopulation,
    moved.state.population.regions.reduce((total, row) => total + row.urban, 0));
  assert.equal(validateNationalState(moved.state), true);

  const restored = restoreNationalCheckpoint(createNationalCheckpoint(moved.state));
  const replay = advanceNationalState(restored, sample, {
    ...options, periods: { '2026-02': { populationMigrationEvents: [event] } }
  });
  assert.equal(replay.periods.length, 0);
  assert.equal(replay.replayed, true);
  assert.equal(replay.state.population.lastMigrationEvents.eventCount, 1);
  assert.deepEqual(nationalSummary(replay.state), nationalSummary(moved.state));
});

test('environment, food and safety policies create causal aggregate changes', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'causal-systems' });
  const result = advanceNationalState(state, endOf(2026, 3), {
    includeCurrent: true,
    periods: {
      '2026-01': { environmentPolicy: { renewableInvestment: 2_000_000, conservationInvestment: 1_000_000 }, foodDrivers: { weatherIndex: 0.6 }, publicSafetyPolicy: { policeSpending: 100_000 } },
      '2026-02': { environmentDisasters: [{ type: 'drought', severity: 0.9 }], foodDrivers: { weatherIndex: 0.55 }, publicSafetyPolicy: { emergencySpending: 100_000 } },
      '2026-03': { foodPolicy: { autoImport: false }, publicSafetyPolicy: { policeSpending: 4_000_000, emergencySpending: 4_000_000 } }
    }
  });
  assert.equal(result.periods.length, 3);
  assert.ok(result.state.environment.energy.renewableShare >= 0);
  assert.ok(result.state.environment.disasters.totalDamage > 0);
  assert.ok(result.state.food.national.shortage >= 0);
  assert.ok(result.state.publicSafety.incidents >= 0);
  assert.ok(result.state.households.indicators.incomeGini >= 0);
  assert.ok(result.state.housing.national.shortage >= 0);
  assert.ok(result.state.transport.national.passengerShortage >= 0);
  assert.ok(result.state.governance.publicTrust >= 0 && result.state.governance.publicTrust <= 1);
  assert.equal(result.state.latest.indicators.districtCount, 3);
  assert.ok(result.state.latest.indicators.debtToGdp >= 0);
  assert.equal(nationalSummary(result.state).indicators.districtCount, 3);
});

test('keeps sanitized LIFE workforce observations separate from candidate model rows', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'life-workforce' });
  assert.equal(state.latest.workforceSource, 'candidate-model');
  assert.equal(state.latest.economy.workforceSource, 'candidate-model');
  assert.equal(state.latest.economy.observedWorkforce, null);
  assert.equal(state.latest.economy.tables, null);
  const worldMs = endOf(2026, 1);
  const lifeWorkforce = {
    schema: 'xile-life-workforce-aggregate/1', version: 1,
    eventId: 'life-workforce-2026-01-r4', sourceRevision: 4,
    periodKey: '2026-01', worldMs, currency: '联邦币', currencyUnit: 'major',
    laborForce: 100, employed: 90, payroll: 2_250,
    byIndustryComplete: true,
    byIndustry: [
      { industry: 'manufacturing', employed: 50, payroll: 1_250 },
      { industry: 'services', employed: 40, payroll: 1_000 }
    ]
  };
  const result = advanceNationalState(state, { worldMs, periodKey: '2026-01', paused: false, revision: 1 }, {
    maxPeriods: 1, lifeWorkforce
  });
  const report = result.state.latest;
  assert.equal(report.workforceSource, 'life-observed');
  assert.equal(report.economy.workforceSource, 'life-observed');
  assert.equal(report.economy.observedWorkforce.eventId, lifeWorkforce.eventId);
  assert.equal(report.economy.observedWorkforce.payroll, 2_250);
  assert.notEqual(report.economy.wages, report.economy.observedWorkforce.averageWage);
  assert.deepEqual(report.economy.tables.employment.map(row => row.level), ['life-observed', 'life-industry', 'life-industry']);
  assert.equal(report.economy.tables.employment[0].payroll, 2_250);
  assert.equal(report.economy.tables.employment[1].employment + report.economy.tables.employment[2].employment, 90);
  assert.equal(nationalSummary(result.state).workforceSource, 'life-observed');
  assert.equal(nationalSummary(result.state).workforceTables.employment.length, 3);

  assert.throws(() => advanceNationalState(state, { worldMs, periodKey: '2026-01', paused: false }, {
    maxPeriods: 1, lifeWorkforce: { ...lifeWorkforce, periodKey: '2026-02' }
  }), /must match the authoritative national period/);
  assert.throws(() => advanceNationalState(state, { worldMs, periodKey: '2026-01', paused: false }, {
    maxPeriods: 1, lifeWorkforce: { ...lifeWorkforce, worldMs: worldMs - 1 }
  }), /must match the authoritative national period/);
});

test('financial, social, policy and resilience modules respond to causal shocks', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'risk-systems' });
  const result = advanceNationalState(state, endOf(2026, 4), {
    includeCurrent: true,
    periods: {
      '2026-02': {
        creditPolicy: { baseRateAnnual: 0.12, approvalRate: 0.25 },
        externalTradeShock: 0.75,
        importDiversification: 0.1,
        resilienceDisruptions: [{ sector: 'energy', severity: 0.8, cause: 'isolated test shock' }],
        governance: { corruptionShock: 0.35, publicLedgerCoverage: 0.4 },
        publicPolicy: { policyShock: 0.5, protestPressure: 0.45 },
        socialProtectionPolicy: { pensionReplacementRate: 0.55 }
      },
      '2026-03': {
        creditPolicy: { defaultRateAnnual: 0.2 },
        healthShock: { severity: 0.4, monthsRemaining: 1 },
        reserveReplenishment: 1000,
        publicPolicy: { agenda: [{ id: 'health-recovery', title: '公共卫生恢复', domain: 'health', stage: 'proposed', target: 0.8 }] }
      }
    }
  });
  assert.equal(result.periods.length, 4);
  assert.ok(result.state.credit.history.length >= 3);
  assert.ok(result.state.socialProtection.history.length >= 3);
  assert.ok(result.state.fiscalRisk.history.length >= 4);
  assert.ok(result.state.publicPolicy.history.length >= 4);
  assert.ok(result.state.resilience.history.length >= 3);
  assert.ok(result.state.latest.credit.financialStress >= 0);
  assert.ok(result.state.latest.socialProtection.healthBudgetPressure >= 0);
  assert.ok(result.state.latest.fiscalRisk.overallRisk >= 0);
  assert.ok(result.state.latest.publicPolicy.opinion.approval >= 0);
  assert.ok(result.state.latest.resilience.systemicRisk >= 0);
  assert.equal(validateNationalState(result.state), true);
});

test('housing, transport and governance policies create auditable causal changes', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'extended-systems' });
  const result = advanceNationalState(state, endOf(2026, 4), {
    includeCurrent: true,
    periods: {
      '2026-02': {
        housingDemandShock: 0.45,
        housingPolicy: { constructionCostPerUnit: 80_000 },
        transportPolicy: { congestionPrice: 0.2, maintenancePriority: 0.9 },
        governance: { transparencyInvestment: 2_000_000, digitalInvestment: 2_000_000, publicLedgerCoverage: 0.9 }
      },
      '2026-03': {
        housingDemandShock: 0.35,
        transportPolicy: { logisticsSubsidy: 0.08 },
        governance: { corruptionShock: 0.4, complaints: 600 }
      }
    }
  });
  assert.equal(result.periods.length, 4);
  assert.ok(result.state.housing.history.length >= 3);
  assert.ok(result.state.transport.history.length >= 3);
  assert.ok(result.state.governance.history.length >= 4);
  assert.ok(result.state.latest.housing.medianRent >= 0);
  assert.ok(result.state.latest.transport.logisticsCostIndex >= 0);
  assert.ok(result.state.latest.governance.targetProgress.educationQuality >= 0);
  assert.equal(validateNationalState(result.state), true);
});

test('supports offline catch-up and idempotent same-period replay', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'catch-up' });
  const target = endOf(2026, 5);
  const first = advanceNationalState(state, target, { includeCurrent: true });
  assert.equal(first.periods.length, 5);
  const replay = advanceNationalState(first.state, target, { includeCurrent: true });
  assert.equal(replay.periods.length, 0);
  assert.equal(replay.replayed, true);
  assert.deepEqual(nationalSummary(replay.state), nationalSummary(first.state));
});

test('uses the authoritative clock sample, leaves paused time untouched and rejects rollback', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'clock-contract' });
  const paused = advanceNationalState(state, {
    worldMs: endOf(2026, 2), periodKey: '2026-02', paused: true, revision: 4
  });
  assert.equal(paused.paused, true);
  assert.equal(paused.periods.length, 0);
  assert.deepEqual(nationalSummary(paused.state), nationalSummary(state));
  assert.throws(() => advanceNationalState(state, {
    worldMs: state.lastWorldMs - 1, periodKey: '2025-12', paused: false, revision: 5
  }), /rollback/);
  assert.throws(() => advanceNationalState(state, {
    worldMs: endOf(2026, 2), periodKey: '2026-01', paused: false, revision: 5
  }), /periodKey does not match/);
  assert.equal(state.lastPeriodKey, '2026-01');
});

test('rejects stale clock revisions after a paused authoritative sample', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'clock-revision' });
  const paused = advanceNationalState(state, {
    worldMs: endOf(2026, 1), periodKey: '2026-01', paused: true, rate: 0, revision: 9
  });
  assert.equal(paused.state.lastPeriodKey, state.lastPeriodKey);
  assert.equal(paused.state.lastWorldMs, state.lastWorldMs);
  assert.equal(paused.state.lastClockRevision, 9);
  assert.throws(() => advanceNationalState(paused.state, {
    worldMs: endOf(2026, 1), periodKey: '2026-01', paused: false, rate: 50, revision: 8
  }), /stale world clock revision/);
});

test('schedules approved 296-district states one month per dispatch and records input assembly batches', () => {
  const districts = APPROVED_TERRITORY_ROWS.filter(row => row.tier === 'district');
  const districtBaseline = Object.fromEntries(districts.map((row, index) => {
    const population = 1_000 + (index % 37);
    return [row.id, {
      population, housingUnits: Math.round(population / 2.7), jobs: Math.round(population * 0.5),
      employed: Math.round(population * 0.45), medianRent: 450 + (index % 100)
    }];
  }));
  const state = createNationalState({
    startPeriod: '2026-01', seed: 'district-dispatch', territoryMode: 'approved-district', districtBaseline
  });
  const result = advanceNationalState(state, {
    worldMs: endOf(2026, 4), periodKey: '2026-04', paused: false, revision: 2
  }, { maxPeriods: 12, inputAssemblyBatchSize: 64 });
  assert.equal(result.periods.length, 1);
  assert.equal(result.limited, true);
  assert.equal(result.state.lastPeriodKey, '2026-01');
  assert.equal(result.periods[0].regionsProcessed, 296);
  assert.equal(result.periods[0].inputAssemblyBatchSize, 64);
  assert.equal(result.periods[0].inputAssemblyBatchCount, 5);
  assert.equal(Object.keys(result.state.households.districts ?? {}).length, 296);
  assert.equal(result.state.latest.households.districts?.length, 296);
});

test('forwards SHARK fiscal receipts through the monthly national boundary', () => {
  const start = Date.UTC(2026, 0, 1) - 8 * 60 * 60 * 1000;
  const policyVersion = 'shark-policy-r1';
  const treasuryPartyId = 'national-treasury';
  const state = createNationalState({
    worldMs: start, startPeriod: '2026-01', seed: 'national-fiscal-receipt', policyVersion, treasuryPartyId
  });
  const result = advanceNationalState(state, {
    worldMs: endOf(2026, 1), periodKey: '2026-01', paused: false, revision: 1
  }, {
    includeCurrent: true, policyVersion, treasuryPartyId,
    aggregateFiscalReceipts: [{
      version: 1, sourceRevision: 1, eventId: 'national-tax-1', requestId: 'national-request-1',
      worldMs: endOf(2026, 1), regionId: 'central', category: 'tax:payroll',
      payer: 'employer', payee: treasuryPartyId, amountMinor: 1_000,
      currency: '联邦币', status: 'settled'
    }]
  });
  assert.equal(result.state.fiscal.receipts['2026-01'].aggregateReceiptCount, 1);
  assert.equal(result.state.latest.fiscal.inputStatus, 'receipt-backed');
  assert.equal(result.state.latest.fiscal.policyVersion, policyVersion);
  assert.equal(result.state.fiscal.currency, '联邦币');
});

test('connects candidate GEO, LIFE freight and resource import inputs to food and environment', () => {
  const candidate = buildCandidateDistrictPopulationInput();
  const districtBaseline = Object.fromEntries(candidate.districts.map(row => [row.id, row]));
  const districtIds = candidate.districts.map(row => row.id);
  const geoInput = {
    schema: 'xile-geo-resource/1', version: 1, geoVersion: 'XL-GEO-1.0-rc1',
    sourceRevision: 'national-geo-candidate-r1', eventId: 'national-geo-1',
    worldMs: Date.UTC(2026, 0, 1), status: 'candidate',
    units: {
      area: 'km2', waterStock: 'm3', fuelStock: 'tonne', mineralStock: 'tonne',
      energyCapacity: 'energy-unit/month', stock: 'tonne', yield: 'tonne/ha/year'
    },
    districts: Object.fromEntries(districtIds.map(id => [id, {
      resource: 'water', crop: 'rice', agricultureAreaKm2: 4, yieldTonnesPerHaYear: 3.8
    }])),
    quantities: {
      waterStockM3: 1_000_000, waterRenewalM3PerMonth: 1_000,
      fuelStockTonnes: 10_000, fuelRenewalTonnesPerMonth: 10,
      mineralStockTonnes: 20_000, mineralRenewalTonnesPerMonth: 20,
      landKm2: 10_000, protectedLandKm2: 1_000,
      renewableCapacityPerMonth: 100, fossilCapacityPerMonth: 200,
      nuclearCapacityPerMonth: 0, storageCapacityPerMonth: 40
    }
  };
  const freightFor = worldMs => ({
    schema: 'xile-life-freight/1', version: 1,
    sourceRevision: 'national-life-freight-candidate-r1',
    eventId: `national-life-${worldMs}`, worldMs, status: 'candidate',
    units: { capacity: 'tonne/month', distance: 'km', cost: 'index-points/100 per tonne-km' },
    regions: Object.fromEntries(districtIds.map(id => [id, {
      capacityTonnesPerMonth: 1_000, routeKm: 10, logisticsCostIndex: 100
    }]))
  });
  const state = createNationalState({
    worldMs: Date.UTC(2026, 0, 1) - 8 * 60 * 60 * 1000,
    startPeriod: '2026-01', territoryMode: 'approved-district', districtBaseline, geoInput,
    seed: 'national-supply-input'
  });
  const firstDistrict = districtIds[0];
  const january = advanceNationalState(state, {
    worldMs: endOf(2026, 1), periodKey: '2026-01', paused: false, revision: 1
  }, {
    maxPeriods: 1, lifeTransport: freightFor(endOf(2026, 1)),
    resourceImports: { eventId: 'national-fuel-import-jan', fuelTonnes: 100, mineralTonnes: 50 }
  });
  const february = advanceNationalState(january.state, {
    worldMs: endOf(2026, 2), periodKey: '2026-02', paused: false, revision: 2
  }, {
    maxPeriods: 1, lifeTransport: freightFor(endOf(2026, 2)),
    resourceImports: { eventId: 'national-fuel-import-feb', fuelTonnes: 100, mineralTonnes: 50 }
  });
  assert.equal(february.state.environment.inputSources.geo.status, 'candidate');
  assert.equal(february.state.food.inputSources.geo.status, 'candidate');
  assert.equal(february.state.environment.resources.lastFlows.periodKey, '2026-02');
  assert.ok(february.state.environment.resources.lastFlows.fuelImports > 0);
  assert.ok(february.state.food.regions[firstDistrict].last.transportedTonnes > 0);
  assert.equal(february.state.food.currency, '联邦币');
  assert.equal(february.state.fiscal.currency, '联邦币');
});

test('round-trips integrity-checked national checkpoints', () => {
  const initial = createNationalState({ startPeriod: '2026-01', seed: 'checkpoint' });
  const advanced = advanceNationalState(initial, {
    worldMs: endOf(2026, 1), periodKey: '2026-01', paused: false, revision: 1
  }, { includeCurrent: true });
  const serialized = JSON.stringify(createNationalCheckpoint(advanced.state));
  const restored = restoreNationalCheckpoint(JSON.parse(serialized));
  assert.deepEqual(nationalSummary(restored), nationalSummary(advanced.state));
  const corrupted = JSON.parse(serialized);
  const corruptedState = JSON.parse(corrupted.stateJson);
  corruptedState.latest.population.total += 1;
  corrupted.stateJson = JSON.stringify(corruptedState);
  assert.throws(() => restoreNationalCheckpoint(corrupted), /hash mismatch/);
});

test('reports the candidate nationwide urban/rural split and district closure', () => {
  const candidate = buildCandidateDistrictPopulationInput();
  const districtBaseline = Object.fromEntries(candidate.districts.map(row => [row.id, row]));
  const state = createNationalState({
    startPeriod: '2026-01', seed: 'urban-rural', territoryMode: 'approved-district', districtBaseline
  });
  const population = state.latest.population;
  assert.equal(population.total, 25_000_000);
  assert.equal(population.baselineStatus, 'candidate');
  assert.equal(population.total, population.urban + population.rural);
  assert.equal(population.regions.length, 296);
  assert.equal(population.regions.reduce((total, row) => total + row.urban, 0), population.urban);
  assert.equal(population.regions.reduce((total, row) => total + row.rural, 0), population.rural);
  assert.equal(population.territories.length, 76);
  assert.ok(population.territories.every(row => row.baselineStatus === 'candidate'));
  const capital = population.territories.find(row => row.id === 'YD-XL-XLC');
  assert.equal(capital.population, 3_000_000);
  assert.equal(capital.urban, 2_700_000);
  assert.equal(capital.rural, 300_000);
  assert.equal(state.latest.development.urbanisation, 0.77156516);
  assert.equal(nationalSummary(state).urban, population.urban);
  const invalid = structuredClone(state);
  invalid.latest.population.urban += 1;
  assert.throws(() => validateNationalState(invalid), /does not close/);
});

test('upgrades an additive snapshot from an earlier macro revision', () => {
  const current = createNationalState({ startPeriod: '2026-01', seed: 'upgrade-test' });
  const legacy = structuredClone(current);
  for (const key of ['environment', 'publicSafety', 'food', 'households', 'housing', 'transport', 'governance', 'socialProtection', 'credit', 'fiscalRisk', 'publicPolicy', 'resilience']) delete legacy[key];
  legacy.latest = { ...legacy.latest };
  const upgraded = upgradeNationalState(legacy);
  assert.equal(validateNationalState(upgraded), true);
  assert.equal(upgraded.lastPeriodKey, current.lastPeriodKey);
  assert.equal(upgraded.latest.population.total, current.latest.population.total);
});
