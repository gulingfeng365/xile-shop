// Private source bridge for the original current-segment owner. No public route,
// new authority, raw initializer, token, write operation or alternate state.
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const refKeys=[...pins,'originDistrict','receiptId','stateId'];
const slotKeys=['receiptId','stateId','stateHash','initializationApprovalId','initializationApprovalHash','originDistrict','firstOrdinal','lastOrdinal','initializedCount'];
const outKeys=[...refKeys,'contract','ok','rightsAuthority','stateHash','sourceDigest','currentOverlayDigest','firstOrdinal','lastOrdinal','count','baselineCity','worldVersion','processedWorldMs'];
const bitmapKeys=['initializedBitmap','reservedOverlayBitmap','currentOverlayBitmap','activityBitmap'];
const K=x=>typeof x==='string'&&x.length>0&&x.length<=128,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const eq=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]),strict=(x,k)=>!!x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v)),pick=(x,k)=>Object.fromEntries(k.map(v=>[v,x[v]]));
const bits=(x,n)=>x instanceof Uint8Array&&x.length===Math.ceil(n/8);
const validSlot=e=>H(e?.receiptId)&&H(e.stateId)&&H(e.stateHash)&&K(e.initializationApprovalId)&&H(e.initializationApprovalHash)&&K(e.originDistrict)&&N(e.firstOrdinal,1,25000000)&&N(e.lastOrdinal,e.firstOrdinal,Math.min(25000000,e.firstOrdinal+511))&&N(e.initializedCount,1,e.lastOrdinal-e.firstOrdinal+1);

// Call only in lexical createCurrentModelSegmentRuntime, using its EXISTING
// signed owner scope, original grouped read closures and owner inspect method.
// The callback is server composition, never HTTP/request/env scope. The caller
// already verifies a distinct current preview authorization against exact refs;
// this adapter additionally binds each reference to a real initialized receipt
// in the original compiled owner scope. An expired original baseline is evidence
// only if inspectDurable confirms its historical opening and no revocation.
export function createCurrentOwnerAnchorPartitionReader({privateScope,readPartition,readPartitions,verifyOriginalScope,now=Date.now}={}){
 if(!privateScope||!K(privateScope.epochId)||!N(privateScope.epochAt,1)||!pins.slice(2).every(k=>H(privateScope[k]))||
  !Array.isArray(privateScope.entries)||!N(privateScope.entries.length,1,1322)||
  privateScope.approvedPartitionCount!==privateScope.entries.length||!privateScope.entries.every(validSlot)||new Set(privateScope.entries.map(e=>e.receiptId)).size!==privateScope.entries.length||new Set(privateScope.entries.map(e=>e.stateId)).size!==privateScope.entries.length||
  ![readPartition,readPartitions,verifyOriginalScope,now].every(f=>typeof f==='function'))return null;
 const boundPins=Object.freeze(pick(privateScope,pins));
 const slots=new Map(privateScope.entries.map(e=>[e.receiptId,Object.freeze(pick(e,slotKeys))]));
 const valid=(ref,frame)=>Object.isFrozen(ref)&&strict(ref,refKeys)&&eq(ref,boundPins,pins)&&
  eq(ref,frame,['epochId','epochAt'])&&H(ref.receiptId)&&H(ref.stateId)&&K(ref.originDistrict)&&eq(ref,slots.get(ref.receiptId),['receiptId','stateId','originDistrict']);
 function exactRow(row,ref,frame){
  const slot=slots.get(ref.receiptId);
  return row?.ok===true&&row.contract==='formal-population-simulation-partition-v1'&&row.rightsAuthority===false&&
   eq(row,ref,refKeys)&&eq(row,slot,slotKeys.filter(k=>k!=='initializedCount'))&&row.initializedSimulationActors===slot.initializedCount&&
   H(row.sourceDigest)&&H(row.currentOverlayDigest)&&N(row.count,1,512)&&row.lastOrdinal-row.firstOrdinal+1===row.count&&N(row.baselineCity,0,62)&&
   N(frame.worldVersion,1)&&N(frame.processedMs,boundPins.epochAt)&&row.worldVersion===frame.worldVersion&&row.processedWorldMs===frame.processedMs&&bitmapKeys.every(k=>bits(row[k],row.count));
 }
 return async function readPrivateOriginalAnchorPartitions(env,refs,frame){
  try{
   if(!env?.XILE_DB?.batch||!Array.isArray(refs)||!Object.isFrozen(refs)||!N(refs.length,1,3)||!refs.every(r=>valid(r,frame))||
    new Set(refs.map(r=>r.receiptId)).size!==refs.length||!N(now(),1))return null;
   // Same actual original owner verifies signature, physical DB identity and
   // durable baseline. Never substitute a no-op approval callback or a second
   // initializer instance. Existing inspect methods do not write.
   const proof=await verifyOriginalScope(env);
   if(proof?.ok!==true||!(proof.code==='verified-current-scope'&&proof.scopeOpened===true||proof.code==='verified-expired-durable-baseline'&&proof.expired===true&&proof.readOnly===true))return null;
   const db=env.XILE_DB,qs=refs.map(r=>pick(r,[...pins,'receiptId']));
   const rows=qs.length===1?[await readPartition(env,qs[0])]:await readPartitions(env,qs);
   if(env.XILE_DB!==db||!Array.isArray(rows)||rows.length!==refs.length||!rows.every((p,i)=>exactRow(p,refs[i],frame)))return null;
   // Return only the exact private fields used by anchor preparation; do not
   // return other state, individual identity, current overlay ordinals or raw
   // initializer objects. The outer preparation performs its own final frame,
   // session, preview approval, current overlay and collision re-verification.
   return Object.freeze(rows.map(p=>Object.freeze({...pick(p,outKeys),...Object.fromEntries(bitmapKeys.map(k=>[k,p[k].slice()]))})));
  }catch{return null}
 };
}
