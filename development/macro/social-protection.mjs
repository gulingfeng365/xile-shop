/**
 * Deterministic aggregate social protection and public-health pressure model.
 *
 * This module operates on fictional aggregate cohorts. It records formal
 * currency flows and benefit obligations without creating resident identities
 * or shadow money accounts. A period receipt makes retries idempotent.
 */

export const SOCIAL_PROTECTION_SCHEMA = 'xile-macro/social-protection/1';
export const SOCIAL_PROTECTION_VERSION = 1;

const MAX_HISTORY = 240;
const clone = value => structuredClone(value);
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const nonNegative = (value, fallback = 0) => Math.max(0, finite(value, fallback));
const clamp = (value, low, high) => Math.max(low, Math.min(high, finite(value, low)));
const round = (value, places = 4) => {
  const factor = 10 ** places;
  return Math.round((finite(value) + Number.EPSILON) * factor) / factor;
};
const integer = (value, fallback = 0) => Number.isSafeInteger(value) ? value : fallback;
const sum = values => values.reduce((total, value) => total + nonNegative(value), 0);
const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

function requirePeriod(periodKey) {
  if (typeof periodKey !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(periodKey)) {
    throw new TypeError('periodKey must be YYYY-MM');
  }
  return periodKey;
}

function stable(value) {
  if (value === undefined) return 'undefined';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
}

export function stableHash(value) {
  let hash = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(stable(value))) {
    hash ^= BigInt(byte);
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, '0');
}

const DEFAULT_POLICY = Object.freeze({
  pensionReplacementRate: 0.45,
  pensionCoverage: 0.92,
  unemploymentCoverage: 0.72,
  disabilityCoverage: 0.78,
  hardshipCoverage: 0.64,
  pensionContributionRate: 0.12,
  unemploymentBenefitRate: 0.55,
  disabilityBenefitRate: 0.48,
  hardshipBenefitRate: 0.32,
  administrativeCostRate: 0.025,
  povertyLineMultiple: 0.60,
  retirementAge: 65
});

function normalisePolicy(policy = {}) {
  const source = policy && typeof policy === 'object' && !Array.isArray(policy) ? policy : {};
  return {
    pensionReplacementRate: clamp(nonNegative(source.pensionReplacementRate, DEFAULT_POLICY.pensionReplacementRate), 0, 1),
    pensionCoverage: clamp(nonNegative(source.pensionCoverage, DEFAULT_POLICY.pensionCoverage), 0, 1),
    unemploymentCoverage: clamp(nonNegative(source.unemploymentCoverage, DEFAULT_POLICY.unemploymentCoverage), 0, 1),
    disabilityCoverage: clamp(nonNegative(source.disabilityCoverage, DEFAULT_POLICY.disabilityCoverage), 0, 1),
    hardshipCoverage: clamp(nonNegative(source.hardshipCoverage, DEFAULT_POLICY.hardshipCoverage), 0, 1),
    pensionContributionRate: clamp(nonNegative(source.pensionContributionRate, DEFAULT_POLICY.pensionContributionRate), 0, 1),
    unemploymentBenefitRate: clamp(nonNegative(source.unemploymentBenefitRate, DEFAULT_POLICY.unemploymentBenefitRate), 0, 1),
    disabilityBenefitRate: clamp(nonNegative(source.disabilityBenefitRate, DEFAULT_POLICY.disabilityBenefitRate), 0, 1),
    hardshipBenefitRate: clamp(nonNegative(source.hardshipBenefitRate, DEFAULT_POLICY.hardshipBenefitRate), 0, 1),
    administrativeCostRate: clamp(nonNegative(source.administrativeCostRate, DEFAULT_POLICY.administrativeCostRate), 0, 0.2),
    povertyLineMultiple: clamp(nonNegative(source.povertyLineMultiple, DEFAULT_POLICY.povertyLineMultiple), 0.1, 2),
    retirementAge: clamp(integer(source.retirementAge, DEFAULT_POLICY.retirementAge), 40, 90)
  };
}

function normaliseCount(value, fallback = 0) {
  return Math.max(0, Math.round(nonNegative(value, fallback)));
}

