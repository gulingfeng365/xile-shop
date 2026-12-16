// Server-only, read-only composition. Do not expose this object as a public
// payload. Callers supply the UID resolved by the existing session check.
import {readClock} from './worker.mjs';
import {projectSharedClock} from './shared-clock.mjs';

const SQL = `SELECT u.id AS uid, b.deposit, b.frozen, w.version,
  json_extract(w.body,'$.now') AS processed_ms,
  COALESCE(json_extract(w.body,'$.lawRevision'),0) AS law_revision
 FROM users u LEFT JOIN bank_accounts b ON b.user_id=u.id
 LEFT JOIN society_world w ON w.singleton=1 WHERE u.id=?`;
const natural = value => Number.isSafeInteger(value) && value >= 0;
const fail = (code, retryable = false) => Object.freeze({ok:false,code,retryable});

export async function readAuthority(env, uid) {
 if (typeof uid !== 'string' || !uid) return fail('identity-required');
 let clock;
 try {clock = await readClock(env)} catch {return fail('clock-unavailable',true)}
 // The WHERE uses the account UID, never a display name or a new identity.
 // All DB values come from one SQLite statement; clock and DB remain separate.
 let row;
 try {row = await env.XILE_DB.prepare(SQL).bind(uid).first()}
 catch {return fail('state-unavailable',true)}
 if (!row) return fail('identity-missing');
 if (row.version == null) return fail('world-not-initialized',true);
 const {version,processed_ms:processedMs,law_revision:lawRevision,deposit,frozen} = row;
 if (!natural(version) || version === 0 || !natural(processedMs) ||
     !natural(lawRevision) || (deposit != null && (!natural(deposit) || ![0,1].includes(frozen))))
  return fail('state-invalid');
 if (processedMs > clock.worldMs) return fail('clock-behind-state',true);
 return Object.freeze({
  ok:true, uid:row.uid, clock:Object.freeze(clock),
  world:Object.freeze({version,processedMs,lawRevision}),
  account:deposit == null ? null : Object.freeze({deposit,frozen:frozen === 1})
 });
}

// Advisory only. Mutation owners still revalidate authorization, the clock,
// version CAS and balances when committing. Never enqueue a substitute choice
// for an absent human and never silently retry an ambiguous payment here.
export function checkAuthority(snapshot, {usesBank=false, waitsForPlayer=false, playerPresent=false} = {}) {
 if (!snapshot?.ok) return snapshot ?? fail('state-unavailable',true);
 if (snapshot.clock.paused) return fail('world-paused');
 if (waitsForPlayer && playerPresent !== true) return fail('waiting-for-player');
 if (usesBank && !snapshot.account) return fail('bank-account-required');
 if (usesBank && snapshot.account.frozen) return fail('bank-account-frozen');
 return Object.freeze({ok:true,expectedVersion:snapshot.world.version,worldMs:snapshot.clock.worldMs});
}

// Versioned consumers (Space, Place) must not infer a revision from legacy state.
export async function readSharedClock(env) {
 let clock;
 try { clock = await readClock(env); }
 catch { return fail('clock-unavailable',true); }
 return projectSharedClock(clock);
}
