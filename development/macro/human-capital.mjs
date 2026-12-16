/**
 * Deterministic education, health, research and human-capital simulation.
 *
 * This module models statistical cohorts only. It never stores player or
 * real-person information. A caller supplies fictional aggregate counts and
 * fiscal allocations for each world period.
 */

export const HUMAN_CAPITAL_SCHEMA = 'xile-human-capital/1';
export const PERIOD_KINDS = Object.freeze({ month: 1, quarter: 3, year: 12 });
const EPSILON = 1e-9;
const finite = value => Number.isFinite(value);
const nonNegative = value => finite(value) && value >= 0;
const integer = value => Number.isSafeInteger(value) && value >= 0;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const round = value => Math.round(value);
const ratio = (numerator, denominator) => denominator > 0 ? numerator / denominator : 0;
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

function requireFinite(value, name) {
  if (!finite(value)) throw new TypeError(`${name} must be finite`);
  return value;
}
function requireNonNegative(value, name) {
  if (!nonNegative(value)) throw new RangeError(`${name} must be non-negative`);
  return value;
}
function requireInteger(value, name) {
  if (!integer(value)) throw new RangeError(`${name} must be a non-negative integer`);
  return value;
}
function clone(value) {
  return structuredClone(value);
}

/** Parse YYYY-MM, YYYY-Qn or YYYY period keys into a monotone month index. */
export function parsePeriodKey(key) {
  if (typeof key !== 'string') throw new TypeError('periodKey must be a string');
  let match = /^(\d{4,})-(0[1-9]|1[0-2])$/.exec(key);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    return { key, kind: 'month', months: 1, index: year * 12 + month - 1 };
  }
  match = /^(\d{4,})-Q([1-4])$/.exec(key);
  if (match) {
    const year = Number(match[1]);
    const quarter = Number(match[2]);
    return { key, kind: 'quarter', months: 3, index: year * 12 + (quarter - 1) * 3 };
  }
  match = /^(\d{4,})$/.exec(key);
  if (match) {
    const year = Number(match[1]);
    return { key, kind: 'year', months: 12, index: year * 12 };
  }
  throw new RangeError('periodKey must be YYYY-MM, YYYY-Qn, or YYYY');
}

function normalizePopulation(input = {}) {
  const defaults = {
    children: 0,
    primaryAge: 0,
    secondaryAge: 0,
    tertiaryAge: 0,
    workingAge: 0,
    olderAdults: 0,
    total: 0,
    lifeExpectancy: 75
  };
  const population = { ...defaults, ...input };
  for (const [key, value] of Object.entries(population)) {
    if (key === 'lifeExpectancy') requireFinite(value, `population.${key}`);
    else requireNonNegative(value, `population.${key}`);
  }
  if (!integer(population.total)) population.total = round(population.total);
  if (population.total <= 0) {
    population.total = round(population.children + population.workingAge + population.olderAdults);
  }
  const ageSum = population.children + population.workingAge + population.olderAdults;
  if (ageSum > population.total + EPSILON) throw new RangeError('population age groups exceed total');
  return population;
}

function normalizeFiscal(input = {}) {
  const fiscal = {
    education: 0,
    health: 0,
    research: 0,
    socialProtection: 0,
    infrastructure: 0,
    ...input
  };
  for (const [key, value] of Object.entries(fiscal)) requireNonNegative(value, `fiscal.${key}`);
  return fiscal;
}

function normalizeLabor(input = {}, population) {
  const labor = {
    laborDemand: population.workingAge * 0.65,
    averageSkillDemand: 0.5,
    employed: 0,
    unemployed: 0,
    ...input
  };
  for (const [key, value] of Object.entries(labor)) requireNonNegative(value, `labor.${key}`);
  labor.averageSkillDemand = clamp(labor.averageSkillDemand, 0, 1);
  return labor;
}

