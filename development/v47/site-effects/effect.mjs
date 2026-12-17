// Trusted service-side adapter for fictional game effects. No HTTP route or production binding.
const DOMAIN = 'xile.site-effect/1';
const MAX_MINOR = 100_000_000;
const FULL = 10000;
const EFFECT = 'transit.fare.multiplier.v1';
const SCOPES = new Set(['xile-local']);
const roles = Object.freeze({
  'law-adoption': 'law-registrar',
  'motion-passed': 'assembly-certifier',
  'cabinet-execution': 'cabinet-execution'
});
const isId = v => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(v);
const sha = v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
const time = v => Number.isSafeInteger(v) && v >= 0;
const exact = (v, keys) => !!v && !Array.isArray(v) && typeof v === 'object' &&
  Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v,k));
const need = (v,c) => { if(!v) throw Error(c); };
const bytes = v => new TextEncoder().encode(JSON.stringify(v));
const hex = v => Array.from(new Uint8Array(v), b=>b.toString(16).padStart(2,'0')).join('');
const unhex = v => Uint8Array.from(v.match(/.{2}/g), b=>Number.parseInt(b,16));
const hash = async v => hex(await crypto.subtle.digest('SHA-256',bytes(v)));
const fields = {
  'law-adoption': ['id','lawVersion','scope','adoptedAt','effectiveAt'],
  'motion-passed': ['id','lawVersion','adoptionDigest','scope','kind','multiplierBp','passedAt','proceedingsDigest'],
  'cabinet-execution': ['id','lawVersion','adoptionDigest','motionId','motionDigest','scope','kind',
    'multiplierBp','confirmedAt','effectiveAt','endsAt','fundingMode','budgetMinor','budgetRecordDigest']
};
const EFFECTS = Object.freeze({
  [EFFECT]: Object.freeze({
    quote(base, bp) {
      need(Number.isSafeInteger(base) && base>=0 && base<=MAX_MINOR && Number.isInteger(bp) && bp>=1 && bp<=FULL,'INVALID_FARE');
      // Sum the line fares before applying a single nearest-minor-unit, half-up rounding.
      return Number((BigInt(base)*BigInt(bp)+5000n)/10000n);
    }
  })
});
function claims(type,v) {
  const keys = fields[type];
  need(!!keys && exact(v,keys) && isId(v.id) && isId(v.lawVersion) && SCOPES.has(v.scope),'INVALID_ARTIFACT_FIELDS');
  if (type==='law-adoption') {
    need(time(v.adoptedAt)&&time(v.effectiveAt)&&v.adoptedAt<=v.effectiveAt,'INVALID_ADOPTION_TIME');
  } else {
    need(sha(v.adoptionDigest)&&Object.hasOwn(EFFECTS,v.kind)&&Number.isInteger(v.multiplierBp)&&v.multiplierBp>=1&&v.multiplierBp<=FULL,
      'INVALID_EFFECT');
    if(type==='motion-passed') need(time(v.passedAt)&&sha(v.proceedingsDigest),'INVALID_MOTION');
    else {
      need(isId(v.motionId)&&sha(v.motionDigest)&&time(v.confirmedAt)&&time(v.effectiveAt)&&time(v.endsAt)&&
        v.confirmedAt<=v.effectiveAt&&v.effectiveAt<v.endsAt,'INVALID_EXECUTION_TIME');
      // Public subsidy is intentionally unsupported until the public budget debit can be atomic.
      need(v.fundingMode==='operator-revenue-waiver'&&v.budgetMinor===0&&sha(v.budgetRecordDigest),'UNSUPPORTED_FUNDING');
    }
  }
  return Object.fromEntries(keys.map(k=>[k,v[k]]));
}
export function effectArtifactBytes(type,kid,body) {
  need(isId(kid),'INVALID_KEY_ID'); return bytes([DOMAIN,type,kid,claims(type,body)]);
}

