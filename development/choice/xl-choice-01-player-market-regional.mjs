// Existing private regional sorter + current original native market packet.
// A request-scoped national source frame is read before AND after one
// operation. Do not fetch 296 private full packets, hold raw source across
// navigation, share it between roles, or enumerate population.
import {createRegionalChoiceReader,choiceRegionalAuthority as R} from './xl-choice-01-regional.mjs';
import {basketQuery} from './xl-choice-01-basket.mjs';
import {createOriginalPlayerMarketReader,nativeMarketFrameDigest,playerMarketAuthority as A} from './xl-choice-01-player-market.mjs';
export const playerMarketRegionalAuthority=Symbol('authorized original national native market role frame only');
const same=(a,b)=>!!a&&!!b&&['epochId','worldVersion','worldMs','actorScope','motionMs','clockRevision'].every(k=>a[k]===b[k]);
const deny=code=>({ok:false,code,options:[],complete:false,lowestTotalCost:null,authorizesWrite:false});
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
const pick=(x,fields)=>Object.fromEntries(fields.filter(k=>x?.[k]!==undefined).map(k=>[k,x[k]]));
const cleanContext=x=>pick(x,['epochId','worldVersion','worldMs','actorScope','motionMs','clockRevision']);
// Do not retain the original full Worker packet (contacts, history, names,
// or unrelated domains). Keep only the native market terms in this operation.
function minimalFrame(f){
 const bazaars={};for(let city=0;city<63;city++){
  const rows=f.packet?.bazaars?.[city];if(Array.isArray(rows)&&rows.length<=4)bazaars[city]=rows.map(x=>pick(x,['city','index','label','item','price','available','cart']));
 }
 return structuredClone({...pick(f,['authorized','source','ownerReceipt','version','expiresAt','bazaarsScopeComplete']),context:cleanContext(f.context),
  packet:{...pick(f.packet,['now','tick','preview','paused']),bazaars,me:pick(f.packet?.me,['cid','generation']),account:pick(f.packet?.account,['deposit','frozen'])},
  role:pick(f.role,['kind','authorityVerified','sessionVerified','actorScope','originalActorId','cid','generation','currentPurchaseEligible']),
  presence:f.presence?{...pick(f.presence,['authorityVerified','ownerReceipt','proofId','room','x','y','vehicle']),context:cleanContext(f.presence.context??{})}:null});
}
export function createOriginalNationalMarketRegionalReader({directory,basket,readOriginalFrame,actorScope,concurrency=8,maxCandidates=4096,ttlMs=30000,now=()=>Date.now()}={},authority){
 if(authority!==playerMarketRegionalAuthority||typeof readOriginalFrame!=='function'||!key(actorScope))throw Error('original per-role regional owner required');
 let operation=null;const allowedQuery=basketQuery(basket);
 // Calls are serialized for this ONE authenticated role interaction. The
 // existing regional reader retains only projected result/session for its
 // bounded pagination window; no raw original owner packet remains here.
 const frameFor=(scope,signal)=>{const f=operation?.frame;return f&&same(f.context,scope)&&!(signal??operation.signal)?.aborted?f:null};
 const market=createOriginalPlayerMarketReader({directory,basket,
  readOwnerSnapshot:async({scope,publicDirectory,signal})=>{
   const f=frameFor(scope,signal);return f?{...f,source:'original-authenticated-native-market-packet-v1',scope,registryDigest:publicDirectory.registryDigest,districtDigest:publicDirectory.districtDigest}:null;
  },
  readPresence:async({scope,ownerReceipt,signal})=>{
   const f=frameFor(scope,signal),p=f?.presence;
   return p&&same(p.context,f.context)&&ownerReceipt===f.ownerReceipt?{...p,scope}:null;
  }},A);
 const reader=createRegionalChoiceReader({concurrency,maxCandidates,ttlMs,now,
  readActorContext:async()=>{
   const op=operation;if(!op||op.signal?.aborted)return null;
   const f=await readOriginalFrame({signal:op.signal}),d=await nativeMarketFrameDigest(f,A);
   if(!d||op!==operation||op.signal?.aborted||f.context.actorScope!==actorScope||op.frame&&op.digest!==d){if(op===operation)op.frame=null;return null}
   // Preserve first original frame only through this operation. A second
   // read of the actual original source must match even if world head
   // unchanged but own presence/offer/budget changed independently.
   if(!op.frame){const reduced=minimalFrame(f);if(await nativeMarketFrameDigest(reduced,A)!==d||op!==operation||op.signal?.aborted)return null;op.frame=reduced;op.digest=d}
   return {authorized:true,context:cleanContext(f.context)};
  },
  readRegionAuthority:({context,regionId,domain,query,signal})=>market.readMarketVersion({domain,scope:{...context,regionId},query,signal},A),
  readRegionSnapshot:q=>market.readMarketSnapshot(q,A),readRegionCurrentOption:q=>market.readMarketOption(q,A)
 },R);
 async function run(method,q,auth){
  if(auth!==authority||q?.signal?.aborted)return deny('unauthorized-or-cancelled-native-market');
  if(method==='search'&&(q?.domain!=='shopping'||q.query!==(await allowedQuery)?.queryKey))return deny('invalid-native-market-regional-query');
  if(operation)return deny('native-market-region-read-in-progress');
  const op={frame:null,digest:null,signal:q?.signal};operation=op;
  try{const r=await reader[method](q,R);return r?.ok?{...r,scopeReason:'original-native-market-only',...(method==='validateOriginalSelection'?{confirmationPolicy:'review-only'}:{})}:r}
  finally{op.frame=null;op.digest=null;if(operation===op)operation=null}
 }
 return Object.freeze({search:(q,auth)=>run('search',q,auth),validateOriginalSelection:(q,auth)=>run('validateOriginalSelection',q,auth),
  clear(auth){if(auth!==authority||operation)return false;return reader.clear(R)}
 });
}
