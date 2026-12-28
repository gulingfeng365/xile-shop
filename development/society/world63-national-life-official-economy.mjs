// Private model-economy service capability. The existing #1482 host owns
// archive selection and processed clock. No progress/write method is exposed.
import {adaptLifeEnvironment} from './world63-national-life-official-host.mjs';
import {readSchedulerClock} from './world63-national-life-binding.mjs';
import {lifeNamespace,lifeReportMode} from './world63-national-life-report.mjs';
import {fingerprint,parseBytes} from './world63-national-life-checkpoint.mjs';
import {readModelEconomicFrame,modelEconomicArchiveAuthority} from './world63-economy-model-source.mjs';
export const officialModelEconomyAuthority=Symbol('private model economics RPC');
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const keys=['epochId','epochAt','worldVersion','worldMs','root'];
const valid=q=>q&&Object.keys(q).length===keys.length&&keys.every(k=>Object.hasOwn(q,k))&&
 /^national-initial-world\.formal\.v[12]$/.test(q.epochId)&&[q.epochAt,q.worldVersion,q.worldMs].every(nat)&&
 q.worldVersion>0&&q.worldMs>=q.epochAt&&typeof q.root==='string'&&/^[a-f0-9]{64}$/.test(q.root);
export async function readOfficialModelEconomy(env,query,authority,{clock=readSchedulerClock,frame=readModelEconomicFrame}={}){
 if(authority!==officialModelEconomyAuthority||!valid(query))return null;
 const active=()=>env?.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.WORLD63_DUAL_PHASE==='cutover-v1'&&
 env.WORLD63_NATIONAL_LIFE_VIEW===lifeReportMode&&env.WORLD63_NATIONAL_LIFE_SOURCE===query.root&&
 env.WORLD63_NATIONAL_LIFE_EPOCH_ID===query.epochId&&env.WORLD63_NATIONAL_LIFE_EPOCH_AT===String(query.epochAt);
 if(!active())return null;
 const effective=adaptLifeEnvironment(env);
 if(!effective)return null;
 const archive=effective.WORLD63_NATIONAL_LIFE_ARCHIVE;
 const same=h=>h?.ok===true&&h.source==='formal-committed-processed-clock-v1'&&h.epochId===query.epochId&&
 h.epochAt===query.epochAt&&h.worldVersion===query.worldVersion&&h.processedWorldMs===query.worldMs;
 try{
  const h=await clock(effective);if(!active()||!same(h))return null;
  const scope={...h,root:query.root},prefix=lifeNamespace(scope,query.root);
  if(!prefix)return null;
  const file=await archive.get(prefix+'progress');
  if(!active()||!file||file.size<1||file.size>2048)return null;
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(bytes.length!==file.size||await fingerprint(bytes)!==file.customMetadata?.digest||!active())return null;
  const p=parseBytes(bytes);
  const m=await frame(archive,scope,p,active,modelEconomicArchiveAuthority);
  if(!m||!active()||!same(await clock(effective))||!active())return null;
  return {schema:'xl5-official-model-economy-rpc-v1',formal:false,modelOnly:true,readOnly:true,head:{...query},model:m};
 }catch{return null}
}
