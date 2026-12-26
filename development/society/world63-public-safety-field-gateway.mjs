// The existing host supplies its session reader. There is no caller-selected
// job, database, equipment supply, initialization endpoint or test login.
import {occupationPilotGateway, occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {fieldJobs, fieldScope} from './world63-public-safety-field-authority.mjs';
import {createSafetyField, fieldCommands} from './world63-public-safety-field.mjs';

export const fieldPath = '/api/world/world63/pop-safety-field';
const off = () => Response.json({error: '专项勤务试点未开放。'}, {status: 404, headers: {
  'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
  Vary: 'Cookie', 'Referrer-Policy': 'no-referrer'
}});
export function fieldBinding(env) {
  const db = env?.POP_SAFETY_FIELD_DB, uid = env?.WORLD63_POP_SAFETY_FIELD_UID;
  const roleKey = env?.WORLD63_POP_SAFETY_FIELD_ROLE;
  if (env?.WORLD63_OWNER_ROLLOUT !== 'owner-approved-v1' || env.SOCIETY !== 'enabled' ||
      env.WORLD63_POP_SAFETY_FIELD_ID !== fieldScope.pilotId || env.WORLD63_POP_SAFETY_FIELD_EPOCH !== fieldScope.epoch ||
      env.WORLD63_POP_SAFETY_FIELD_ACTIVE !== fieldScope.mode || !fieldJobs.some(j => j.roleKey === roleKey) ||
      !db?.prepare || !db.batch || !env.XILE_DB?.prepare || typeof uid !== 'string' || !uid.trim() ||
      Object.keys(env).some(k => k !== 'POP_SAFETY_FIELD_DB' && env[k] === db)) return null;
  return {db, uid, roleKey};
}
export function fieldPage(url, env, uid) {
  return url?.pathname === '/open-world' && url.searchParams.size === 1 &&
    url.searchParams.get('pop-safety-field') === '1' && typeof uid === 'string' && fieldBinding(env)?.uid === uid;
}
export function createProtectedField({authorize, spaces} = {}) {
  if (typeof authorize !== 'function') return async () => off();
  return async (r, env) => {
    const url = new URL(r.url), allowed = fieldBinding(env);
    if (!allowed || url.pathname !== fieldPath) return off();
    const owner = (db, scope) => createSafetyField(db, {...scope, roleKey: allowed.roleKey}, spaces);
    const actions = Object.fromEntries(fieldCommands.map(op => [op,
      (db, scope, q) => owner(db, scope).action(op, q)]));
    const gateway = occupationPilotGateway({authorize: () => authorize(r, env),
      readView: (db, scope) => owner(db, scope).view(), actions});
    url.pathname = occupationPilotPath;
    return gateway(new Request(url, r), {XILE_DB: env.XILE_DB, POP_PILOT_DB: allowed.db,
      WORLD63_POP_PILOT_UID: allowed.uid, WORLD63_POP_PILOT_ACTIVE: fieldScope.mode,
      WORLD63_POP_PILOT_ID: fieldScope.pilotId, WORLD63_POP_PILOT_EPOCH: fieldScope.epoch});
  };
}
