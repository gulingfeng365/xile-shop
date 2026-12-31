/**
 * Deterministic public policy and political-life aggregate simulator.
 *
 * This kernel models policy agendas, administrative and legislative throughput,
 * public consultation, aggregate opinion and lagged policy evaluation. It does
 * not create or mutate elections, ballots, party membership, referendum
 * results, signatures or political identity records.
 */

export const PUBLIC_POLICY_SCHEMA = 'xile-public-policy/1';
export const PUBLIC_POLICY_VERSION = 1;

const MAX_HISTORY = 240;
const MAX_SAFE = Number.MAX_SAFE_INTEGER;
const STAGES = Object.freeze(['proposed', 'consultation', 'legislative', 'enacted', 'implementation', 'evaluating', 'closed']);
const DOMAINS = Object.freeze(['economy', 'employment', 'education', 'health', 'housing', 'transport', 'environment', 'social', 'security', 'administration']);
const DEFAULT_INSTITUTIONS = Object.freeze({
  executiveCapacity: 0.62,
  legislativeThroughput: 0.52,
  consultationReach: 0.45,
  regulatoryCapacity: 0.56,
  transparency: 0.55,
  accountability: 0.58
});
const DEFAULT_OPINION = Object.freeze({
  approval: 0.58,
  serviceSatisfaction: 0.61,
  economicConfidence: 0.55,
  publicTrust: 0.58,
  participationRate: 0.32,
  polarization: 0.24,
  issueSupport: {}
});
const clone = value => structuredClone(value);
const finite = value => typeof value === 'number' && Number.isFinite(value);
const bounded = (value, low = 0, high = 1, fallback = low) => {
  const number = finite(value) ? value : fallback;
  return Math.max(low, Math.min(high, number));
};
const nonNegative = (value, fallback = 0) => finite(value) ? Math.max(0, value) : fallback;
const integer = (value, name, min = 0) => {
  if (!Number.isSafeInteger(value) || value < min || value > MAX_SAFE) throw new TypeError(`${name} must be a safe integer`);
  return value;
};
const roundedInteger = (value, fallback = 0) => Math.round(nonNegative(value, fallback));
const text = (value, name, max = 160) => {
  if (typeof value !== 'string' || value.trim().length < 1 || value.length > max) throw new TypeError(`${name} must be text`);
  return value.trim();
};
const sum = values => values.reduce((total, value) => total + (finite(value) ? value : 0), 0);

function stable(value) {
  if (value === undefined) return 'undefined';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
}

function digest(value) {
  let hash = 2166136261;
  for (const character of stable(value)) hash = Math.imul(hash ^ character.codePointAt(0), 16777619) >>> 0;
  return hash.toString(16).padStart(8, '0');
}

function periodNumber(periodKey) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(periodKey));
  if (!match) throw new TypeError('periodKey must be YYYY-MM');
  return Number(match[1]) * 12 + Number(match[2]);
}

function normaliseInstitutions(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('institutions must be an object');
  return Object.fromEntries(Object.keys(DEFAULT_INSTITUTIONS).map(key => [key, bounded(input[key], 0, 1, DEFAULT_INSTITUTIONS[key])]));
}

function normaliseIssueSupport(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('issueSupport must be an object');
  const result = {};
  for (const [domain, value] of Object.entries(input)) {
    if (!DOMAINS.includes(String(domain))) continue;
    result[domain] = bounded(value, 0, 1, 0.5);
  }
  return result;
}

function normaliseOpinion(input = {}, previous = DEFAULT_OPINION) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('opinion must be an object');
  const issueSupport = { ...previous.issueSupport, ...normaliseIssueSupport(input.issueSupport ?? {}) };
  return {
    approval: bounded(input.approval, 0, 1, previous.approval),
    serviceSatisfaction: bounded(input.serviceSatisfaction, 0, 1, previous.serviceSatisfaction),
    economicConfidence: bounded(input.economicConfidence, 0, 1, previous.economicConfidence),
    publicTrust: bounded(input.publicTrust, 0, 1, previous.publicTrust),
    participationRate: bounded(input.participationRate, 0, 1, previous.participationRate),
    polarization: bounded(input.polarization, 0, 1, previous.polarization),
    issueSupport
  };
}

function normaliseImpact(impact = {}) {
  if (!impact || typeof impact !== 'object' || Array.isArray(impact)) throw new TypeError('policy impact must be an object');
  const result = {};
  for (const [metric, value] of Object.entries(impact)) {
    if (typeof metric !== 'string' || metric.length < 1 || metric.length > 80 || !finite(value)) continue;
    result[metric] = Math.max(-1, Math.min(1, value));
  }
  return result;
}