// Pins are configured in the private server, not taken from operator input or user-submitted proposals.
// Neither this verifier nor the data store can mint authority signatures.
export function makeEffectVerifier(pins) {
  need(exact(pins,Object.values(roles)),'MISSING_INDEPENDENT_ROLES');
  const all = Object.values(pins);
  need(all.every(v=>exact(v,['kid','publicKey'])&&isId(v.kid)&&sha(v.publicKey))&&
    new Set(all.map(p=>p.kid)).size===all.length&&new Set(all.map(p=>p.publicKey)).size===all.length,'ROLE_PINS_NOT_INDEPENDENT');
  const rolePins = structuredClone(pins);
  return async function verify(type, artifact) {
    need(Object.hasOwn(roles,type)&&exact(artifact,['kid','body','signature'])&&
      typeof artifact.signature==='string'&&/^[a-f0-9]{128}$/.test(artifact.signature),'INVALID_ARTIFACT');
    const p=rolePins[roles[type]];
    need(artifact.kid===p.kid,'WRONG_AUTHORITY');
    const body=claims(type,artifact.body), encoded=effectArtifactBytes(type,artifact.kid,body);
    const key=await crypto.subtle.importKey('raw',unhex(p.publicKey),'Ed25519',false,['verify']);
    need(await crypto.subtle.verify('Ed25519',key,unhex(artifact.signature),encoded),'BAD_AUTHORITY_SIGNATURE');
    return {body,digest:await hash([DOMAIN,type,artifact.kid,body,artifact.signature])};
  };
}

// Produces a candidate row for the existing, separately authorized effect-ingestion service.
// It does not publish a law, create a proposal, charge an account or write to any database.
export async function verifyAuthorizedTransitEffect(verify,{adoption,motion,execution},now) {
  need(typeof verify==='function'&&time(now),'MISSING_TRUSTED_CONTEXT');
  const [a,m,e]=await Promise.all([
    verify('law-adoption',adoption),verify('motion-passed',motion),verify('cabinet-execution',execution)
  ]);
  const [A,M,E]=[a.body,m.body,e.body];
  need(A.lawVersion===M.lawVersion&&A.lawVersion===E.lawVersion&&A.scope===M.scope&&M.scope===E.scope&&
    a.digest===M.adoptionDigest&&a.digest===E.adoptionDigest&&M.id===E.motionId&&m.digest===E.motionDigest&&
    M.kind===E.kind&&M.multiplierBp===E.multiplierBp,'ARTIFACTS_NOT_BOUND_TO_SAME_EFFECT');
  need(A.effectiveAt<=M.passedAt&&M.passedAt<=E.confirmedAt&&E.confirmedAt<=now&&now<E.effectiveAt,
    'CONFIRMATION_REQUIRED_BEFORE_ACTIVATION');
  return Object.freeze({...E,executionDigest:e.digest,proceedingsDigest:M.proceedingsDigest,
    adoptionId:A.id,lawEffectiveAt:A.effectiveAt,motionPassedAt:M.passedAt});
}

