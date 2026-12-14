// Isolated game-law review; no world bindings, no vote sender, no legal effect.
const deepFreeze = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};
const copy = value => JSON.parse(JSON.stringify(value));
const exact = (object, keys) =>
  !!object && typeof object === 'object' && !Array.isArray(object) &&
  Object.keys(object).length === keys.length && keys.every(key => Object.hasOwn(object, key));
const identifier = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(value);
const integer = value => Number.isSafeInteger(value) && value >= 0;
const digest = async (value, domain) => {
  const bytes = new TextEncoder().encode(JSON.stringify([domain, value]));
  const hash = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('');
};

export const DRAFT_POLICY = deepFreeze({
  version: 'xile.game-law.referendum/0.2-draft.1',
  authority: 'draft-only',
  source: '喜乐超市世界：联邦宪法及基本法律草案 0.2 · 第二编第一章',
  modes: {
    binding: { quorum: [1, 10], support: [1, 2], supportInclusive: false },
    constitutional: { quorum: [1, 4], support: [2, 3], supportInclusive: true, sponsorship: [2, 3] },
    advisory: { quorum: null, support: null },
    test: { quorum: null, support: null }
  },
  accepted: ['valid', 'blank', 'invalid'],
  window: 'server-received-at-left-inclusive-right-exclusive'
});

function sumCounts(options, counts) {
  if (!exact(counts, ['options', 'blank', 'invalid', 'rejected']) ||
      !exact(counts.options, options) || !options.every(id => integer(counts.options[id])) ||
      ![counts.blank, counts.invalid, counts.rejected].every(integer)) throw new TypeError('INVALID_COUNTS');
  let valid = 0n;
  for (const id of options) valid += BigInt(counts.options[id]);
  return { valid, turnout: valid + BigInt(counts.blank) + BigInt(counts.invalid) };
}

function passes(numerator, denominator, [a, b], inclusive = true) {
  if (denominator === 0n) return false;
  const left = numerator * BigInt(b), right = denominator * BigInt(a);
  return inclusive ? left >= right : left > right;
}

function checkBallotDesign(mode, options, choices) {
  if (!Array.isArray(options) || options.length < 2 || options.length > 20 ||
      options.some(id => !identifier(id)) || new Set(options).size !== options.length) throw new TypeError('INVALID_OPTIONS');
  if (['binding', 'constitutional'].includes(mode) && options.length === 2 && choices !== null) {
    if (!exact(choices, ['yes', 'no']) || choices.yes === choices.no ||
        !options.includes(choices.yes) || !options.includes(choices.no)) throw new TypeError('INVALID_APPROVAL_OPTIONS');
  } else if (mode === 'constitutional' || (mode === 'binding' && options.length === 2)) {
    throw new TypeError('EXPLICIT_APPROVAL_OPTIONS_REQUIRED');
  } else if (choices !== null) throw new TypeError('UNSUPPORTED_APPROVAL_OPTIONS');
}

function checkSponsorship(mode, sponsorship) {
  if (mode !== 'constitutional') {
    if (sponsorship !== null) throw new TypeError('NOT_A_CONSTITUTIONAL_POLL');
    return;
  }
  if (sponsorship === null) return;
  if (!exact(sponsorship, ['recordId', 'allSeats', 'supporters']) || !identifier(sponsorship.recordId) ||
      !integer(sponsorship.allSeats) || sponsorship.allSeats === 0 || !integer(sponsorship.supporters) ||
      sponsorship.supporters > sponsorship.allSeats) throw new TypeError('INVALID_SPONSORSHIP');
}