function normalisePolicy(input, index = 0) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('policy agenda item must be an object');
  const id = text(String(input.id ?? `policy-${index + 1}`), 'policy id', 80);
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(id)) throw new TypeError('policy id must be stable');
  if (input.domain != null && !DOMAINS.includes(String(input.domain))) throw new TypeError('invalid policy domain');
  if (input.stage != null && !STAGES.includes(String(input.stage))) throw new TypeError('invalid policy stage');
  for (const key of ['priority', 'progress', 'support', 'opposition']) {
    if (input[key] != null && (!finite(input[key]) || input[key] < 0 || input[key] > 1)) throw new TypeError(`invalid policy ${key}`);
  }
  if (input.targetValue != null && !finite(Number(input.targetValue))) throw new TypeError('invalid policy targetValue');
  const domain = input.domain == null ? 'administration' : String(input.domain);
  const stage = input.stage == null ? 'proposed' : String(input.stage);
  return {
    id,
    title: text(String(input.title ?? id), 'policy title', 200),
    domain,
    priority: bounded(input.priority, 0, 1, 0.5),
    stage,
    progress: bounded(input.progress, 0, 1, stage === 'proposed' ? 0 : stage === 'closed' ? 1 : 0.2),
    budget: roundedInteger(input.budget),
    annualBudget: roundedInteger(input.annualBudget, roundedInteger(input.budget)),
    affectedPopulation: roundedInteger(input.affectedPopulation),
    startPeriod: text(String(input.startPeriod ?? 'baseline'), 'policy startPeriod', 32),
    targetMetric: input.targetMetric == null ? null : text(String(input.targetMetric), 'policy targetMetric', 80),
    targetValue: input.targetValue == null ? null : Number(input.targetValue),
    implementationLagMonths: Math.max(1, Math.min(120, roundedInteger(input.implementationLagMonths, 4))),
    support: bounded(input.support, 0, 1, 0.5),
    opposition: bounded(input.opposition, 0, 1, 0.2),
    impact: normaliseImpact(input.impact),
    consultationCount: roundedInteger(input.consultationCount),
    legislativeDays: roundedInteger(input.legislativeDays),
    realized: Object.fromEntries(Object.keys(input.impact ?? {}).filter(key => typeof key === 'string').map(key => [key, 0])),
    evaluation: { score: 0, observed: null, targetValue: input.targetValue == null ? null : Number(input.targetValue), lastPeriodKey: null }
  };
}

function mergePolicy(previous, incoming) {
  const next = { ...previous };
  for (const key of ['title', 'domain', 'priority', 'budget', 'annualBudget', 'affectedPopulation', 'targetMetric', 'targetValue', 'implementationLagMonths', 'impact']) {
    if (incoming[key] !== undefined && incoming[key] !== null) next[key] = clone(incoming[key]);
  }
  if (incoming.support !== undefined) next.support = bounded(incoming.support);
  if (incoming.opposition !== undefined) next.opposition = bounded(incoming.opposition);
  if (incoming.stage !== undefined && STAGES.indexOf(incoming.stage) >= STAGES.indexOf(previous.stage)) next.stage = incoming.stage;
  return next;
}

function policyCapacity(institutions, policy) {
  const stageCapacity = {
    proposed: institutions.executiveCapacity,
    consultation: (institutions.executiveCapacity + institutions.consultationReach) / 2,
    legislative: institutions.legislativeThroughput,
    enacted: institutions.regulatoryCapacity,
    implementation: (institutions.executiveCapacity + institutions.regulatoryCapacity) / 2,
    evaluating: institutions.accountability
  };
  const supportSignal = 0.7 + policy.support * 0.25 - policy.opposition * 0.2;
  return bounded((stageCapacity[policy.stage] ?? institutions.executiveCapacity) * supportSignal, 0.02, 1, 0.2);
}

