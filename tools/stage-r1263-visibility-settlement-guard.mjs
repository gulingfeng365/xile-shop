// Exact R1263 source-only callback repair; no clock, transaction, game or deployment.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const originalSociety='e11644c0db295577afe8a6b98d5041eef47f66c02a7b6f4a137a90a3eb8cb27e';
export const candidateSociety='e81ed9910fc925cd164c084b2072f0589206dcb67fef4491be876987225153ba';
const before=" document.addEventListener('visibilitychange',()=>{\n  if(!document.hidden&&!data?.me.incident&&(data?.me.work||data?.me.assignment)&&!data.paused)sync({type:'pulse'})\n });";
const after=" document.addEventListener('visibilitychange',()=>{\n  // Foreground recovery is not itself a settlement command. Reuse the\n  // existing heartbeat policy for an actual career/assignment, never a\n  // completed or exhausted retained work record. Other wake reads remain.\n  if((data?.me.work||data?.me.assignment)&&automaticSocietyRefresh(data,{\n   officialNational:world63OwnerPlay,readOnly:world63ReadOnly,hidden:document.hidden,syncAfterError\n  })==='pulse')sync({type:'pulse'})\n });";
export function stageR1263VisibilitySettlementGuard(raw){
 if(typeof raw!=='string'||sha(raw)!==originalSociety||raw.split(before).length!==2)throw Error('exact R1263 society leaf required');
 const source=raw.replace(before,()=>after);
 if(source.split(after).length!==2||source.replace(after,()=>before)!==raw||sha(source)!==candidateSociety)throw Error('exact source inverse');
 return Object.freeze({source,parent:originalSociety,candidate:candidateSociety,sourceOnly:true,formalWrites:0,mayDeploy:false});
}
export function extractVisibilitySettlementGuard(raw){
 const anchor=raw.includes(after)?after:before;
 if(raw.split(anchor).length!==2)throw Error('exact callback missing');
 const start=raw.indexOf('export function automaticSocietyRefresh('),end=raw.indexOf('export function createSocietyAutomaticRefreshTick(',start);
 if(start<0||end<0)throw Error('automatic refresh policy missing');
 return {policy:raw.slice(start,end).replace('export function','function'),listener:anchor};
}