// Pure post-close rule review for already reconciled disjoint aggregates.
// This cannot certify an election, authorize a launch, or enact a law.
export function reviewDraft({ mode, options, choices = null, electorateSize, counts, sponsorship = null } = {}) {
  if (!Object.hasOwn(DRAFT_POLICY.modes, mode) || !integer(electorateSize)) throw new TypeError('INVALID_BASIS');
  checkBallotDesign(mode, options, choices);
  checkSponsorship(mode, sponsorship);
  const {valid, turnout} = sumCounts(options, counts);
  const denominator = BigInt(electorateSize);
  if (turnout > denominator) throw new RangeError('TURNOUT_EXCEEDS_ELECTORATE');
  const rule = DRAFT_POLICY.modes[mode];
  const quorumMet = rule.quorum === null ? null : passes(turnout, denominator, rule.quorum);
  const sponsored = mode !== 'constitutional' ? null : !!sponsorship &&
    passes(BigInt(sponsorship.supporters), BigInt(sponsorship.allSeats), rule.sponsorship);
  let code = 'WOULD_NOT_PASS', optionId = null, runoffOptions = null;
  if (mode === 'test') code = 'TEST_ONLY';
  else if (mode === 'advisory') code = 'ADVISORY_ONLY';
  else if (denominator === 0n) code = 'EMPTY_ELECTORATE';
  else if (!quorumMet) code = 'QUORUM_NOT_MET';
  else if (mode === 'constitutional' && !sponsored) code = 'SPONSORSHIP_NOT_MET';
  else if (valid === 0n) code = 'NO_VALID_BALLOTS';
  else if (choices !== null) {
    if (passes(BigInt(counts.options[choices.yes]), valid, rule.support, rule.supportInclusive)) {
      code = 'WOULD_PASS';
      optionId = choices.yes;
    } else if (counts.options[choices.yes] === counts.options[choices.no]) code = 'TIED';
  } else {
    const sorted = options.map(id => [id, counts.options[id]]).sort((a, b) => b[1] - a[1]);
    if (passes(BigInt(sorted[0][1]), valid, rule.support, rule.supportInclusive)) {
      code = 'WOULD_PASS';
      optionId = sorted[0][0];
    } else if (sorted[1][1] === sorted[2][1]) code = 'RUNOFF_TIE_REQUIRES_PREDECLARED_RULE';
    else {
      code = 'RUNOFF_REQUIRED';
      runoffOptions = sorted.slice(0, 2).map(([id]) => id);
    }
  }
  return deepFreeze({
    version: DRAFT_POLICY.version, mode, code, selectedOption: optionId, runoffOptions,
    electorateSize, participants: Number(turnout), valid: Number(valid),
    blank: counts.blank, invalid: counts.invalid, rejectedAttempts: counts.rejected,
    countsByOption: {...counts.options}, quorumMet, sponsored,
    authority: 'draft-only', officialCertification: false, legalEffect: 'none'
  });
}