function advancePolicy(previous, input, institutions, issueSupport, targetObservations) {
  const next = clone(previous);
  const capacity = policyCapacity(institutions, previous);
  const rates = { proposed: 0.08, consultation: 0.12, legislative: 0.10, enacted: 0.14, implementation: 0.10, evaluating: 0.05 };
  const domainSupport = issueSupport[previous.domain];
  if (finite(domainSupport)) next.support = bounded(previous.support * 0.75 + domainSupport * 0.25);
  next.opposition = bounded(previous.opposition * 0.85 + (1 - next.support) * 0.15);
  next.progress = bounded(previous.progress + (rates[previous.stage] ?? 0) * capacity * (1 - next.opposition * 0.35));
  if (next.stage === 'consultation') next.consultationCount += Math.max(1, Math.round(input.months * institutions.consultationReach * 100));
  if (next.stage === 'legislative') next.legislativeDays += Math.max(1, Math.round(input.months * institutions.legislativeThroughput * 30));
  if (next.stage === 'proposed' && next.progress >= 0.10) next.stage = 'consultation';
  else if (next.stage === 'consultation' && next.progress >= 0.28) next.stage = 'legislative';
  else if (next.stage === 'legislative' && next.progress >= 0.46) next.stage = 'enacted';
  else if (next.stage === 'enacted' && next.progress >= 0.60) next.stage = 'implementation';
  else if (next.stage === 'implementation' && next.progress >= 0.90) next.stage = 'evaluating';
  else if (next.stage === 'evaluating' && next.progress >= 0.995) { next.stage = 'closed'; next.progress = 1; }
  const realizedFraction = next.stage === 'proposed' || next.stage === 'consultation' || next.stage === 'legislative' ? 0 : bounded((next.progress - 0.35) / 0.65);
  for (const [metric, effect] of Object.entries(next.impact)) {
    const old = finite(previous.realized?.[metric]) ? previous.realized[metric] : 0;
    const target = effect * realizedFraction;
    next.realized[metric] = Math.max(-1, Math.min(1, old * 0.84 + target * 0.16));
    const observed = targetObservations[next.targetMetric];
    if (next.targetMetric === metric && finite(observed) && finite(next.targetValue)) {
      const distance = Math.abs(observed - next.targetValue) / Math.max(1, Math.abs(next.targetValue));
      next.evaluation = { score: bounded(1 - distance, 0, 1), observed, targetValue: next.targetValue, lastPeriodKey: input.periodKey };
    }
  }
  if (next.targetMetric && finite(targetObservations[next.targetMetric]) && finite(next.targetValue)) {
    const observed = targetObservations[next.targetMetric];
    const distance = Math.abs(observed - next.targetValue) / Math.max(1, Math.abs(next.targetValue));
    next.evaluation = { score: bounded(1 - distance, 0, 1), observed, targetValue: next.targetValue, lastPeriodKey: input.periodKey };
  }
  return next;
}

function validatePolicy(policy) {
  text(policy.id, 'policy id', 80);
  text(policy.title, 'policy title', 200);
  if (!DOMAINS.includes(policy.domain) || !STAGES.includes(policy.stage)) throw new TypeError('invalid policy domain or stage');
  for (const key of ['priority', 'progress', 'support', 'opposition']) if (!finite(policy[key]) || policy[key] < 0 || policy[key] > 1) throw new TypeError(`invalid policy ${key}`);
  for (const key of ['budget', 'annualBudget', 'affectedPopulation', 'consultationCount', 'legislativeDays', 'implementationLagMonths']) integer(policy[key], `policy ${key}`);
  if (!policy.impact || typeof policy.impact !== 'object' || !policy.realized || typeof policy.realized !== 'object') throw new TypeError('invalid policy impact');
  for (const value of Object.values(policy.realized)) if (!finite(value) || value < -1 || value > 1) throw new TypeError('invalid realized policy effect');
  if (!policy.evaluation || !finite(policy.evaluation.score) || policy.evaluation.score < 0 || policy.evaluation.score > 1) throw new TypeError('invalid policy evaluation');
}

export function validatePublicPolicyState(state) {
  if (!state || state.schema !== PUBLIC_POLICY_SCHEMA || state.version !== PUBLIC_POLICY_VERSION) throw new TypeError('invalid public policy schema');
  integer(state.lastWorldMs, 'lastWorldMs');
  periodNumber(state.lastPeriodKey);
  integer(state.revision, 'revision');
  integer(state.population, 'population');
  for (const key of Object.keys(DEFAULT_INSTITUTIONS)) if (!finite(state.institutions[key]) || state.institutions[key] < 0 || state.institutions[key] > 1) throw new TypeError(`invalid institution ${key}`);
  for (const key of ['approval', 'serviceSatisfaction', 'economicConfidence', 'publicTrust', 'participationRate', 'polarization']) if (!finite(state.opinion[key]) || state.opinion[key] < 0 || state.opinion[key] > 1) throw new TypeError(`invalid opinion ${key}`);
  if (!state.agenda || typeof state.agenda !== 'object' || Array.isArray(state.agenda)) throw new TypeError('invalid policy agenda');
  for (const policy of Object.values(state.agenda)) validatePolicy(policy);
  if (!state.history || !Array.isArray(state.history) || !state.receipts || typeof state.receipts !== 'object' || !Array.isArray(state.events)) throw new TypeError('invalid policy history');
  return true;
}

