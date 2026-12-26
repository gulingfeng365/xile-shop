// Single, opt-in combined owner. Dedicated new D1 only. Existing pilot
// bindings, site authorization, account data and HTTP routes are untouched.
import {occupationPilotGateway,occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {aidCommands} from './world63-public-safety-aid-gateway.mjs';
import {agreementType} from './world63-public-safety-aid-authority.mjs';
import {shiftScope} from './world63-public-safety-shift-authority.mjs';
import {jointCommands} from './world63-public-safety-command-response.mjs';
import {fieldOperations} from './world63-public-safety-field-operations.mjs';
import {commandVersion} from './world63-public-safety-command-authority.mjs';
import {createSafetyCommand} from './world63-public-safety-command.mjs';

export const commandPath = '/api/world/world63/pop-safety-command';
const commands = [...aidCommands,...jointCommands,'release-watch','walk-home','command-begin','command-watch','command-visit',
  'command-home','command-apply','command-start','command-commute','command-sign','command-register',
  'command-audit','command-leave','command-back',...fieldOperations.map(op => 'command-'+op)];
const off = () => Response.json({error:'综合勤务试点未开放。'},{status:404,headers:{
  'Cache-Control':'private, no-store',Vary:'Cookie','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'
}});
export function commandBinding(env) {
  const db = env?.POP_SAFETY_COMMAND_DB, uid = env?.WORLD63_POP_SAFETY_COMMAND_UID;
  if (env?.SOCIETY !== 'enabled' || env.WORLD63_OWNER_ROLLOUT !== 'owner-approved-v1' ||
      env.WORLD63_POP_SAFETY_COMMAND_ID !== shiftScope.pilotId ||
      env.WORLD63_POP_SAFETY_COMMAND_EPOCH !== shiftScope.epoch ||
      env.WORLD63_POP_SAFETY_COMMAND_ACTIVE !== shiftScope.mode ||
      env.WORLD63_POP_SAFETY_COMMAND_SCENE !== shiftScope.sceneVersion ||
      env.WORLD63_POP_SAFETY_COMMAND_RULE !== agreementType ||
      env.WORLD63_POP_SAFETY_COMMAND_VERSION !== commandVersion ||
      !db?.prepare || !db.batch || !env.XILE_DB?.prepare || typeof uid !== 'string' || !uid.trim() ||
      Object.keys(env).some(k => k !== 'POP_SAFETY_COMMAND_DB' && env[k] === db)) return null;
  return {db,uid};
}
export function commandPage(url,env,uid) {
  return url?.pathname === '/open-world' && url.searchParams.size === 1 &&
    url.searchParams.get('pop-safety-command') === '1' && typeof uid === 'string' && commandBinding(env)?.uid === uid;
}
export function createProtectedCommand({authorize} = {},api,spaces) {
  if (typeof authorize !== 'function' || api?.multiSceneVersion !== shiftScope.sceneVersion ||
      typeof spaces?.workplaceSpace !== 'function') return async () => off();
  const owner = db => createSafetyCommand(db,shiftScope,api,spaces);
  const actions = Object.fromEntries(commands.map(op => [op,(db,_,q) => owner(db).action(op,q)]));
  return async (r,env) => {
    const url = new URL(r.url), binding = commandBinding(env);
    if (url.pathname !== commandPath || !binding) return off();
    const gateway = occupationPilotGateway({authorize:() => authorize(r,env),readView:db => owner(db).view(),actions});
    url.pathname = occupationPilotPath;
    return gateway(new Request(url,r),{XILE_DB:env.XILE_DB,POP_PILOT_DB:binding.db,
      WORLD63_POP_PILOT_ACTIVE:shiftScope.mode,WORLD63_POP_PILOT_UID:binding.uid,
      WORLD63_POP_PILOT_ID:shiftScope.pilotId,WORLD63_POP_PILOT_EPOCH:shiftScope.epoch});
  };
}