// Read only trusted tariff and verified-effect material from the World service.
// Both view and compare-and-commit need this same basis. Never trust a front-end fare or quoted total.
export async function quoteTransitFare({scope,legs,tariff,verifiedEffects,worldNowMs}) {
  need(SCOPES.has(scope)&&time(worldNowMs)&&Array.isArray(legs)&&legs.length>0&&legs.length<=3&&
    legs.every(l=>l && isId(l.line) && typeof l.id==='string' && /^[YSFD][1-3]@[0-9]{1,15}$/.test(l.id)&&
      l.id.startsWith(l.line+'@'))&&new Set(legs.map(l=>l.id)).size===legs.length,'INVALID_ROUTE');
  // Deliberately does not invent production base ticket prices.
  need(exact(tariff,['approvedId','scope','revision','minorPerLine'])&&isId(tariff.approvedId)&&isId(tariff.revision)&&
    tariff.scope===scope&&tariff.minorPerLine&&typeof tariff.minorPerLine==='object'&&!Array.isArray(tariff.minorPerLine),'TARIFF_NOT_APPROVED');
  const prices=legs.map(l=>Object.hasOwn(tariff.minorPerLine,l.line)?tariff.minorPerLine[l.line]:null);
  need(prices.every(p=>Number.isSafeInteger(p)&&p>=0&&p<=MAX_MINOR)&&prices.reduce((n,p)=>n+p,0)<=MAX_MINOR,'BASE_FARE_UNAVAILABLE');
  need(Array.isArray(verifiedEffects),'EFFECTS_UNAVAILABLE');
  const matching=verifiedEffects.filter(e=>e.scope===scope&&e.kind===EFFECT&&
    time(e.effectiveAt)&&time(e.endsAt)&&e.effectiveAt<=worldNowMs&&worldNowMs<e.endsAt);
  need(matching.length<=1,'OVERLAPPING_EFFECTS');
  const e=matching[0];
  need(!e || sha(e.executionDigest),'BAD_VERIFIED_EFFECT');
  const baseMinor=prices.reduce((n,p)=>n+p,0),multiplierBp=e?.multiplierBp??FULL;
  const totalMinor=EFFECTS[EFFECT].quote(baseMinor,multiplierBp);
  const key=[scope,tariff.approvedId,tariff.revision,legs.map(l=>l.id),prices,e?.executionDigest??null,multiplierBp,totalMinor];
  return Object.freeze({scope,tariffId:tariff.approvedId,tariffRevision:tariff.revision,services:Object.freeze(legs.map(l=>l.id)),
    baseMinor,multiplierBp,totalMinor,executionDigest:e?.executionDigest??null,quoteId:await hash([DOMAIN,'quote',key])});
}

function sameServices(a,b) {
  return Array.isArray(a)&&a.length===b.length&&a.every((x,i)=>x===b[i]);
}

// Trusted inputs: owner from the existing World session; legs from server schedule; readPricingBasis from World DB.
// A successful port implementation MUST atomically guard the tariff+effect basis at INSERT time, store the
// immutable price receipt, and finish payment or seat writes in the same commit. There is no auto charge here.
export function makeTransitFarePort({readPricingBasis,readReservation,compareAndCommitReservation}={}) {
  need([readPricingBasis,readReservation,compareAndCommitReservation].every(f=>typeof f==='function'),'INVALID_TRANSIT_PORT');
  const quote = async ({scope,legs}) => quoteTransitFare({...await readPricingBasis(scope),scope,legs});
  function previous(row,services) {
    return sameServices(row.services,services) ? {status:'replayed',ticket:row.ticket,priceReceipt:row.priceReceipt??null} :
      {status:'request-conflict'};
  }
  async function reserve({owner,requestId,scope,legs,expectedQuoteId}) {
    need(isId(owner)&&isId(requestId)&&Array.isArray(legs),'INVALID_RESERVATION');
    const services=legs.map(l=>l.id);
    const old=await readReservation({owner,requestId});
    if(old)return previous(old,services); // existing receipts never consult new prices
    need(sha(expectedQuoteId),'MISSING_QUOTE');
    const verified=await quote({scope,legs});
    if(verified.quoteId!==expectedQuoteId)return {status:'requote',quote:verified};
    const committed=await compareAndCommitReservation({owner,requestId,legs,quote:verified});
    if(committed?.status==='reserved')return {status:'reserved',ticket:committed.ticket,priceReceipt:verified};
    // Concurrent successful request replay must win over stale quote errors.
    const rival=await readReservation({owner,requestId});
    if(rival)return previous(rival,services);
    if(committed?.status==='basis-changed')return {status:'requote',quote:await quote({scope,legs})};
    return {status:'unavailable'};
  }
  return Object.freeze({quote,reserve});
}