export function createPublicPolicyState({ worldMs = 0, periodKey = '2026-01', population = 0, institutions = {}, opinion = {}, agenda = [] } = {}) {
  integer(worldMs, 'worldMs');
  periodNumber(periodKey);
  const state = {
    schema: PUBLIC_POLICY_SCHEMA,
    version: PUBLIC_POLICY_VERSION,
    lastWorldMs: worldMs,
    lastPeriodKey: periodKey,
    revision: 0,
    population: integer(roundedInteger(population), 'population'),
    institutions: normaliseInstitutions(institutions),
    opinion: normaliseOpinion(opinion),
    agenda: {},
    history: [],
    receipts: {},
    events: []
  };
  for (const [index, item] of agenda.entries()) {
    const policy = normalisePolicy(item, index);
    if (state.agenda[policy.id]) throw new Error(`duplicate policy ${policy.id}`);
    state.agenda[policy.id] = policy;
  }
  validatePublicPolicyState(state);
  return state;
}

function normaliseAdvanceInput(input, previous) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('public policy input must be an object');
  const periodKey = text(input.periodKey, 'periodKey', 32);
  periodNumber(periodKey);
  const worldMs = integer(input.worldMs, 'worldMs');
  const months = Math.max(1, Math.min(12, roundedInteger(input.months, 1)));
  const population = integer(roundedInteger(input.population, previous.population), 'population');
  const institutions = normaliseInstitutions({ ...previous.institutions, ...(input.institutions ?? {}) });
  const opinion = normaliseOpinion({ ...previous.opinion, ...(input.opinion ?? {}) }, previous.opinion);
  const agenda = Array.isArray(input.agenda) ? input.agenda.map((row, index) => normalisePolicy(row, index)) : [];
  const targetObservations = input.targetObservations && typeof input.targetObservations === 'object' ? Object.fromEntries(Object.entries(input.targetObservations).filter(([, value]) => finite(value))) : {};
  return { periodKey, worldMs, months, population, institutions, opinion, agenda, targetObservations, policyShock: bounded(input.policyShock, 0, 1), protestPressure: bounded(input.protestPressure, 0, 1) };
}