function normalizeFacilities(input = {}) {
  const facilities = {
    schools: { primary: 1, secondary: 1, tertiary: 1, ...(input.schools || {}) },
    teachers: { primary: 1, secondary: 1, tertiary: 1, ...(input.teachers || {}) },
    hospitals: 1,
    beds: 1,
    clinicians: 1,
    researchInstitutes: 1,
    ...input
  };
  for (const level of ['primary', 'secondary', 'tertiary']) {
    requireNonNegative(facilities.schools[level], `facilities.schools.${level}`);
    requireNonNegative(facilities.teachers[level], `facilities.teachers.${level}`);
  }
  for (const key of ['hospitals', 'beds', 'clinicians', 'researchInstitutes']) {
    requireNonNegative(facilities[key], `facilities.${key}`);
  }
  return facilities;
}

function defaultEducation(population, facilities) {
  return {
    enrollment: { primary: 0, secondary: 0, tertiary: 0 },
    capacity: {
      primary: Math.max(1, facilities.teachers.primary * 25),
      secondary: Math.max(1, facilities.teachers.secondary * 22),
      tertiary: Math.max(1, facilities.teachers.tertiary * 18)
    },
    graduates: { primary: 0, secondary: 0, tertiary: 0 },
    attainment: { basic: 0, skilled: 0, advanced: 0 },
    averageYears: 0,
    dropoutRate: 0.08,
    enrollmentRate: { primary: 0.88, secondary: 0.72, tertiary: 0.24 },
    studentMonths: { primary: 0, secondary: 0, tertiary: 0 }
  };
}

function defaultHealth(population, facilities) {
  return {
    index: 0.72,
    lifeExpectancy: population.lifeExpectancy,
    demand: 0,
    treated: 0,
    untreated: 0,
    utilization: 0,
    capacity: Math.max(0, facilities.beds * 12 + facilities.clinicians * 8),
    preventionCoverage: 0.45,
    shock: null,
    events: []
  };
}

function defaultResearch(facilities) {
  return {
    researchers: 0,
    projects: 0,
    completedProjects: 0,
    innovations: 0,
    technologyLevel: 0,
    adoption: 0,
    productivityMultiplier: 1,
    institutes: facilities.researchInstitutes
  };
}

function defaultEmployment(population) {
  return {
    employed: 0,
    unemployed: Math.max(0, population.workingAge),
    laborForce: Math.max(0, population.workingAge),
    participationRate: population.workingAge > 0 ? 1 : 0,
    employmentRate: 0,
    averageSkill: 0,
    training: 0
  };
}

function assertState(state) {
  if (!state || state.schema !== HUMAN_CAPITAL_SCHEMA) throw new TypeError('invalid human-capital state');
  const parsed = parsePeriodKey(state.periodKey);
  if (parsed.index !== state.periodIndex) throw new RangeError('period index mismatch');
  if (!integer(state.revision) || state.revision < 1) throw new RangeError('invalid revision');
  for (const key of ['children', 'primaryAge', 'secondaryAge', 'tertiaryAge', 'workingAge', 'olderAdults', 'total']) {
    requireNonNegative(state.population[key], `population.${key}`);
  }
  for (const level of ['primary', 'secondary', 'tertiary']) {
    requireNonNegative(state.education.enrollment[level], `education.enrollment.${level}`);
    requireNonNegative(state.education.capacity[level], `education.capacity.${level}`);
  }
  for (const key of ['index', 'utilization', 'preventionCoverage']) {
    if (!finite(state.health[key])) throw new RangeError(`invalid health.${key}`);
  }
  if (state.health.index < 0 || state.health.index > 1 || state.health.utilization < 0 || state.health.utilization > 1) {
    throw new RangeError('health ratios out of range');
  }
  return true;
}

