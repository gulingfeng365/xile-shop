// Public owner publications only: immutable historical model-planning metadata
// and household read-candidate verification. Never read people, household
// returns, sealed job artefacts, enrollment IDs, or production owner routes.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex'),h=x=>sha(JSON.stringify(x));
const sources=Object.freeze({
 continuationRevision:'796ee8091acfdf5155c280e1c8a1bf53da82e815',
 prePilotPublicationDigest:'c6198ca9dbc64d38247cd2cd25901c3cd1631ad8c3767ef3e4f42d216b7dc3fb',
 remainingPublicationDigest:'0486e65cbb8d8be8803dd173cf7f0d27bb420d9c43ae49ee706edd0ed84f0d8a',
 householdReadRevision:'da6b9b51b34298a03a022af9cdd1009f20065f7b',
 householdReadProofDigest:'b13a9fbcee4db75106b4d49f866cd3956eab864e0e3ab79cf86666f2b72a1ace'
});
const brands=new WeakSet();
export function createPopulationValidationContext({prePilotPublication,remainingPublication,householdReadProofJson}={}){
 if(typeof prePilotPublication!=='string'||sha(prePilotPublication)!==sources.prePilotPublicationDigest||typeof remainingPublication!=='string'||sha(remainingPublication)!==sources.remainingPublicationDigest||typeof householdReadProofJson!=='string'||sha(householdReadProofJson)!==sources.householdReadProofDigest)throw Error('public population validation pin mismatch');
 if(!prePilotPublication.includes('599,999 initialized +1 reserve')||!prePilotPublication.includes('planned workloads, **not actual new activity**')||!remainingPublication.includes('pilot1536+remaining598464=600000')||!remainingPublication.includes('No actual pilot completion is asserted'))throw Error('population planning publication scope mismatch');
 const proof=JSON.parse(householdReadProofJson),c=proof.composition;
 // Whitelist only test/packaging metadata; never inspect proof output strings,
 // module contents or individual identity/enrollment records.
 if(c?.status!=='read-only-independent-enrollment-candidate'||c.moduleCount!==43||c.unchangedModules!==42||c.allMainAssetsUnchanged!==true||c.inverse!==true||c.dbWrites!==0||proof.syntax?.exit_code!==0||proof.nativeFormalCivil?.exit_code!==0||proof.actualPackedHttp?.exit_code!==0||proof.officialWebsiteAcceptance!==false||proof.productionWrites!==false)throw Error('household read verification scope mismatch');
 const data={scope:'population-owner-public-validation-metadata-only-v1',...sources,
 historicalUnsignedPopulationContinuation:{scope:'historical-prepilot-unsigned-model-planning-snapshot',sourceProcessedWorldVersion:6567,sourceTargetProcessedWorldMs:1804925430794,sourceDistricts:296,initializedModelRangeAtPublication:599999,reserveModelRangeAtPublication:1,coveredModelEligibilityRange:600000,sourcePartitions:1322,plannedJobs:311,maxPartitionsPerJob:24,plannedClaimWork:34372,plannedMaximumThreePartitionWaves:14378,sourceModelPlanDigest:'817882d2179fa836b8920abafdf65067f9c349f574a4e7a888e519c7693af03b',staleAfterPilot:true,currentAuthorization:false,currentActualResidents:null,currentActuallyOnDuty:null},
 postPilotProposedContinuation:{scope:'conditional-model-planning-only',requiredPilotRange:1536,remainingProposedModelRange:598464,requiredPilotPartitions:3,remainingProposedPartitions:1319,requiresOriginalDurableOwnerProof:true,actualPilotCompletion:null,newApprovalGranted:false,actualCurrentPopulation:null},
 householdEnrollmentReadCandidate:{scope:'authenticated-read-candidate-validation-metadata-only',nativeValidationPassed:true,packedHttpValidationPassed:true,mainAssetsUnchanged:true,officialWebsiteAcceptance:false,productionWrites:false,actualHouseholdEnrollmentCount:null,actualHouseholdSize:null,actualResidents:null,actualHousingAvailability:null},
 displayCalendarIndependent:true,authoritativeElapsedSettlementCursorRequired:true,displayCalendarChangeDoesNotCreateOrRevokeReceipts:true,actualResidents:null,actualEmployment:null,actualOnDuty:null,actualHouseholdEnrollments:null,actualWageAccrual:null,actualRentAccrual:null,formalWriteAuthorized:false};
 const digest=h(data),context=Object.freeze({digest,read:()=>structuredClone(data)});
 brands.add(context);return context;
}
export const isPopulationValidationContext=v=>brands.has(v);