export function advancePublicPolicyPeriod(previous, input = {}) {
  validatePublicPolicyState(previous);
  const raw = input && typeof input === 'object' ? input : {};
  const rawFingerprint = digest({
    periodKey: raw.periodKey,
    worldMs: raw.worldMs,
    months: raw.months ?? 1,
    population: raw.population,
    institutions: raw.institutions ?? {},
    opinion: raw.opinion ?? {},
    agenda: raw.agenda ?? [],
    targetObservations: raw.targetObservations ?? {},
    policyShock: raw.policyShock ?? 0,
    protestPressure: raw.protestPressure ?? 0
  });
  const normalized = normaliseAdvanceInput(raw, previous);
  if (normalized.worldMs < previous.lastWorldMs) throw new RangeError('worldMs cannot move backwards');
  if (periodNumber(normalized.periodKey) < periodNumber(previous.lastPeriodKey)) throw new RangeError('periodKey cannot move backwards');
  const fingerprint = rawFingerprint;
  const prior = previous.receipts[normalized.periodKey];
  if (prior) {
    if (prior.fingerprint !== fingerprint) throw new Error('public policy period input conflict');
    return { state: clone(previous), receipt: { ...prior, replayed: true }, replayed: true };
  }
  const next = clone(previous);
  next.lastWorldMs = normalized.worldMs;
  next.lastPeriodKey = normalized.periodKey;
  next.population = normalized.population;
  next.institutions = Object.fromEntries(Object.keys(DEFAULT_INSTITUTIONS).map(key => [key, bounded(previous.institutions[key] * 0.78 + normalized.institutions[key] * 0.22)]));
  const nextOpinion = normalized.opinion;
  const domainSupports = { ...previous.opinion.issueSupport, ...nextOpinion.issueSupport };
  const weightedSupport = Object.values(domainSupports).length ? sum(Object.values(domainSupports)) / Object.values(domainSupports).length : 0.5;
  const opinionSignal = bounded(nextOpinion.serviceSatisfaction * 0.30 + nextOpinion.economicConfidence * 0.22 + nextOpinion.publicTrust * 0.22 + weightedSupport * 0.16 + (1 - normalized.policyShock) * 0.10 - normalized.protestPressure * 0.12);
  next.opinion = {
    approval: bounded(previous.opinion.approval * 0.72 + opinionSignal * 0.28),
    serviceSatisfaction: bounded(previous.opinion.serviceSatisfaction * 0.75 + nextOpinion.serviceSatisfaction * 0.25),
    economicConfidence: bounded(previous.opinion.economicConfidence * 0.75 + nextOpinion.economicConfidence * 0.25),
    publicTrust: bounded(previous.opinion.publicTrust * 0.78 + nextOpinion.publicTrust * 0.22 - normalized.policyShock * 0.04),
    participationRate: bounded(previous.opinion.participationRate * 0.80 + (nextOpinion.participationRate * 0.20) * (0.7 + next.institutions.consultationReach * 0.3)),
    polarization: bounded(previous.opinion.polarization * 0.82 + (nextOpinion.polarization + normalized.protestPressure * 0.2) * 0.18),
    issueSupport: domainSupports
  };
  for (const policy of normalized.agenda) {
    const existing = next.agenda[policy.id];
    next.agenda[policy.id] = existing ? mergePolicy(existing, policy) : policy;
  }
  for (const [id, policy] of Object.entries(next.agenda)) next.agenda[id] = advancePolicy(policy, normalized, next.institutions, next.opinion.issueSupport, normalized.targetObservations);
  const active = Object.values(next.agenda).filter(policy => policy.stage !== 'closed');
  const enacted = Object.values(next.agenda).filter(policy => ['enacted', 'implementation', 'evaluating', 'closed'].includes(policy.stage));
  const averageProgress = Object.values(next.agenda).length ? sum(Object.values(next.agenda).map(policy => policy.progress)) / Object.values(next.agenda).length : 0;
  const targetScores = Object.values(next.agenda).map(policy => policy.evaluation.score).filter(finite);
  const receipt = Object.freeze({
    schema: PUBLIC_POLICY_SCHEMA,
    periodKey: normalized.periodKey,
    worldMs: normalized.worldMs,
    fingerprint,
    revision: previous.revision + 1,
    activePolicies: active.length,
    enactedPolicies: enacted.length,
    averageProgress,
    averageEvaluation: targetScores.length ? sum(targetScores) / targetScores.length : 0,
    approval: next.opinion.approval,
    publicTrust: next.opinion.publicTrust,
    serviceSatisfaction: next.opinion.serviceSatisfaction,
    replayed: false
  });
  next.revision += 1;
  next.receipts[normalized.periodKey] = receipt;
  next.history.push({ ...clone(receipt), policyIds: Object.keys(next.agenda).sort() });
  next.history = next.history.slice(-MAX_HISTORY);
  next.events.push({ type: 'public-policy-period-closed', periodKey: normalized.periodKey, worldMs: normalized.worldMs, revision: next.revision, activePolicies: active.length, enactedPolicies: enacted.length, averageProgress, averageEvaluation: receipt.averageEvaluation });
  next.events = next.events.slice(-MAX_HISTORY);
  validatePublicPolicyState(next);
  return { state: next, receipt, replayed: false };
}

export function publicPolicySummary(state) {
  validatePublicPolicyState(state);
  const policies = Object.values(state.agenda);
  const targetScores = policies.map(policy => policy.evaluation.score).filter(finite);
  return {
    schema: PUBLIC_POLICY_SCHEMA,
    version: PUBLIC_POLICY_VERSION,
    periodKey: state.lastPeriodKey,
    worldMs: state.lastWorldMs,
    revision: state.revision,
    population: state.population,
    institutions: clone(state.institutions),
    opinion: clone(state.opinion),
    policyCount: policies.length,
    activePolicies: policies.filter(policy => policy.stage !== 'closed').length,
    enactedPolicies: policies.filter(policy => ['enacted', 'implementation', 'evaluating', 'closed'].includes(policy.stage)).length,
    averageProgress: policies.length ? sum(policies.map(policy => policy.progress)) / policies.length : 0,
    averageEvaluation: targetScores.length ? sum(targetScores) / targetScores.length : 0,
    agenda: policies.map(policy => ({ id: policy.id, title: policy.title, domain: policy.domain, stage: policy.stage, progress: policy.progress, support: policy.support, targetMetric: policy.targetMetric, evaluation: clone(policy.evaluation), realized: clone(policy.realized) }))
  };
}

export { digest };
