// Source-only proposal builder. Caller supplies independently verified exact
// actual initializer job/pins, state counts and ordinary committed clock evidence.
// Never creates an authorization artifact or touches a database.
import {formalActivityOwnerScopeDigest,parseFormalActivityOwnerScope,formalActivityOwnerPlan} from '../development/society/world63-pop-national-activity-owner-control.mjs';
import {nationalQualificationRangeDigest,makeNationalQualificationRanges,previousWindows} from '../development/society/world63-pop-national-600k-ranges.mjs';
import {parseInitializationScope,makeNationalInitializationRanges,makeInitializationPlan} from '../development/society/world63-pop-initial-simulation-control.mjs';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=(x,l=0)=>Number.isSafeInteger(x)&&x>=l;
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const pinKeys=['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs'];
const fields=['jobId','migrationApprovalReceipt','activityApprovalReceipt','issuedRealMs','expiresRealMs','endWorldMs'];
export async function buildNationalActivityScope(input,now=Date.now()){
 if(!input||!input.activity||!input.initializationManifest||!input.initializationDeploymentPin||!input.actualInitializerJob||!input.actualStateSnapshot)throw Error('exact state job, historical pin, verified state aggregate and proposed activity fields required');
 const a=input.activity,j=input.actualInitializerJob,p=input.initializationDeploymentPin,s=input.actualStateSnapshot;
 if(Object.keys(a).length!==fields.length||!fields.every(k=>Object.hasOwn(a,k))||p.verified!==true||p.verifiedFormalDatabase!==true||
 !j||!N(j.createdRealMs,1)||j.createdRealMs<p.issuedRealMs||j.createdRealMs>=p.expiresRealMs||!H(j.scopeDigest)||j.scopeDigest!==p.scopeDigest||
 j.jobId!==p.jobId||j.approvedCount!==600000||j.unresolvedWaves!==0||j.revoked!==false)throw Error('historical initializer job not independently verified or unresolved');
 const m=await parseInitializationScope(typeof input.initializationManifest==='string'?input.initializationManifest:JSON.stringify(input.initializationManifest),j.createdRealMs);
 if(!m||!same(m,p,pinKeys)||m.scopeDigest!==j.scopeDigest||m.approvedCount!==600000)throw Error('exact initializer manifest mismatch');
 const expected=makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges());
 if(m.ranges.length!==expected.length||m.ranges.some((x,i)=>!same(x,expected[i],['originDistrict','firstOrdinal','lastOrdinal','campaignId','approvalId'])))throw Error('different national union');
 const plan=await makeInitializationPlan(m),activityPlan=formalActivityOwnerPlan();
 if(plan.length!==1322||activityPlan.partitions!==plan.length||!same(s,m,pins)||s.initializationApprovalId!==m.jobId||s.formalDatabaseHash!==m.formalDatabaseHash||s.actualSnapshotVerified!==true||
 s.eligiblePersisted!==600000||s.coveredInitializedOrCanonicalReserve!==600000||!N(s.initializedSimulationActors)||!N(s.canonicalReserve)||s.initializedSimulationActors+s.canonicalReserve!==600000||
 !N(s.initializationWorldMsMin,m.epochAt)||!N(s.initializationWorldMsMax,s.initializationWorldMsMin)||!N(s.processedWorldMs,s.initializationWorldMsMax)||!N(s.worldVersion,1)||!N(s.clockRevision)||s.paused!==false||!N(s.authoritativeWorldMs,s.processedWorldMs)||s.authoritativeWorldMs-s.processedWorldMs>300000||
 !N(a.endWorldMs,s.initializationWorldMsMax+7200000))throw Error('full exact state/current processed snapshot or bounded activity horizon not verified');
 const scope={mode:'formal-national-pop-activity-control-v1',jobId:a.jobId,formalDatabaseHash:m.formalDatabaseHash,migrationApprovalReceipt:a.migrationApprovalReceipt,activityApprovalReceipt:a.activityApprovalReceipt,initializationJobId:m.jobId,initializationApprovalId:m.jobId,issuedRealMs:a.issuedRealMs,expiresRealMs:a.expiresRealMs,...Object.fromEntries(pins.map(k=>[k,m[k]])),approvedCount:600000,sourcePlanDigest:await nationalQualificationRangeDigest(),startWorldMs:s.initializationWorldMsMin,endWorldMs:a.endWorldMs,minimumActivityMs:7200000};scope.scopeDigest=await formalActivityOwnerScopeDigest(scope);
 const checked=await parseFormalActivityOwnerScope(JSON.stringify(scope),now);if(!checked)throw Error('proposed activity scope invalid/expired');
 return {scope:checked,proposalOnly:true,verified:false,verifiedFormalDatabase:false,actualReads:0,actualWrites:0,priorPeople:32256,newPeople:567744,plannedPartitions:1322,initializedActors:s.initializedSimulationActors,canonicalReserve:s.canonicalReserve,ordinaryClockReadyForNextWave:s.processedWorldMs>=s.initializationWorldMsMin+7200000,allInitializationsHaveTwoHoursAvailable:s.processedWorldMs>=s.initializationWorldMsMax+7200000};
}
