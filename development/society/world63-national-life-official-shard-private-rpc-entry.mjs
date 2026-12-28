// OPTIONAL source-only fallback wrapper for a generated import-shard.mjs.
// Do not include in the live cron owner without explicit permission and a
// new pinned artifact. No public HTTP write route; named service binding only.
import {WorkerEntrypoint} from 'cloudflare:workers';
import {importOnly} from './import-shard.mjs';
export {default} from './import-shard.mjs';
const approved=(env,request)=>env?.WORLD63_NATIONAL_LIFE_IMPORT_RPC==='owner-approved-private-shard-one-shot-v1'&&
 request&&Object.keys(request).length===3&&request.kind==='national-life-import-shard-v1'&&
 request.root===env.WORLD63_NATIONAL_LIFE_SOURCE&&/^[a-f0-9]{64}$/.test(request.root)&&
 Number.isSafeInteger(request.shard)&&[0,1,2].includes(request.shard)&&String(request.shard)===env.WORLD63_NATIONAL_LIFE_IMPORT_SHARD&&
 env.WORLD63_NATIONAL_LIFE_IMPORT==='owner-approved-original-source-shard-v1';
export class ImportShardControl extends WorkerEntrypoint {
 async runOnce(request){
  if(!approved(this.env,request))return {ok:false,code:'disabled-or-scope-mismatch',formal:false};
  // Calls exact generated shard function with native R2 conditional create and
  // original readback verification. No client-supplied keys, time, identities or data.
  try{const result=await importOnly(this.env);return result?{ok:true,...result}:{ok:false,code:'not-admitted',formal:false}}
  catch(error){return {ok:false,code:'original-import-failed',reason:String(error?.message??error).slice(0,100),formal:false}}
 }
}