function normaliseInput(input = {}, periodKey) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('social protection input must be an object');
  const population = normaliseCount(input.population);
  const laborForce = Math.min(population, normaliseCount(input.laborForce, population * 0.63));
  const employed = Math.min(laborForce, normaliseCount(input.employed, laborForce * 0.94));
  const unemployed = Math.min(Math.max(0, laborForce - employed), normaliseCount(input.unemployed, laborForce - employed));
  const retirees = Math.min(population, normaliseCount(input.retirees, population * 0.12));
  const disabled = Math.min(population, normaliseCount(input.disabled, population * 0.02));
  const hardshipHouseholds = normaliseCount(input.hardshipHouseholds, population * 0.01 / 2.7);
  const averageWage = nonNegative(input.averageWage, 12);
  const healthSpending = nonNegative(input.healthSpending);
  const publicSpending = nonNegative(input.publicSpending);
  const healthIndex = clamp(nonNegative(input.healthIndex, 0.72), 0, 1);
  const healthcareAccess = clamp(nonNegative(input.healthcareAccess, healthIndex), 0, 1);
  const lifeExpectancy = clamp(nonNegative(input.lifeExpectancy, 70 + healthIndex * 10), 40, 110);
  const policy = normalisePolicy(input.policy);
  return {
    periodKey, population, laborForce, employed, unemployed, retirees, disabled, hardshipHouseholds,
    averageWage, healthSpending, publicSpending, healthIndex, healthcareAccess, lifeExpectancy,
    fiscalTransfer: nonNegative(input.fiscalTransfer), contributionRate: clamp(nonNegative(input.contributionRate, policy.pensionContributionRate), 0, 1),
    pensionCoverage: clamp(nonNegative(input.pensionCoverage, policy.pensionCoverage), 0, 1),
    unemploymentCoverage: clamp(nonNegative(input.unemploymentCoverage, policy.unemploymentCoverage), 0, 1),
    disabilityCoverage: clamp(nonNegative(input.disabilityCoverage, policy.disabilityCoverage), 0, 1),
    hardshipCoverage: clamp(nonNegative(input.hardshipCoverage, policy.hardshipCoverage), 0, 1),
    policy,
    povertyLinePerPerson: nonNegative(input.povertyLinePerPerson, averageWage * policy.povertyLineMultiple),
    months: clamp(integer(input.months, 1), 1, 12)
  };
}

function defaultNational() {
  return {
    population: 0, laborForce: 0, employed: 0, unemployed: 0, retirees: 0, disabled: 0,
    hardshipHouseholds: 0, pensionRecipients: 0, unemploymentRecipients: 0,
    disabilityRecipients: 0, hardshipRecipients: 0, dependencyRatio: 0,
    pensionCoverage: 0, unemploymentCoverage: 0, disabilityCoverage: 0,
    hardshipCoverage: 0, pensionAdequacy: 0, povertyAlleviation: 0,
    lifeExpectancy: 75, healthIndex: 0, healthcareAccess: 0,
    healthExpenditure: 0, healthExpenditurePerCapita: 0, healthBudgetPressure: 0,
    contributions: 0, fiscalTransfer: 0, benefitPayments: 0, administrativeCost: 0,
    expenditure: 0, fundingGap: 0, netPosition: 0, averagePension: 0,
    averageUnemploymentBenefit: 0, averageDisabilityBenefit: 0, averageHardshipBenefit: 0
  };
}