// Small isolated test replay; the live 19M-person roll must keep using its own
// verified disjoint partitions and accepted counts. Do not send real identifiers here.
export async function makeDraftFixture(config) {
  if (!exact(config, ['scope', 'id', 'mode', 'options', 'choices', 'electorateVersion',
    'electors', 'opensAt', 'closesAt', 'sponsorship']) || config.scope !== 'isolated-fictional-test' ||
    !identifier(config.id) || !identifier(config.electorateVersion) || !Object.hasOwn(DRAFT_POLICY.modes, config.mode) ||
    !integer(config.opensAt) || !integer(config.closesAt) || config.opensAt >= config.closesAt ||
    !Array.isArray(config.electors) || config.electors.length > 100_000 ||
    config.electors.some(id => !identifier(id)) ||
    new Set(config.electors).size !== config.electors.length) throw new TypeError('INVALID_FIXTURE');
  checkBallotDesign(config.mode, config.options, config.choices);
  checkSponsorship(config.mode, config.sponsorship);

  const pinned = deepFreeze({
    scope: 'isolated-fictional-test', id: config.id, mode: config.mode, options: [...config.options],
    choices: config.choices === null ? null : {yes: config.choices.yes, no: config.choices.no},
    electorateVersion: config.electorateVersion, electors: [...config.electors].sort(),
    opensAt: config.opensAt, closesAt: config.closesAt,
    sponsorship: config.sponsorship === null ? null : {
      recordId: config.sponsorship.recordId, allSeats: config.sponsorship.allSeats, supporters: config.sponsorship.supporters
    }
  });
  const electorateDigest = await digest([pinned.electorateVersion, pinned.electors], 'xile.fixture.electorate/1');
  const policyDigest = await digest(DRAFT_POLICY, 'xile.fixture.policy/1');
  const {electors, ...rest} = pinned;
  const basis = { ...rest, electorateSize: electors.length, electorateDigest, policyDigest, draft: true };
  basis.digest = await digest(basis, 'xile.fixture.contest/1');
  deepFreeze(basis);

  const roster = new Set(electors), byRequest = new Map(), accepted = new Set(), attempts = [];
  const counts = {options: Object.fromEntries(basis.options.map(key => [key, 0])), blank: 0, invalid: 0, rejected: 0};
  let lastTime = 0, closureTime = null;

  function record(input) {
    if (!exact(input, ['requestId', 'electorId', 'serverReceivedAt', 'mark', 'optionId']) ||
        ![input.requestId, input.electorId].every(identifier) || !integer(input.serverReceivedAt) ||
        !DRAFT_POLICY.accepted.includes(input.mark) ||
        (input.mark === 'valid' ? !basis.options.includes(input.optionId) : input.optionId !== null)) {
      return deepFreeze({accepted: false, reason: 'MALFORMED_REQUEST', replay: false});
    }
    const event = copy(input);
    const prior = byRequest.get(event.requestId);
    if (prior) {
      if (event.electorId !== prior.event.electorId || event.mark !== prior.event.mark ||
          event.optionId !== prior.event.optionId) return deepFreeze({accepted: false, reason: 'REQUEST_CONFLICT', replay: false});
      return deepFreeze({...prior.receipt, replay: true});
    }
    if (closureTime !== null) return deepFreeze({accepted: false, reason: 'CLOSED_FIXTURE', replay: false});
    if (event.serverReceivedAt < lastTime) return deepFreeze({accepted: false, reason: 'CLOCK_OUT_OF_ORDER', replay: false});
    lastTime = event.serverReceivedAt;
    const reason = event.serverReceivedAt < basis.opensAt ? 'NOT_OPEN' :
      event.serverReceivedAt >= basis.closesAt ? 'TOO_LATE' :
      !roster.has(event.electorId) ? 'INELIGIBLE' :
      accepted.has(event.electorId) ? 'ALREADY_ACCEPTED' : null;
    if (reason !== null) counts.rejected++;
    else {
      accepted.add(event.electorId);
      if (event.mark === 'valid') counts.options[event.optionId]++;
      else counts[event.mark]++;
    }
    const receipt = deepFreeze({accepted: reason === null, reason, replay: false});
    byRequest.set(event.requestId, {event, receipt});
    attempts.push(event);
    return receipt;
  }

  function close(serverTime) {
    if (!integer(serverTime) || serverTime < basis.closesAt || serverTime < lastTime) throw new RangeError('NOT_READY_FOR_CLOSE');
    if (closureTime === null) closureTime = serverTime;
    return reviewDraft({
      mode: basis.mode, options: basis.options, choices: basis.choices, electorateSize: basis.electorateSize,
      counts, sponsorship: basis.sponsorship
    });
  }

  // This is a private isolation-test transcript, never a public results payload.
  async function auditBundle() {
    const data = { format: 'xile.isolated-law-replay/1', basis, config: pinned, attempts: copy(attempts), closureTime };
    return deepFreeze({...data, digest: await digest(data, 'xile.fixture.audit/1')});
  }
  return Object.freeze({basis, record, close, auditBundle});
}

export async function replayDraftBundle(bundle) {
  if (!exact(bundle, ['format', 'basis', 'config', 'attempts', 'closureTime', 'digest']) ||
      bundle.format !== 'xile.isolated-law-replay/1' || !Array.isArray(bundle.attempts) ||
      (bundle.closureTime !== null && !integer(bundle.closureTime))) throw new TypeError('INVALID_BUNDLE');
  const {digest: claimed, ...rest} = bundle;
  if (await digest(rest, 'xile.fixture.audit/1') !== claimed) throw new TypeError('AUDIT_DIGEST_MISMATCH');
  const poll = await makeDraftFixture(bundle.config);
  if (JSON.stringify(poll.basis) !== JSON.stringify(bundle.basis)) throw new TypeError('CONTEST_BASIS_MISMATCH');
  for (const row of bundle.attempts) poll.record(row);
  const outcome = bundle.closureTime === null ? null : poll.close(bundle.closureTime);
  if ((await poll.auditBundle()).digest !== claimed) throw new TypeError('AUDIT_REPLAY_MISMATCH');
  return outcome;
}
