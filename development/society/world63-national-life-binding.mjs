// The dedicated model runner and the six-owner assembly use the same
// authoritative processed clock. Neither can set the clock or pay a user.
import {readClock} from './worker.mjs';
import {readFormalProcessedClockContract} from './world63-formal-world-catchup.mjs';

export const readSchedulerClock=env=>readFormalProcessedClockContract(env,{readClock});
export const nationalAssemblyAuthority=Symbol('compose verified national work owners');

// The simulation module is built separately. A host may opt into model
// progress without authorizing appointments, wages, player writes or even
// publication of the aggregate feed. Never accept caller-supplied time.
export async function bindClockedNationalLife(env,life,inputs,authority){
 const db=env?.XILE_DB,archive=env?.WORLD63_NATIONAL_LIFE_ARCHIVE,root=env?.WORLD63_NATIONAL_LIFE_SOURCE;
 const enabled=()=>authority===nationalAssemblyAuthority&&inputs?.enabled===true&&db&&env.XILE_DB===db&&
  env.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.WORLD63_DUAL_PHASE==='cutover-v1'&&
  env.WORLD63_NATIONAL_LIFE_PROGRESS==='owner-approved-model-day-v1'&&archive&&env.WORLD63_NATIONAL_LIFE_ARCHIVE===archive&&
  root===env.WORLD63_NATIONAL_LIFE_SOURCE&&root===inputs.root;
 if(!enabled()||typeof life?.createNationalLifeHost!=='function'||!life.nationalLifeHostAuthority)return null;
 const readProcessedClock=async()=>enabled()?readSchedulerClock(env):null;
 const h=await readProcessedClock();
 if(!h?.ok||!enabled())return null;
 return life.createNationalLifeHost({epochId:h.epochId,epochAt:h.epochAt,root,archive,readProcessedClock,
  catalogue:inputs.catalogue,loadSource:inputs.loadSource,get enabled(){return Boolean(enabled())}},life.nationalLifeHostAuthority);
}
