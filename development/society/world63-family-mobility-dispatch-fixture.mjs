// An isolated dual-phase source driven by the fixture's processed head.
import {createFamilyDispatch,familyDispatchAuthority} from './world63-family-mobility-dispatch.mjs';
export function dispatchFixture(db){
 const controls={paused:false,lag:125,revision:3};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  XILE_DB:db,WORLD_CLOCK:{async fetch(){
   const {ms}=await db.prepare("SELECT json_extract(body,'$.now') ms FROM society_world").first();
   return Response.json({protocol:'world63-dual-phase-v1',worldMs:ms+controls.lag,motionMs:ms,
    revision:controls.revision,paused:controls.paused,rate:controls.paused?0:1.5});
  }}};
 const host=createFamilyDispatch({manifestId:'test'},familyDispatchAuthority);
 const step=(kind='buyer',city=null)=>host.step(env,{kind,city});
 const jobs=async()=>(await db.prepare('SELECT kind,city,ready,revision,attempts,last_result FROM world63_family_dispatch_v1 ORDER BY id').all()).results;
 return {env,controls,host,step,jobs};
}
