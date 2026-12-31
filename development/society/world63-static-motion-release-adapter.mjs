// Default-off internal static motion release bridge. The builder supplies the
// digest of the exact compiled map closure, never a browser/request parameter.
import {formalMotionTopologyV2,createStaticMotionReanchorOwner,staticMotionReanchorAuthority} from './world63-static-motion-reanchor-candidate.mjs';
const g10N=x=>Number.isSafeInteger(x)&&x>=0,g10H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const g10Table='world63_formal_motion_static_revision_v1';
const g10Mode='owner-approved-static-motion-v2';
const g10Fronts="(SELECT json_group_array(json_object('firm',CAST(f.entity_id AS INTEGER),'city',json_extract(f.body,'$.city'),'sector',json_extract(f.body,'$.sector'),'name',json_extract(f.body,'$.name'),'form',json_extract(f.body,'$.form'),'open',json_extract(f.body,'$.open'),'sealed',json_extract(f.body,'$.sealed'),'sites',json(json_extract(f.body,'$.sites')))) FROM society_entities f WHERE f.kind='firms' AND json_type(f.body,'$.sites')='array' AND json_array_length(f.body,'$.sites')>0)";
const g10Get=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const g10Current='a.revision=(SELECT MAX(z.revision) FROM '+g10Table+' z WHERE z.epoch_id=a.epoch_id AND z.epoch_at=a.epoch_at)';
const g10Geometry="EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.works') IS a.works AND json_extract(w.body,'$.development') IS a.development AND "+g10Fronts+" IS a.fronts)";
const g10Same=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]);
const g10Fields=['phase','epochId','epochAt','topologyHash','staticMapRevision','revision','releaseProof'];
const g10Closed=Object.freeze({phase:'blocked'});
function g10StaticMetaValid(m){
 return !!m&&typeof m==='object'&&!Array.isArray(m)&&typeof m.epochId==='string'&&m.epochId.length>0&&g10N(m.epochAt)&&
  (m.phase==='prepared-legacy'||m.phase==='active'&&g10H(m.topologyHash)&&g10H(m.staticMapRevision)&&g10N(m.revision)&&m.revision>0&&g10H(m.releaseProof));
}
export function combineStaticMotionFences(a,b){
 if(!a)return b??null;if(!b)return a;
 if(typeof a.sql!=='string'||typeof b.sql!=='string'||!Array.isArray(a.bind)||!Array.isArray(b.bind))throw Error('invalid motion release fence');
 return {sql:'('+a.sql+') AND ('+b.sql+')',bind:[...a.bind,...b.bind]};
}
export function staticMotionContextFence(proof){
 const m=proof?.staticMotionFence;
 if(m===undefined)return null;
 if(!g10StaticMetaValid(m)||proof.epochId!==m.epochId||proof.epochAt!==m.epochAt)throw Error('invalid static motion release proof');
 if(m.phase==='prepared-legacy')return {sql:'NOT EXISTS(SELECT 1 FROM '+g10Table+' a WHERE a.epoch_id=? AND a.epoch_at=?)',bind:[m.epochId,m.epochAt]};
 if(proof.topologyHash!==m.topologyHash)throw Error('motion topology release mismatch');
 return {sql:'EXISTS(SELECT 1 FROM '+g10Table+' a WHERE a.epoch_id=? AND a.epoch_at=? AND a.revision=? AND a.static_map_revision=? AND a.topology_hash=? AND a.release_proof=? AND '+g10Current+' AND '+g10Geometry+')',
  bind:[m.epochId,m.epochAt,m.revision,m.staticMapRevision,m.topologyHash,m.releaseProof]};
}
export async function checkStaticMotionFence(db,proof){
 try{const f=staticMotionContextFence(proof);return !f||((await g10Get(db,'SELECT 1 ok WHERE '+f.sql,...f.bind))?.ok===1)}catch{return false}
}
export function createStaticMotionReleaseRuntime(compiledStaticMapRevision=null){
 if(compiledStaticMapRevision!==null&&!g10H(compiledStaticMapRevision))throw Error('invalid compiled static revision');
 async function resolve(env,row){
  const db=env?.XILE_DB,requested=env?.WORLD63_STATIC_MOTION_ACTIVE;
  if(!db?.prepare||typeof row?.epochId!=='string'||!g10N(row.epochAt))return g10Closed;
  if(requested!==undefined&&requested!==null&&requested!==''&&requested!==g10Mode)return g10Closed;
  try{
   const table=await g10Get(db,"SELECT 1 ok FROM sqlite_schema WHERE type='table' AND name=?",g10Table);
   if(table?.ok!==1)return requested===g10Mode?g10Closed:{phase:'legacy',epochId:row.epochId,epochAt:row.epochAt};
   const a=await g10Get(db,'SELECT * FROM '+g10Table+' WHERE epoch_id=? AND epoch_at=? ORDER BY revision DESC LIMIT 1',row.epochId,row.epochAt);
   if(!a)return requested===g10Mode?g10Closed:{phase:'prepared-legacy',epochId:row.epochId,epochAt:row.epochAt};
   // No fail-open after activation, even when Worker configuration is stale.
   if(requested!==g10Mode||!g10H(compiledStaticMapRevision)||a.static_map_revision!==compiledStaticMapRevision||
    !g10N(a.revision)||!a.revision||!g10H(a.release_proof)||a.works!==row.works||a.development!==row.development||a.fronts!==row.fronts)return g10Closed;
   const digest=await formalMotionTopologyV2({staticMapRevision:compiledStaticMapRevision,epochId:row.epochId,epochAt:row.epochAt,works:row.works?JSON.parse(row.works):{},development:row.development?JSON.parse(row.development):{},fronts:JSON.parse(row.fronts)});
   if(!digest||digest.topologyHash!==a.topology_hash)return g10Closed;
   return {phase:'active',epochId:row.epochId,epochAt:row.epochAt,topologyHash:a.topology_hash,staticMapRevision:compiledStaticMapRevision,revision:a.revision,releaseProof:a.release_proof};
  }catch{return g10Closed}
 }
 const equal=(a,b)=>g10Same(a,b,g10Fields)&&a.phase!=='blocked';
 const contextFields=(release)=>{
  if(release?.phase==='legacy')return {source:'formal-motion-context-v1'};
  if(!g10StaticMetaValid(release))return null;
  const staticMotionFence=Object.freeze({...release});
  return release.phase==='active'?{source:'formal-motion-context-v2',staticMapRevision:release.staticMapRevision,staticMotionFence}:{source:'formal-motion-context-v1',staticMotionFence};
 };
 const matches=(release,q)=>release?.phase==='legacy'?q?.source==='formal-motion-context-v1'&&q.staticMotionFence===undefined:
   !!q?.staticMotionFence&&equal(release,q.staticMotionFence);
 async function reanchor(env,uid,expected,requestId,q,refresh){
  if(env?.WORLD63_STATIC_MOTION_ACTIVE!==g10Mode||q?.source!=='formal-motion-context-v2'||!g10StaticMetaValid(q.staticMotionFence)||q.staticMapRevision!==compiledStaticMapRevision||!await checkStaticMotionFence(env.XILE_DB,q)||typeof refresh!=='function')return {ok:false,code:'static-reanchor-owner-not-open',writes:0};
  const owner=createStaticMotionReanchorOwner({enabled:true,staticMapRevision:compiledStaticMapRevision,readCurrentContext:refresh});
  return owner.reanchor(env,uid,{expectedSeq:expected,requestId},staticMotionReanchorAuthority);
 }
 return Object.freeze({compiledStaticMapRevision,resolve,equal,contextFields,matches,reanchor,check:checkStaticMotionFence,topology:formalMotionTopologyV2,contextFence:staticMotionContextFence,combine:combineStaticMotionFences});
}
// Build-time default OFF. The packed composer binds the one exact static
// digest proven by #1206; source default alone cannot activate revision v2.
export const staticMotionReleaseRuntime=createStaticMotionReleaseRuntime(null);