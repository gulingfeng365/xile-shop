// Node only. Never accept a path, an existing database, or a deployment binding.
import {sandbox} from './preview.mjs';
export const isolatedDayAuthority=Symbol('isolated in-memory plan fixture only');
export function createIsolatedDayFixture(daily,authority){
 if(authority!==isolatedDayAuthority||typeof daily?.scheduleFormalNpcDay!=='function'||typeof daily.formalDailyPlanAuthority!=='symbol')return null;
 const env=sandbox(),db=env.XILE_DB,raw=env.db;
 Object.freeze(db);
 return {env,close:()=>raw.close(),async schedule(q,readers,permission){
  if(permission!==isolatedDayAuthority||env.XILE_DB!==db||env.db!==raw)return {ok:false,code:'isolated-only'};
  return daily.scheduleFormalNpcDay({...env,XILE_DB:db},q,readers,daily.formalDailyPlanAuthority);
 }};
}
