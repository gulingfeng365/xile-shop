// A private read-side readiness probe for a future motion owner. It grants
// neither movement nor game effects, exposes no IDs, and mounts no endpoint.
export const isolatedLakeActionReadinessPolicy=Object.freeze({mode:'isolated-lake-action-readiness-v1'});
const no=reason=>Object.freeze({ready:false,reason,maySettle:false});
const key=v=>typeof v==='string'&&/^[A-Za-z0-9:._-]{1,128}$/.test(v);
const count=v=>Number.isSafeInteger(v)&&v>0;
const scope=['authorityId','entityId','uid','cid','sessionBinding','generation','worldEpoch','epochWorldMs','topologyVersion',
 'version','fence','controlRevision','frameRevision','blockerRevision'];
const phase=['protocol','paused','rate','revision','worldMs','motionMs'];
const same=(a,b,fields)=>!!a&&!!b&&fields.every(k=>a[k]===b[k]);
const clock=x=>x?.protocol==='world63-dual-phase-v1'&&x.paused===false&&[1.5,50].includes(x.rate)&&
 ['revision','worldMs','motionMs'].every(k=>Number.isSafeInteger(x[k])&&x[k]>=0);
const auth=h=>h?.admitted===true&&scope.slice(0,5).concat(['worldEpoch','topologyVersion']).every(k=>key(h[k]))&&
 Number.isSafeInteger(h.epochWorldMs)&&h.epochWorldMs>=0&&scope.slice(9).concat('generation').every(k=>count(h[k]))&&clock(h.clock);
export function isolatedLakeActionReadiness({policy,enabled=false,env,owner,readAuthority,readAtomicActionFrame}={}){
 const admitted=policy===isolatedLakeActionReadinessPolicy&&enabled===true&&env?.SOCIETY==='sandbox'&&
  env.WORLD63_DUAL_PHASE==='isolated-v1'&&env.WORLD63_LAKE_DURABLE==='isolated-v1'&&!!owner&&typeof owner==='object'&&
  typeof readAuthority==='function'&&typeof readAtomicActionFrame==='function';
 return async function inspect(caller){
  if(!admitted||caller!==owner)return no('not-mounted');
  try{
   const current=await readAuthority(owner);
   if(!auth(current))return no('owner-not-current');
   const head=Object.freeze({...Object.fromEntries(scope.map(k=>[k,current[k]])),clock:Object.freeze({...current.clock})});
   // The callback is one server-side atomic receipt+frame read, not two lookups
   // stitched from a moving producer and an unrelated D1 proof.
   const row=await readAtomicActionFrame(owner,head);
   if(row?.source!=='isolated-world63-action-frame-durable-v1'||row.committed!==true||
      !key(row.actionId)||!key(row.commitId)||!count(row.actionSequence)||
      !same(row,head,scope)||!same(row.clock,head.clock,phase))return no('atomic-action-frame-missing');
   const again=await readAuthority(owner);
   if(!auth(again)||!same(again,head,scope)||!same(again.clock,head.clock,phase))return no('authority-changed');
   return Object.freeze({ready:true,reason:'current-action-frame-readable',maySettle:false});
  }catch{return no('owner-read-unavailable')}
 };
}