function assertState(state) {
  if (!state || state.schema !== SOCIAL_PROTECTION_SCHEMA || state.version !== SOCIAL_PROTECTION_VERSION) throw new TypeError('invalid social protection schema');
  requirePeriod(state.periodKey);
  if (!Number.isSafeInteger(state.periodIndex) || state.periodIndex < 0) throw new TypeError('invalid social protection period index');
  if (!state.policy || !state.national || !state.history || !state.receipts || typeof state.receipts !== 'object') throw new TypeError('social protection state incomplete');
  for (const key of ['population', 'laborForce', 'employed', 'unemployed', 'retirees', 'disabled', 'hardshipHouseholds']) {
    if (!Number.isSafeInteger(state.national[key]) || state.national[key] < 0) throw new TypeError(`invalid social protection ${key}`);
  }
  if (state.national.employed > state.national.laborForce || state.national.unemployed > state.national.laborForce) throw new Error('social protection labour closure failed');
  for (const key of ['pensionCoverage', 'unemploymentCoverage', 'disabilityCoverage', 'hardshipCoverage', 'dependencyRatio', 'pensionAdequacy', 'povertyAlleviation', 'healthIndex', 'healthcareAccess', 'healthBudgetPressure']) {
    if (!Number.isFinite(state.national[key]) || state.national[key] < 0) throw new TypeError(`invalid social protection ratio ${key}`);
  }
  for (const key of ['contributions', 'fiscalTransfer', 'benefitPayments', 'administrativeCost', 'expenditure', 'fundingGap', 'healthExpenditure']) {
    if (!Number.isFinite(state.national[key]) || state.national[key] < 0) throw new TypeError(`invalid social protection flow ${key}`);
  }
  if (!Array.isArray(state.history) || state.history.length > MAX_HISTORY) throw new TypeError('invalid social protection history');
  return true;
}

export function validateSocialProtectionState(state) {
  return assertState(state);
}

export function createSocialProtectionState({ periodKey = '2026-01', currency = '联邦币', policy = {}, population = 0, retirees = 0, laborForce = 0, employed = 0 } = {}) {
  requirePeriod(periodKey);
  const normalPolicy = normalisePolicy(policy);
  const people = normaliseCount(population);
  const labor = Math.min(people, normaliseCount(laborForce, people * 0.63));
  const employedCount = Math.min(labor, normaliseCount(employed, labor * 0.94));
  const retired = Math.min(people, normaliseCount(retirees, people * 0.12));
  const state = {
    schema: SOCIAL_PROTECTION_SCHEMA, version: SOCIAL_PROTECTION_VERSION, periodKey, periodIndex: 0,
    currency: typeof currency === 'string' && currency ? currency : '联邦币', policy: normalPolicy,
    national: { ...defaultNational(), population: people, laborForce: labor, employed: employedCount,
      unemployed: Math.max(0, labor - employedCount), retirees: retired, lifeExpectancy: 75 },
    history: [], receipts: {}
  };
  assertState(state);
  return state;
}

