// Independent multiscene opt-in. No fallback to the original pilot store.
// The host supplies a session reader and the exact #534 adapter at build time.
import {occupationPilotGateway, occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {createShiftPilot} from './world63-public-safety-shifts.mjs';
import {shiftScope} from './world63-public-safety-shift-authority.mjs';
export const shiftPath = '/api/world/world63/pop-safety-shifts';
const off = () => Response.json({error: '轮班试点未开放。'}, {status: 404, headers: {
  'Cache-Control': 'private, no-store', Vary: 'Cookie', 'X-Content-Type-Options': 'nosniff'
}});
const commands = ['shift-apply','shift-start','shift-commute','shift-wait','shift-check-in',
  'reporter-walk','call-help','call-hazard','call-property','intake-call','relay-call',
  'review-call','dispatch-call','exit-station','depart-call','walk-field','arrive-call','assist-call',
  'resolve-call','return-station','walk-back','sign-return','start-patrol','walk-patrol','log-patrol',
  'advance-watch','offer-handover','accept-handover','release-watch','walk-home'];
export function shiftBinding(env) {
  const db = env?.POP_SAFETY_SHIFTS_DB, uid = env?.WORLD63_POP_SAFETY_SHIFTS_UID;
  if (env?.SOCIETY !== 'enabled' || env.WORLD63_OWNER_ROLLOUT !== 'owner-approved-v1' ||
      env.WORLD63_POP_SAFETY_SHIFTS_ID !== shiftScope.pilotId ||
      env.WORLD63_POP_SAFETY_SHIFTS_EPOCH !== shiftScope.epoch ||
      env.WORLD63_POP_SAFETY_SHIFTS_ACTIVE !== shiftScope.mode ||
      env.WORLD63_POP_SAFETY_SHIFTS_SCENE !== shiftScope.sceneVersion ||
      !db?.prepare || !db?.batch || !env.XILE_DB?.prepare || typeof uid !== 'string' || !uid.trim() ||
      Object.keys(env).some(k => k !== 'POP_SAFETY_SHIFTS_DB' && env[k] === db)) return null;
  return {db,uid};
}
export function shiftPage(url, env, uid) {
  return url?.pathname === '/open-world' && url.searchParams.size === 1 &&
    url.searchParams.get('pop-safety-shifts') === '1' && typeof uid === 'string' &&
    shiftBinding(env)?.uid === uid;
}
export function createProtectedShifts({authorize} = {}, api) {
  if (typeof authorize !== 'function' || api?.multiSceneVersion !== shiftScope.sceneVersion)
    return async () => off();
  const owner = db => createShiftPilot(db, shiftScope, api);
  const actions = Object.fromEntries(commands.map(op => [op, (db, _, q) => owner(db).action(op,q)]));
  return async (r, env) => {
    const url = new URL(r.url);
    if (url.pathname !== shiftPath) return off();
    const b = shiftBinding(env);
    if (!b) return off();
    url.pathname = occupationPilotPath;
    const gateway = occupationPilotGateway({authorize: () => authorize(r,env),
      readView: db => owner(db).view(), actions});
    return gateway(new Request(url,r), {XILE_DB: env.XILE_DB, POP_PILOT_DB: b.db,
      WORLD63_POP_PILOT_ACTIVE: shiftScope.mode, WORLD63_POP_PILOT_UID: b.uid,
      WORLD63_POP_PILOT_ID: shiftScope.pilotId, WORLD63_POP_PILOT_EPOCH: shiftScope.epoch});
  };
}