/** Create a fictional aggregate baseline. */
export function createHumanCapitalState(options = {}) {
  const population = normalizePopulation(options.population || {
    children: 25000, primaryAge: 14000, secondaryAge: 11000, tertiaryAge: 9000,
    workingAge: 52000, olderAdults: 14000, total: 91000, lifeExpectancy: 75
  });
  const fiscal = normalizeFiscal(options.fiscal);
  const labor = normalizeLabor(options.labor, population);
  const facilities = normalizeFacilities(options.facilities);
  const period = parsePeriodKey(options.startPeriod || '2080-01');
  const education = defaultEducation(population, facilities);
  education.enrollment = {
    primary: round(population.primaryAge * education.enrollmentRate.primary),
    secondary: round(population.secondaryAge * education.enrollmentRate.secondary),
    tertiary: round(population.tertiaryAge * education.enrollmentRate.tertiary)
  };
  education.attainment = {
    basic: round(population.workingAge * 0.46),
    skilled: round(population.workingAge * 0.40),
    advanced: round(population.workingAge * 0.14)
  };
  const state = {
    schema: HUMAN_CAPITAL_SCHEMA,
    revision: 1,
    periodKey: period.key,
    periodIndex: period.index,
    population,
    fiscal,
    facilities,
    education,
    health: defaultHealth(population, facilities),
    research: defaultResearch(facilities),
    employment: defaultEmployment(population),
    receipts: {},
    events: []
  };
  // Establish an initial, conservative employment snapshot.
  state.employment.employed = round(clamp(labor.employed || population.workingAge * 0.60, 0, population.workingAge));
  state.employment.unemployed = Math.max(0, round(population.workingAge - state.employment.employed));
  state.employment.employmentRate = ratio(state.employment.employed, population.workingAge);
  state.employment.averageSkill = ratio(education.skilled + education.advanced * 1.5, population.workingAge);
  assertState(state);
  return state;
}

function normalizeShock(shock) {
  if (shock == null) return null;
  if (typeof shock !== 'object') throw new TypeError('health shock must be an object');
  const severity = clamp(requireFinite(shock.severity, 'health shock severity'), 0, 1);
  const demandMultiplier = shock.demandMultiplier == null ? 1 + severity * 1.8 : requireFinite(shock.demandMultiplier, 'health shock demandMultiplier');
  const capacityMultiplier = shock.capacityMultiplier == null ? 1 - severity * 0.15 : requireFinite(shock.capacityMultiplier, 'health shock capacityMultiplier');
  return {
    id: String(shock.id || 'public-health-event'),
    severity,
    demandMultiplier: Math.max(0, demandMultiplier),
    capacityMultiplier: clamp(capacityMultiplier, 0, 1.5),
    monthsRemaining: Math.max(0, Math.floor(shock.monthsRemaining == null ? 1 : shock.monthsRemaining)),
    label: String(shock.label || '公共卫生事件')
  };
}

function applyEducation(previous, population, fiscal, facilities, months) {
  const education = clone(previous.education);
  const spendPerStudent = fiscal.education / Math.max(1, education.enrollment.primary + education.enrollment.secondary + education.enrollment.tertiary);
  const fundingFactor = clamp(1 + Math.log1p(spendPerStudent) * 0.018, 0.9, 1.3);
  for (const level of ['primary', 'secondary', 'tertiary']) {
    const teacherCapacity = facilities.teachers[level] * (level === 'primary' ? 25 : level === 'secondary' ? 22 : 18);
    const capitalBoost = fiscal.education > 0 ? Math.sqrt(fiscal.education) * (level === 'tertiary' ? 0.9 : 1.2) : 0;
    education.capacity[level] = Math.max(1, round((teacherCapacity + capitalBoost) * fundingFactor));
  }
  const ageByLevel = { primary: population.primaryAge, secondary: population.secondaryAge, tertiary: population.tertiaryAge };
  const baseRates = { primary: 0.88, secondary: 0.72, tertiary: 0.24 };
  const graduationRates = { primary: 0.018, secondary: 0.022, tertiary: 0.055 };
  const graduates = {};
  for (const level of ['primary', 'secondary', 'tertiary']) {
    education.enrollmentRate[level] = clamp(baseRates[level] * (0.92 + fundingFactor * 0.10), 0, 1);
    const target = ageByLevel[level] * education.enrollmentRate[level];
    const entrants = Math.max(0, Math.min(education.capacity[level] - education.enrollment[level], round(target - education.enrollment[level])));
    const completion = clamp(graduationRates[level] * months / 1, 0, 0.35);
    const graduated = Math.min(education.enrollment[level], round(education.enrollment[level] * completion * (1 - education.dropoutRate)));
    graduates[level] = graduated;
    education.enrollment[level] = clamp(education.enrollment[level] + entrants - graduated, 0, education.capacity[level]);
    education.studentMonths[level] += education.enrollment[level] * months;
  }
  education.graduates = graduates;
  // Graduates increase attainment. This is an aggregate stock, preserving total workforce.
  const skilledGain = graduates.secondary * 0.72 + graduates.tertiary * 0.42;
  const advancedGain = graduates.tertiary * 0.58;
  const basicLoss = Math.min(education.attainment.basic, skilledGain);
  education.attainment.basic = Math.max(0, education.attainment.basic - basicLoss);
  education.attainment.skilled += basicLoss + skilledGain * 0.08 - advancedGain * 0.42;
  education.attainment.advanced += advancedGain;
  education.averageYears = clamp(
    (education.attainment.basic * 7 + education.attainment.skilled * 11 + education.attainment.advanced * 15) /
      Math.max(1, population.workingAge), 0, 30
  );
  return education;
}

