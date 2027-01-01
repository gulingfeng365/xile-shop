// Private source-only integration seam for line 2. Reuses #1535 review and
// positive frame reader; cannot turn a schedule or read result into ownership.
export const line2DiagnosticAuthority=Symbol('dormant line2 integration');
const N=n=>Number.isSafeInteger(n)&&n>=0,T=s=>typeof s==='string'&&s.length>0&&s.length<=200;
const own=id=>typeof id==='string'&&/^apricot-city-v2\/2(?:#\d+)?$/.test(id);
const route=id=>typeof id==='string'&&/^apricot-city-v2\/2\/\d{1,2}(?:\/back)?$/.test(id);
const keyOK=k=>k&&T(k.epoch)&&N(k.revision)&&N(k.worldVersion)&&N(k.motionMs)&&N(k.worldMs)&&(k.vehicleId===null||own(k.vehicleId));
const denied=reason=>Object.freeze({source:'dormant-line2-integration-v1',reason,sourceReady:false,complete:false,collisionAuthority:false,seatAuthority:false,mayMount:false,writes:0});
// This version intentionally has no installed atomic grant consumer: the
// original sceneSurface strips privateGrant, and existing board/release SQL
// relies on surface token/frame/world version, not on a bus-specific six-source
// authority fence. Even a complete reviewed snapshot cannot authorize writing.
export function createDormantLine2Adapter({originalSource,originalAuthority,reviewedScene,reviewedAuthority}={},cap){
 if(cap!==line2DiagnosticAuthority||typeof originalSource?.warm!=='function'||typeof originalSource?.proposal!=='function'||typeof originalSource?.committed!=='function'||typeof reviewedScene?.inspect!=='function')return null;
 async function inspect(env,uid,key,authority){
  if(authority!==line2DiagnosticAuthority||!T(uid)||!keyOK(key))return denied('invalid-private-line2-scope');
  try{
   const warm=await originalSource.warm(env,uid,originalAuthority);
   if(!warm?.ok)return denied('exact-line2-geometry-unavailable');
   const proposal=await originalSource.proposal(env,uid,originalAuthority);
   if(!proposal?.scheduledVehicles?.length||proposal.complete!==false||proposal.seatAuthority!==false||proposal.scheduledVehicles.some(v=>!own(v.vehicleId)||!route(v.route)))return denied('original-line2-proposal-unavailable');
   const review=await reviewedScene.inspect(key,reviewedAuthority);
   const frame=key.vehicleId===null?null:await originalSource.committed(env,uid,key.vehicleId,originalAuthority);
   // Return only diagnostic booleans/counts. Do not expose actor, lease,
   // positions, private scene details or any partially verified occupancy.
   const exactFrame=frame?.source==='original-committed-bus-frame-positive-v1'&&frame.scope?.epoch===key.epoch&&frame.scope?.vehicleId===key.vehicleId&&frame.scope?.revision===key.revision&&frame.scope?.worldVersion===key.worldVersion&&frame.scope?.motionMs===key.motionMs&&frame.scope?.worldMs===key.worldMs&&frame.authorizesBoard===false;
   return Object.freeze({...denied('atomic-bus-grant-consumer-not-installed'),proposalCount:proposal.scheduledVehicles.length,
    proposedOnly:true,reviewReady:review?.sourceReady===true,reviewReason:typeof review?.reason==='string'?review.reason:null,
    committedExactFrame:!!exactFrame,positiveOriginalSeatCoverage:!!exactFrame&&frame.seatCoverage===true});
  }catch{return denied('source-unavailable')}
 }
 // Do not call reviewedScene.readSnapshot: its result has privateGrant but
 // the original target consumer cannot atomically recheck it. Null is the
 // only safe source return until there is a separate reviewed atomic patch.
 const readSnapshot=async()=>null;
 return Object.freeze({inspect,readSnapshot});
}
