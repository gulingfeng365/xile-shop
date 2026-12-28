// Dedicated owner module for an existing, explicitly authorized trigger.
// No HTTP endpoint, trigger registration, D1 writes or client-selected day.
// The ordinary game worker and its schedules do not import this entry.
import {bindClockedNationalLife,nationalAssemblyAuthority} from './world63-national-life-binding.mjs';
import {createNationalLifeHost,nationalLifeHostAuthority} from './world63-national-life-host.mjs';
import {parseBytes,fingerprint} from './world63-national-life-checkpoint.mjs';
export {createNationalLife,nationalLifeAuthority,createNationalLifeHost,nationalLifeHostAuthority} from './world63-national-life-host.mjs';

export const nationalLifeBatchAuthority=Symbol('bounded model settlement');
const moduleApi={createNationalLifeHost,nationalLifeHostAuthority};
const stopped=code=>({ok:false,formal:false,code});
const approved=env=>env?.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&
 env.WORLD63_DUAL_PHASE==='cutover-v1'&&env.WORLD63_NATIONAL_LIFE_PROGRESS==='owner-approved-model-day-v1'&&
 env.WORLD63_NATIONAL_LIFE_SCHEDULED==='owner-approved-model-batches-v1';
const maxSteps=12,maxResidents=2500000;
let inFlight=false;

// One invocation can settle at most 12 districts. Yield after the largest
// district or a national close to bound memory, I/O and CPU per invocation.
// The durable cursor, not a message or event timestamp, selects every step.
export async function runNationalLifeBatch(env,authority){
 if(authority!==nationalLifeBatchAuthority||!approved(env))return stopped('disabled');
 if(inFlight)return stopped('busy');
 const inputs=env.WORLD63_NATIONAL_LIFE_INPUTS,root=env.WORLD63_NATIONAL_LIFE_SOURCE;
 const db=env.XILE_DB,archive=env.WORLD63_NATIONAL_LIFE_ARCHIVE,clock=env.WORLD_CLOCK;
 if(!inputs?.get||!db?.prepare||!archive?.get||!archive.put||!clock?.fetch||
  typeof root!=='string'||!/^[a-f0-9]{64}$/.test(root))return stopped('unconfigured');
 const active=()=>approved(env)&&env.WORLD63_NATIONAL_LIFE_INPUTS===inputs&&env.WORLD63_NATIONAL_LIFE_SOURCE===root&&
  env.XILE_DB===db&&env.WORLD63_NATIONAL_LIFE_ARCHIVE===archive&&env.WORLD_CLOCK===clock;
 async function read(name,limit){
  if(!active())throw Error('disabled');
  const object=await inputs.get('national-life-inputs/'+root+'/'+name);
  if(!active()||!Number.isSafeInteger(object?.size)||object.size<=0||object.size>limit)throw Error('missing-input');
  const bytes=new Uint8Array(await object.arrayBuffer());
  if(!active()||bytes.byteLength!==object.size)throw Error('bad-input');
  return bytes;
 }
 inFlight=true;
 try{
  const raw=await read('catalogue.json',512*1024);
  if(await fingerprint(raw)!==root||!active())return stopped('invalid-catalogue');
  const catalogue=parseBytes(raw);
  const host=await bindClockedNationalLife(env,moduleApi,{root,catalogue,get enabled(){return active()},
   loadSource:district=>read('districts/'+district+'.json',4*1024*1024)},nationalAssemblyAuthority);
  if(!host||!active())return stopped('clock-unavailable');
  let residents=0,steps=0,last;
  do{
   last=await host.step();
   if(!active())return stopped('disabled');
   if(!last.ok)return last;
   if(last.code!=='district-settled')break;
   steps++;
   const row=catalogue.rows.find(r=>r.district===last.district);
   residents+=row.population;
   if(row.population>=1000000||last.offset===296)break;
  }while(steps<maxSteps&&residents<maxResidents);
  return {...last,steps,residents};
 }catch{return stopped('unconfirmed-batch')}
 finally{inFlight=false}
}

export default {
 async scheduled(_event,env){
  if(!approved(env))return;
  const result=await runNationalLifeBatch(env,nationalLifeBatchAuthority);
  if(!result.ok&&!['clock-unavailable','clock-changed','busy','disabled'].includes(result.code))
   throw Error('national life: '+result.code);
 }
};