function applyHealth(previous, population, fiscal, facilities, shock, months) {
  const health = clone(previous.health);
  const baseDemand = population.total * 0.018 * months;
  const activeShock = shock || (health.shock && health.shock.monthsRemaining > 0 ? health.shock : null);
  const demandMultiplier = activeShock?.demandMultiplier || 1;
  const capacityMultiplier = activeShock?.capacityMultiplier || 1;
  const prevention = clamp(0.45 + Math.log1p(fiscal.health) * 0.015 + fiscal.socialProtection * 0.00001, 0, 0.98);
  const capacity = Math.max(0, (facilities.beds * 12 + facilities.clinicians * 8) * months * capacityMultiplier);
  const demand = baseDemand * demandMultiplier * (1 - prevention * 0.15);
  const treated = Math.min(demand, capacity);
  const untreated = Math.max(0, demand - treated);
  const utilization = ratio(treated, capacity);
  const serviceAccess = ratio(treated, Math.max(1, demand));
  const spendEffect = clamp(Math.log1p(fiscal.health) * 0.0035, 0, 0.08);
  const shockPenalty = (activeShock?.severity || 0) * 0.04;
  health.capacity = capacity;
  health.demand = demand;
  health.treated = treated;
  health.untreated = untreated;
  health.utilization = clamp(utilization, 0, 1);
  health.preventionCoverage = prevention;
  health.index = clamp(health.index + (serviceAccess - 0.78) * 0.018 + spendEffect - shockPenalty, 0, 1);
  health.lifeExpectancy = clamp(population.lifeExpectancy + (health.index - 0.65) * 8, 40, 110);
  health.shock = activeShock ? {
    ...activeShock,
    monthsRemaining: Math.max(0, activeShock.monthsRemaining - months)
  } : null;
  if (activeShock) health.events = [...health.events, {
    id: activeShock.id, label: activeShock.label, severity: activeShock.severity,
    periodMonths: months, demand, treated, untreated
  }].slice(-24);
  return health;
}

function applyResearch(previous, education, fiscal, facilities, months) {
  const research = clone(previous.research);
  const tertiaryGraduates = education.graduates.tertiary || 0;
  const researcherPipeline = tertiaryGraduates * 0.08 + fiscal.research * 0.0015;
  research.researchers = Math.max(0, research.researchers + researcherPipeline - research.researchers * 0.004 * months);
  research.institutes = facilities.researchInstitutes;
  const funding = Math.log1p(fiscal.research) / 10;
  research.projects = Math.max(0, round(research.researchers * (0.11 + funding) * months));
  const completed = Math.min(research.projects, Math.max(0, round(research.projects * (0.06 + funding * 0.2))));
  research.completedProjects = completed;
  research.innovations = Math.max(0, round(completed * clamp(0.55 + funding, 0, 2)));
  research.technologyLevel = clamp(research.technologyLevel + research.innovations * 0.0018, 0, 100);
  research.adoption = clamp(research.adoption + (research.technologyLevel / 100 - research.adoption) * 0.04 * months, 0, 1);
  research.productivityMultiplier = 1 + research.technologyLevel * 0.0035 * research.adoption;
  return research;
}

