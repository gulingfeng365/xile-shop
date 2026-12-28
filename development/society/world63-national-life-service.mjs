// Dedicated owner module for an existing, explicitly authorized trigger.
// No HTTP endpoint, trigger registration, D1 writes or client-selected day.
// The ordinary game worker and its schedules do not import this entry.
import {bindClockedNationalLife,nationalAssemblyAuthority} from './world63-national-life-binding.mjs';
import {createNationalLife,nationalLifeAuthority,createNationalLifeHost,nationalLifeHostAuthority} from './world63-national-life-host.mjs';
import {validJourney} from './world63-national-life-traveller.mjs';
import {lifeFamilyMode,validModelPlace} from './world63-national-life-family.mjs';
import {lifeNamespace,lifeReportMode} from './world63-national-life-report.mjs';
import {validLifeProgress} from './world63-national-life-closure.mjs';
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
 inFlight=true;
 try{
  const sources=await loadInputs(inputs,root,active);
  if(!sources)return stopped('invalid-catalogue');
  const {catalogue}=sources;
  const host=await bindClockedNationalLife(env,moduleApi,sources,nationalAssemblyAuthority);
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

async function loadInputs(inputs,root,active){
 async function read(name,limit){
  if(!active())throw Error('disabled');
  const object=await inputs.get('national-life-inputs/'+root+'/'+name);
  if(!active()||!Number.isSafeInteger(object?.size)||object.size<=0||object.size>limit)throw Error('missing-input');
  const bytes=new Uint8Array(await object.arrayBuffer());
  if(!active()||bytes.byteLength!==object.size)throw Error('bad-input');
  return bytes;
 }
 const raw=await read('catalogue.json',512*1024);
 if(await fingerprint(raw)!==root||!active())return null;
 return {root,catalogue:parseBytes(raw),get enabled(){return active()},
  loadSource:district=>read('districts/'+district+'.json',4*1024*1024)};
}

// Private service binding only. No user-controlled archive keys or direct
// access to the simulation runner. A caller can only read the last sealed
// day, and only while its independently published pointer is still current.
export const nationalFamilyAuthority=Symbol('read anonymous daily family');
export async function readNationalFamily(env,q,authority){
 if(authority!==nationalFamilyAuthority||inFlight||!q||!validModelPlace(q.place)||
  !Number.isSafeInteger(q.day)||q.day<1||
  !/^[a-f0-9]{64}$/.test(q.closedHash))return null;
 const {epochId,epochAt,root,day,closedHash,district,place,local,minute,group,after}=q;
 const moving=local===undefined;
 if(moving?!validJourney(q):!Number.isSafeInteger(local)||local<1||[group,minute,after].some(k=>k!==undefined))return null;
 const prefix=lifeNamespace({epochId,epochAt},root),archive=env?.WORLD63_NATIONAL_LIFE_ARCHIVE;
 const inputs=env?.WORLD63_NATIONAL_LIFE_INPUTS;
 const active=()=>env.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&
  env.WORLD63_DUAL_PHASE==='cutover-v1'&&env.WORLD63_NATIONAL_LIFE_VIEW===lifeReportMode&&
  env.WORLD63_NATIONAL_LIFE_HOUSEHOLDS===lifeFamilyMode&&env.WORLD63_NATIONAL_LIFE_SOURCE===root&&
  env.WORLD63_NATIONAL_LIFE_ARCHIVE===archive&&env.WORLD63_NATIONAL_LIFE_INPUTS===inputs;
 if(!prefix||!archive?.get||!inputs?.get||!active())return null;
 async function current(){
  if(!active())return false;
  const file=await archive.get(prefix+'progress');
  if(!file?.size||file.size>2048||!active())return false;
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(bytes.length!==file.size||await fingerprint(bytes)!==file.customMetadata?.digest)return false;
  const p=parseBytes(bytes);
  return active()&&validLifeProgress(p,{root,epochId,epochAt})&&p.closedHash===closedHash&&p.day===day+1&&!p.offset;
 }
 inFlight=true;
 try{
  if(!await current())return null;
  const sources=await loadInputs(inputs,root,active);
  const row=sources?.catalogue.rows.find(r=>r.district===district);
  if(!row||(moving?after>=row.population:local>row.population))return null;
  const reader=await createNationalLife({root,catalogue:sources.catalogue,loadSource:sources.loadSource,
   get enabled(){return active()},archive:{get:key=>archive.get(prefix+key)}},nationalLifeAuthority);
  const view=await reader.openDistrict(day,district,closedHash);
  const family=moving?view.travellerAt(place,minute,group,after):view.familyAt(place,local);
  if(!family||!await current())return null;
  return {epochId,epochAt,root,closedHash,family,...(moving?{journey:{group,minute,after}}:{})};
 }catch{return null}
 finally{inFlight=false}
}
