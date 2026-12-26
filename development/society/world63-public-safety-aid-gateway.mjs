// A separate, disabled-by-default host contract. The ordinary district route
// retains its single-district denial. No endpoint grants an agreement.
import {occupationPilotGateway, occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {agreementType} from './world63-public-safety-aid-authority.mjs';
import {shiftScope} from './world63-public-safety-shift-authority.mjs';
import {createMutualAid} from './world63-public-safety-mutual-aid.mjs';

export const aidPath = '/api/world/world63/pop-safety-aid';
const off = () => Response.json({error:'同城应援试点未开放。'}, {status:404,headers:{
  'Cache-Control':'private, no-store',Vary:'Cookie','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'
}});
export const aidCommands = Object.freeze(['shift-apply','shift-start','shift-commute','shift-wait','shift-check-in',
  'start-patrol','walk-patrol','log-patrol','advance-watch','reporter-walk','call-help','intake-call',
  'request-aid','approve-aid','withdraw-aid','offer-handover','accept-handover','relay-call',
  'review-call','dispatch-call','exit-station','depart-call','walk-field','arrive-call','assist-call',
  'resolve-call','return-station','walk-back','sign-return']);
export function aidBinding(env) {
  const db = env?.POP_SAFETY_AID_DB, uid = env?.WORLD63_POP_SAFETY_AID_UID;
  if (env?.SOCIETY !== 'enabled' || env.WORLD63_OWNER_ROLLOUT !== 'owner-approved-v1' ||
      env.WORLD63_POP_SAFETY_AID_ID !== shiftScope.pilotId || env.WORLD63_POP_SAFETY_AID_EPOCH !== shiftScope.epoch ||
      env.WORLD63_POP_SAFETY_AID_ACTIVE !== shiftScope.mode || env.WORLD63_POP_SAFETY_AID_SCENE !== shiftScope.sceneVersion ||
      env.WORLD63_POP_SAFETY_AID_RULE !== agreementType ||
      !db?.prepare || !db.batch || !env.XILE_DB?.prepare || typeof uid !== 'string' || !uid.trim() ||
      Object.keys(env).some(k => k !== 'POP_SAFETY_AID_DB' && env[k] === db)) return null;
  return {db,uid};
}
export function aidPage(url, env, uid) {
  return url?.pathname === '/open-world' && url.searchParams.size === 1 &&
    url.searchParams.get('pop-safety-aid') === '1' && typeof uid === 'string' && aidBinding(env)?.uid === uid;
}
export function createProtectedAid({authorize} = {}, api) {
  if (typeof authorize !== 'function' || api?.multiSceneVersion !== shiftScope.sceneVersion)
    return async () => off();
  const owner = db => createMutualAid(db,shiftScope,api);
  const actions = Object.fromEntries(aidCommands.map(op => [op,(db,_,q) => owner(db).action(op,q)]));
  return async (r,env) => {
    const url = new URL(r.url), binding = aidBinding(env);
    if (url.pathname !== aidPath || !binding) return off();
    const gateway = occupationPilotGateway({authorize:() => authorize(r,env),readView:db => owner(db).view(),actions});
    url.pathname = occupationPilotPath;
    return gateway(new Request(url,r),{XILE_DB:env.XILE_DB,POP_PILOT_DB:binding.db,
      WORLD63_POP_PILOT_ACTIVE:shiftScope.mode,WORLD63_POP_PILOT_UID:binding.uid,
      WORLD63_POP_PILOT_ID:shiftScope.pilotId,WORLD63_POP_PILOT_EPOCH:shiftScope.epoch});
  };
}
