// Source-only private original formal-motion accepted receipt observation.
 // Never a source watermark, regional lease, coverage certificate, or formal position write.
const K=x=>typeof x==='string'&&x.length>0&&x.length<=200&&x.trim()===x,N=(x,n=0)=>Number.isSafeInteger(x)&&x>=n,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const same=(a,b,keys)=>keys.every(k=>Object.is(a?.[k],b?.[k]));
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger);
const receiptKeys=['epoch_id','epoch_at','subject_kind','subject_key','cid','generation','request_id','expected_seq','kind','world_version','world_ms','real_ms','topology_hash','x0','y0','x','y','source_receipt','payload_hash'];
const headKeys=['epoch_id','epoch_at','subject_kind','subject_key','cid','generation','seq','world_version','world_ms','real_ms','topology_hash','x','y','last_request'];
const qKeys=['epochId','epochAt','worldVersion','worldMs','processedMs','nowMs','topologyHash','topologyRevision','mapDigest','staticRevision','staticHash','motionMs','actorCid','actorGeneration'];
const snapshot=(x,keys)=>Object.freeze(Object.fromEntries(keys.map(k=>[k,x[k]])));
export function exactAcceptedFormalMotionPair(q,p,r,h,fingerprint){
 if(!q||!p||!r||!h||p.kind!=='player'||!K(p.id)||!K(p.cid)||!N(p.generation,1)||!K(p.requestId)||!N(p.expectedSeq)||!['hold','walk'].includes(p.operation)||!point(p.from)||!point(p.to)||!K(p.sourceReceipt)||!H(fingerprint)||
 !K(q.epochId)||!N(q.epochAt,1)||!N(q.worldVersion,1)||!N(q.worldMs,q.epochAt)||!N(q.processedMs,q.epochAt)||q.processedMs>q.worldMs||!N(q.nowMs,1)||!H(q.topologyHash)||q.actorCid!==p.cid||q.actorGeneration!==p.generation)return false;
 const [x0,y0]=p.from,[x,y]=p.to;
 if(p.operation==='hold'&&(x0!==x||y0!==y))return false;
 const expected={epoch_id:q.epochId,epoch_at:q.epochAt,subject_kind:'player',subject_key:p.id,cid:p.cid,generation:p.generation,request_id:p.requestId,expected_seq:p.expectedSeq,kind:p.operation,world_version:q.worldVersion,world_ms:q.worldMs,real_ms:q.nowMs,topology_hash:q.topologyHash,x0,y0,x,y,source_receipt:p.sourceReceipt,payload_hash:fingerprint};
 return same(r,expected,receiptKeys)&&same(h,{...expected,seq:p.expectedSeq+1,last_request:p.requestId},headKeys);
}
export function createOriginalFormalMotionReceiptObserver({authority,readHead,readReceipt,verifyLive,now=Date.now}={}){
 if(typeof authority!=='symbol'||typeof readHead!=='function'||typeof readReceipt!=='function'||typeof verifyLive!=='function'||typeof now!=='function')throw Error('original private formal-motion owner required');
 const captures=new WeakMap(),observations=new WeakMap(),seenResults=new WeakSet();
 // Only original private commitMotion calls this, after a known successful INSERT
 // and its trigger-owned exact receipt/head reread. No external or copied result.
 function capture(db,q,p,r,h,result,fingerprint,inserted,auth){
  if(auth!==authority||inserted!==true||!db||typeof db!=='object'||!result||typeof result!=='object'||result.ok!==true||result.replayed!==false||seenResults.has(result)||!exactAcceptedFormalMotionPair(q,p,r,h,fingerprint))return false;
  const t=now();if(!N(t,q.nowMs)||t-q.nowMs>2000)return false;
  seenResults.add(result);captures.set(result,{db,q,q0:snapshot(q,qKeys),r:snapshot(r,receiptKeys),h:snapshot(h,headKeys),uid:p.id,at:t});
  return true;
 }
 async function take(db,uid,q,result,auth){
  if(auth!==authority)return null;const c=captures.get(result);if(!c||c.db!==db||c.uid!==uid||c.q!==q)return null;
  captures.delete(result);let latest=c.at;const current=()=>{const t=now();if(!same(q,c.q0,qKeys)||!N(t,latest)||t-c.r.real_ms>2000)return false;latest=t;return true};
  try{
   if(!current())return null;
   const live=await verifyLive(db,uid,q),r=await readReceipt(db,q,uid,c.r.request_id),h=await readHead(db,q,uid),again=await verifyLive(db,uid,q);
   const identity=x=>x&&x.uid===uid&&x.cid===c.r.cid&&x.generation===c.r.generation&&x.epochId===c.r.epoch_id&&x.epochAt===c.r.epoch_at&&x.version===c.q0.worldVersion&&x.processedMs===c.q0.processedMs;
   if(!current()||!identity(live)||!identity(again)||!same(r,c.r,receiptKeys)||!same(h,c.h,headKeys)||!same(await readHead(db,q,uid),c.h,headKeys)||!current())return null;
   // A final original read cannot prove a complete region or historical dynamic
   // collision coverage. A future original producer must hold a whole-source
   // interval fence and coordinate the native lease/watermark guards atomically.
   const token=Object.freeze({source:'private-original-formal-motion-accepted-historical-observation-v2',sourceOnly:true,category:'formal-motion',actualAcceptedReceipt:true,historicalOnly:true,currentVerified:false,mayConsumeAsCurrent:false,nativeMapVerified:false,staticFenceVerified:false,coverageComplete:false,dynamicCoverageVerified:false,committable:false,mayPublishWatermark:false,writes:0});
   observations.set(token,{db,uid,q,q0:c.q0,r:c.r,h:c.h,at:latest});
   return token;
  }catch{return null}
 }
 // Historical inspection only: no read sequence can lock a current head, live
 // identity, or source/static fence through this synchronous inspection. Naming
 // the pair historical prevents any consumer from treating it as current.
 // Never serialized to a player or assigned as a world coordinate.
 function takePrivateObservation(db,uid,q,token,auth){
  if(auth!==authority)return null;const c=observations.get(token);if(!c||c.db!==db||c.uid!==uid||c.q!==q)return null;
  observations.delete(token);
  const t=now();return same(q,c.q0,qKeys)&&N(t,c.at)&&t-c.r.real_ms<=2000?Object.freeze({receipt:c.r,historicalHead:c.h,historicalOnly:true,currentVerified:false,mayConsumeAsCurrent:false,nativeMapVerified:false,staticFenceVerified:false,coverageComplete:false,dynamicCoverageVerified:false,mayPublishWatermark:false,complete:false,committable:false}):null;
 }
 return Object.freeze({capture,take,takePrivateObservation});
}