function applyEmployment(previous, population, education, research, labor, months) {
  const employment = clone(previous.employment);
  const laborForce = clamp(population.workingAge * (0.55 + education.averageYears / 1000), 0, population.workingAge);
  const demand = Math.max(0, labor.laborDemand * (1 + (research.productivityMultiplier - 1) * 0.35));
  const skillSupply = education.attainment.skilled + education.attainment.advanced;
  const averageSkill = clamp(ratio(skillSupply, Math.max(1, population.workingAge)), 0, 1);
  const mismatch = Math.abs(averageSkill - labor.averageSkillDemand);
  const matchFactor = clamp(1 - mismatch * 0.55, 0.4, 1);
  const employed = clamp(Math.min(laborForce, demand * matchFactor), 0, laborForce);
  const training = clamp(fiscalSafeTraining(labor) * months, 0, laborForce - employed);
  employment.laborForce = laborForce;
  employment.employed = round(employed);
  employment.unemployed = Math.max(0, round(laborForce - employed));
  employment.participationRate = ratio(laborForce, population.workingAge);
  employment.employmentRate = ratio(employed, laborForce);
  employment.averageSkill = averageSkill;
  employment.training = round(training);
  return employment;
}
function fiscalSafeTraining(labor) {
  return nonNegative(labor.trainingCapacity) ? labor.trainingCapacity * 0.01 : 0;
}

/**
 * Advance one aggregate period. Repeating a periodKey is idempotent. Inputs
 * are snapshots from the population, economy and fiscal subsystems.
 */
export function advanceHumanCapital(state, input = {}) {
  assertState(state);
  const period = parsePeriodKey(input.periodKey);
  if (period.index < state.periodIndex) throw new RangeError('periodKey precedes state');
  if (period.index === state.periodIndex) {
    if (state.periodKey !== period.key) throw new RangeError('period key conflicts with current period');
    return clone(state);
  }
  const months = period.index - state.periodIndex;
  if (months < 1 || months > 120) throw new RangeError('period gap must be 1 to 120 months');
  const population = normalizePopulation(input.population || state.population);
  const fiscal = normalizeFiscal(input.fiscal || state.fiscal);
  const labor = normalizeLabor(input.labor || {}, population);
  const facilities = normalizeFacilities(input.facilities || state.facilities);
  const shock = normalizeShock(input.healthShock);
  const education = applyEducation(state, population, fiscal, facilities, months);
  const health = applyHealth(state, population, fiscal, facilities, shock, months);
  const research = applyResearch(state, education, fiscal, facilities, months);
  // Employment needs the training field but no hidden clock or random source.
  const employment = applyEmployment(state, population, education, research, labor, months);
  const next = {
    ...clone(state),
    revision: state.revision + 1,
    periodKey: period.key,
    periodIndex: period.index,
    population,
    fiscal,
    facilities,
    education,
    health,
    research,
    employment,
    receipts: { ...state.receipts, [period.key]: state.revision + 1 },
    events: [...state.events, {
      type: 'human-capital-period', periodKey: period.key, months,
      educationSpending: fiscal.education, healthSpending: fiscal.health,
      researchSpending: fiscal.research, healthShock: health.shock?.id || null
    }].slice(-120)
  };
  // Cross-system integrity checks prevent an impossible aggregate state.
  if (next.employment.employed + next.employment.unemployed > population.workingAge + 1) {
    throw new RangeError('employment exceeds working-age population');
  }
  if (next.education.enrollment.primary > next.education.capacity.primary + EPSILON ||
      next.education.enrollment.secondary > next.education.capacity.secondary + EPSILON ||
      next.education.enrollment.tertiary > next.education.capacity.tertiary + EPSILON) {
    throw new RangeError('enrollment exceeds education capacity');
  }
  assertState(next);
  return next;
}

export function validateHumanCapitalState(state) {
  try { return assertState(state); } catch { return false; }
}

export function summarizeHumanCapital(state) {
  assertState(state);
  return Object.freeze({
    schema: state.schema,
    revision: state.revision,
    periodKey: state.periodKey,
    population: state.population.total,
    enrollment: { ...state.education.enrollment },
    graduates: { ...state.education.graduates },
    averageYears: state.education.averageYears,
    healthIndex: state.health.index,
    healthcareUtilization: state.health.utilization,
    untreatedDemand: state.health.untreated,
    researchers: state.research.researchers,
    innovations: state.research.innovations,
    technologyLevel: state.research.technologyLevel,
    employmentRate: state.employment.employmentRate
  });
}