function calculate(previous, input) {
  const policy = input.policy;
  const pensionRecipients = Math.min(input.retirees, Math.round(input.retirees * input.pensionCoverage));
  const unemploymentRecipients = Math.min(input.unemployed, Math.round(input.unemployed * input.unemploymentCoverage));
  const disabilityRecipients = Math.min(input.disabled, Math.round(input.disabled * input.disabilityCoverage));
  const hardshipRecipients = Math.min(input.hardshipHouseholds, Math.round(input.hardshipHouseholds * input.hardshipCoverage));
  const pension = input.averageWage * policy.pensionReplacementRate;
  const unemployment = input.averageWage * policy.unemploymentBenefitRate;
  const disability = input.averageWage * policy.disabilityBenefitRate;
  const hardship = input.povertyLinePerPerson * policy.hardshipBenefitRate;
  const pensionPayments = pensionRecipients * pension * input.months;
  const unemploymentPayments = unemploymentRecipients * unemployment * input.months;
  const disabilityPayments = disabilityRecipients * disability * input.months;
  const hardshipPayments = hardshipRecipients * hardship * input.months;
  const benefitPayments = sum([pensionPayments, unemploymentPayments, disabilityPayments, hardshipPayments]);
  const contributions = input.employed * input.averageWage * input.contributionRate * input.months;
  const administrativeCost = benefitPayments * policy.administrativeCostRate;
  const expenditure = benefitPayments + administrativeCost + input.healthSpending;
  const fundingGap = Math.max(0, expenditure - contributions - input.fiscalTransfer);
  const netPosition = contributions + input.fiscalTransfer - expenditure;
  const targetLife = clamp(input.lifeExpectancy + (input.healthcareAccess - 0.6) * 2, 40, 110);
  const lifeExpectancy = clamp(previous.lifeExpectancy * 0.985 + targetLife * 0.015, 40, 110);
  const povertyAlleviation = clamp((hardshipPayments + pensionPayments * 0.18 + unemploymentPayments * 0.12) / Math.max(1, (input.hardshipHouseholds + input.retirees * 0.35 + input.unemployed * 0.25) * input.povertyLinePerPerson * input.months), 0, 1);
  const publicSpending = Math.max(1, input.publicSpending);
  return {
    population: input.population, laborForce: input.laborForce, employed: input.employed,
    unemployed: input.unemployed, retirees: input.retirees, disabled: input.disabled,
    hardshipHouseholds: input.hardshipHouseholds, pensionRecipients, unemploymentRecipients,
    disabilityRecipients, hardshipRecipients,
    dependencyRatio: input.retirees / Math.max(1, input.laborForce),
    pensionCoverage: pensionRecipients / Math.max(1, input.retirees),
    unemploymentCoverage: unemploymentRecipients / Math.max(1, input.unemployed),
    disabilityCoverage: disabilityRecipients / Math.max(1, input.disabled),
    hardshipCoverage: hardshipRecipients / Math.max(1, input.hardshipHouseholds),
    pensionAdequacy: pension / Math.max(1, input.averageWage),
    povertyAlleviation, lifeExpectancy, healthIndex: input.healthIndex, healthcareAccess: input.healthcareAccess,
    healthExpenditure: input.healthSpending, healthExpenditurePerCapita: input.healthSpending / Math.max(1, input.population),
    healthBudgetPressure: input.healthSpending / publicSpending,
    contributions, fiscalTransfer: input.fiscalTransfer, benefitPayments, administrativeCost,
    expenditure, fundingGap, netPosition, averagePension: pension,
    averageUnemploymentBenefit: unemployment, averageDisabilityBenefit: disability,
    averageHardshipBenefit: hardship
  };
}

/** Advance one closed month or multi-month aggregate period. */
export function advanceSocialProtectionMonth(previous, periodKey, input = {}) {
  assertState(previous);
  requirePeriod(periodKey);
  const normalInput = normaliseInput(input, periodKey);
  const inputHash = stableHash(normalInput);
  const prior = previous.receipts[periodKey];
  if (prior) {
    if (prior.inputHash !== inputHash) throw new Error('social protection period input conflict');
    return { state: clone(previous), receipt: { ...prior, replayed: true }, replayed: true };
  }
  if (periodKey <= previous.periodKey) throw new RangeError('social protection period must move forward');
  const next = clone(previous);
  next.policy = normalInput.policy;
  const national = calculate(previous.national, normalInput);
  next.periodKey = periodKey;
  next.periodIndex += 1;
  next.national = national;
  next.history.push({ periodKey, periodIndex: next.periodIndex, national: clone(national) });
  next.history = next.history.slice(-MAX_HISTORY);
  const receipt = Object.freeze({
    schema: SOCIAL_PROTECTION_SCHEMA, periodKey, periodIndex: next.periodIndex, inputHash,
    outputHash: stableHash({ periodKey, national }), replayed: false,
    counts: { pensionRecipients: national.pensionRecipients, unemploymentRecipients: national.unemploymentRecipients, disabilityRecipients: national.disabilityRecipients, hardshipRecipients: national.hardshipRecipients },
    flows: { contributions: national.contributions, fiscalTransfer: national.fiscalTransfer, benefitPayments: national.benefitPayments, healthExpenditure: national.healthExpenditure, administrativeCost: national.administrativeCost, expenditure: national.expenditure, fundingGap: national.fundingGap }
  });
  next.receipts[periodKey] = receipt;
  assertState(next);
  return { state: next, receipt, replayed: false };
}

export function socialProtectionSummary(state) {
  assertState(state);
  return { schema: SOCIAL_PROTECTION_SCHEMA, version: SOCIAL_PROTECTION_VERSION, periodKey: state.periodKey, periodIndex: state.periodIndex, currency: state.currency, ...clone(state.national) };
}
