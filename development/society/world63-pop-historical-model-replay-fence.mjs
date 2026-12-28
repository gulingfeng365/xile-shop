// Explicit, independently approved historical model-only replay fence.
// Never changes the authoritative clock or asserts live readiness.
// A paused clock remains refused by original M3; a lagging but genuine
// unpaused clock may replay only the immutable committed cutoff.
export const HISTORICAL_MODEL_REPLAY='formal-pop-activity-historical-model-replay-v1';
const keys=['mode','verified','simulationOnly','authorizesActualActivity','scopeDigest','jobId','historicalApprovalReceipt','epochId','epochAt','worldVersion','processedWorldMs','clockRevision','approvedCount','issuedRealMs','expiresRealMs'];
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x),same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const strict=(x,ks)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
export function verifyHistoricalReplayPin(pin,scope,now){
 return Object.isFrozen(pin)&&strict(pin,keys)&&pin.mode===HISTORICAL_MODEL_REPLAY&&pin.verified===true&&pin.simulationOnly===true&&pin.authorizesActualActivity===false&&
 H(pin.scopeDigest)&&K(pin.jobId)&&K(pin.historicalApprovalReceipt)&&K(pin.epochId)&&N(pin.epochAt,1)&&N(pin.worldVersion,2)&&N(pin.processedWorldMs,pin.epochAt)&&N(pin.clockRevision)&&
 N(pin.issuedRealMs)&&N(pin.expiresRealMs,pin.issuedRealMs+1)&&N(now)&&pin.issuedRealMs<=now&&now<pin.expiresRealMs&&pin.expiresRealMs-pin.issuedRealMs<=21600000&&
 same(pin,scope,['scopeDigest','jobId','epochId','epochAt','approvedCount'])&&pin.approvedCount===1536&&scope?.entries?.length===3&&scope.endWorldMs===pin.processedWorldMs&&N(scope.startWorldMs,scope.epochAt)&&scope.startWorldMs<scope.endWorldMs&&
 N(scope.issuedRealMs)&&N(scope.expiresRealMs,scope.issuedRealMs+1)&&scope.issuedRealMs<=pin.issuedRealMs&&pin.expiresRealMs<=scope.expiresRealMs&&pin.historicalApprovalReceipt!==scope.activityApprovalReceipt;
}
export function verifyHistoricalReplayClock(processed,actual,dbHead,scope,pin,now){
 if(!verifyHistoricalReplayPin(pin,scope,now))return null;
 if(processed?.ok!==true||processed.source!=='formal-committed-processed-clock-v1'||processed.paused!==false||!same(processed,pin,['epochId','epochAt','worldVersion','processedWorldMs','clockRevision'])||
  !same(processed,dbHead,['worldVersion','processedWorldMs'])||!N(processed.authoritativeWorldMs,pin.processedWorldMs)||processed.lagMs!==processed.authoritativeWorldMs-pin.processedWorldMs||
  typeof processed.readyForActualActivities!=='boolean'||processed.readyForActualActivities!==(processed.lagMs<=300000)||processed.maxActualEventWorldMs!==pin.processedWorldMs||processed.tick!==Math.floor(pin.processedWorldMs/14400000))return null;
 // 'actual' is original admittedWorldClock(raw,{dual:true}), never a
 // fabricated clock. The actual monotonic observation may be newer, not older.
 if(actual?.protocol!=='world63-dual-phase-v1'||actual.paused!==false||![1.5,50].includes(actual.rate)||!N(actual.motionMs)||!N(actual.revision)||actual.revision!==pin.clockRevision||!N(actual.worldMs,processed.authoritativeWorldMs))return null;
 return Object.freeze({...processed,readyForActualActivities:processed.readyForActualActivities,
  historicalReplayMode:HISTORICAL_MODEL_REPLAY,simulationOnly:true,authorizesActualActivity:false,formalPresence:false,rightsAuthority:false,historicalCommittedCutoff:pin.processedWorldMs,
  approvedGameLagMs:processed.lagMs});
}
