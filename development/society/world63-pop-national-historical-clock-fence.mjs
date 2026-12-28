// National-only historical model clock gate; called from existing original
// queue/scheduler and first owner registration guards after private manifest proof.
import {isVerifiedNationalHistoricalJobPin} from './world63-pop-approved-national-jobset.mjs';
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,same=(a,b,k)=>k.every(x=>a?.[x]===b?.[x]);
export const nationalHistoricalMode='approved-national-historical-model-jobset-v1';
export function verifyNationalHistoricalReplayPin(pin,scope,now){
 return isVerifiedNationalHistoricalJobPin(pin)&&Object.isFrozen(pin)&&pin.mode===nationalHistoricalMode&&pin.verified===true&&pin.simulationOnly===true&&pin.authorizesActualActivity===false&&same(pin,scope,['scopeDigest','jobId','epochId','epochAt','approvedCount','issuedRealMs','expiresRealMs'])&&pin.historicalApprovalReceipt!==scope.activityApprovalReceipt&&N(scope.approvedCount,1)&&scope.approvedCount<=12288&&scope.entries?.length>=1&&scope.entries.length<=24&&scope.endWorldMs===pin.committedCutoff&&N(pin.processedWorldMs,pin.committedCutoff)&&N(now)&&now>=pin.issuedRealMs&&now<pin.expiresRealMs;
}
export function verifyNationalHistoricalReplayClock(processed,actual,dbHead,scope,pin,now){
 if(!verifyNationalHistoricalReplayPin(pin,scope,now)||processed?.ok!==true||processed.source!=='formal-committed-processed-clock-v1'||processed.paused!==false||!same(processed,pin,['epochId','epochAt','worldVersion','processedWorldMs','clockRevision'])||!same(processed,dbHead,['worldVersion','processedWorldMs'])||!N(processed.authoritativeWorldMs,processed.processedWorldMs)||processed.lagMs!==processed.authoritativeWorldMs-processed.processedWorldMs||processed.readyForActualActivities!==(processed.lagMs<=300000)||processed.maxActualEventWorldMs!==processed.processedWorldMs||processed.tick!==Math.floor(processed.processedWorldMs/14400000)||actual?.protocol!=='world63-dual-phase-v1'||actual.paused!==false||![1.5,50].includes(actual.rate)||!N(actual.motionMs)||actual.revision!==pin.clockRevision||!N(actual.worldMs,processed.authoritativeWorldMs))return null;
 return Object.freeze({...processed,historicalReplayMode:nationalHistoricalMode,simulationOnly:true,authorizesActualActivity:false,formalPresence:false,rightsAuthority:false,historicalCommittedCutoff:pin.committedCutoff});
}
