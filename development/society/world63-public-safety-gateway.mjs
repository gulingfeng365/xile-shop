// Optional Worker entry. Only the host's existing session reader decides UID.
// Active, identity, exact epoch and a distinct, marked database are all required.
import {occupationPilotGateway, occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {createSafetyPilot, safetyCommands} from './world63-public-safety-pilot.mjs';
import {safetyScope} from './world63-public-safety-authority.mjs';

export const safetyPilotPath = '/api/world/world63/pop-safety-pilot';
const unavailable = () => Response.json({error: '公共安全试点未开放。'}, {status: 404, headers: {
  'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
  Vary: 'Cookie', 'Referrer-Policy': 'no-referrer'
}});

// Keep this gate independent of the gameplay bundle so the current host can
// reject inactive or ordinary requests before loading any occupation logic.
export function safetyBinding(env) {
  const db = env?.POP_SAFETY_PILOT_DB, uid = env?.WORLD63_POP_SAFETY_UID;
  if (env?.WORLD63_OWNER_ROLLOUT !== 'owner-approved-v1' || env.SOCIETY !== 'enabled' ||
      env.WORLD63_POP_SAFETY_ACTIVE !== safetyScope.mode ||
      env.WORLD63_POP_SAFETY_ID !== safetyScope.pilotId || env.WORLD63_POP_SAFETY_EPOCH !== safetyScope.epoch ||
      typeof uid !== 'string' || !uid.trim() || !db?.prepare || !db?.batch || !env.XILE_DB?.prepare ||
      Object.keys(env).some(k => k !== 'POP_SAFETY_PILOT_DB' && env[k] === db)) return null;
  return {db, uid};
}
export function safetyPage(url, env, uid) {
  return url?.pathname === '/open-world' && url.searchParams.size === 1 &&
    url.searchParams.get('pop-safety-pilot') === '1' && typeof uid === 'string' &&
    safetyBinding(env)?.uid === uid;
}

export function createProtectedSafetyPilot({authorize} = {}) {
  if (typeof authorize !== 'function') return async () => unavailable();
  const readView = (db, scope) => createSafetyPilot(db, scope).view();
  const actions = Object.fromEntries(safetyCommands.map(op => [op,
    (db, scope, q) => createSafetyPilot(db, scope).action(op, q)]));
  return async (request, env) => {
    const url = new URL(request.url);
    if (url.pathname !== safetyPilotPath) return unavailable();
    const b = safetyBinding(env);
    if (!b) return unavailable();
    url.pathname = occupationPilotPath;
    const api = occupationPilotGateway({authorize: () => authorize(request, env), readView, actions});
    return api(new Request(url, request), {
      XILE_DB: env.XILE_DB, POP_PILOT_DB: b.db, WORLD63_POP_PILOT_ID: safetyScope.pilotId,
      WORLD63_POP_PILOT_EPOCH: safetyScope.epoch, WORLD63_POP_PILOT_ACTIVE: safetyScope.mode,
      WORLD63_POP_PILOT_UID: b.uid
    });
  };
}
