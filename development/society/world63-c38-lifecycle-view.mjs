// Read-only lifecycle view of a separately approved historical identity
// allocation. Historical source birth and archive eligibility are never
// converted into current residence, job, assets, ballot or legal qualification.
import {ageFromC38Birth,c38BirthDate} from './world63-c38-origin-identity-read.mjs';
import {identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
const H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),PN=x=>typeof x==='string'&&/^PN[0-9]{9}$/.test(x),CID=x=>typeof x==='string'&&/^npc-cid-[0-9a-f]{64}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0,ordinal=x=>nat(x)&&x>=1&&x<=25000000,text=x=>typeof x==='string'&&x.length>0&&x.length<=160;
export function validC38AllocationSummary(s,epoch){
 return s?.aliasOnly===true&&s.addedPopulation===0&&s.authorizesAssets===false&&s.authorizesEmployment===false&&
 s.population===25000000&&s.admitted===600000&&s.currentRegistered===null&&s.epochId===epoch?.epochId&&s.epochAt===epoch?.epochAt&&
 H(s.manifestId)&&H(s.sourceArchiveManifest)&&H(s.sourceIdentityRoot)&&H(s.sourceCatalogManifest)&&H(s.rangePlanHash)&&H(s.allocationHash)&&nat(s.sourceCutoffWorldMs)&&
 (s.historicalRegistered===null||nat(s.historicalRegistered)&&s.historicalRegistered<=25000000&&s.registeredScope==='historical-verified-national-referendum-archive-only');
}
function publicSummary(s){
 return {manifestId:s.manifestId,sourceArchiveManifest:s.sourceArchiveManifest,sourceIdentityRoot:s.sourceIdentityRoot,sourceCatalogManifest:s.sourceCatalogManifest,sourceCutoffWorldMs:s.sourceCutoffWorldMs,allocationHash:s.allocationHash,population:s.population,admitted:s.admitted,historicalRegistered:s.historicalRegistered,registeredScope:s.registeredScope,currentRegistered:null,geography:'new-authorized-world63-assignment-not-historical-voting-geography',aliasOnly:true,addedPopulation:0,authorizesAssets:false,authorizesEmployment:false};
}
export function projectC38HistoricalResident(row,resident,summary,worldMs){
 if(!row||!resident||!validC38AllocationSummary(summary,row)||row.manifestId!==summary.manifestId||row.aliasOnly!==true||row.addedPopulation!==0||row.authorizesAssets!==false||row.authorizesEmployment!==false||
 !PN(row.sourcePn)||!ordinal(row.sourceOrdinal)||row.formalOrdinal!==resident.ordinal||row.originDistrict!==resident.baselineDistrict||row.geographyProvenance!=='new-authorized-world63-assignment-not-historical-voting-geography'||
 typeof row.admitted!=='boolean'||row.admitted!== (resident.formalRangeAdmitted===true)||!nat(worldMs)||worldMs<summary.sourceCutoffWorldMs)return null;
 if(row.admitted){if(!CID(row.formalCid)||row.formalCid!==resident.registeredCid||row.generation!==resident.registeredGeneration||row.generation!==1||row.materialized!==resident.materialized)return null;}
 else if(row.formalCid!==null||row.generation!==null||resident.registeredCid!==null||resident.materialized!==false)return null;
 const atArchive=ageFromC38Birth(row.sourceBirthMs,summary.sourceCutoffWorldMs),derivedAge=ageFromC38Birth(row.sourceBirthMs,worldMs);
 if(atArchive===null||derivedAge===null||atArchive!==row.sourceAgeAtArchive||row.sourceAdultAtArchive!==null&&row.sourceAdultAtArchive!==(atArchive>=18)||!text(row.sourceHouseholdReference)||!text(row.sourceOccupationBaseline)||!text(row.sourceEducationBaseline))return null;
 const currentAge=resident.current?.age??null,currentLife=resident.current?.lifeState??null;
 const ageConflict=currentAge!==null&&currentAge!==derivedAge;
 const adultAtWorld=derivedAge>=18;
 return {source:'verified-signed-C38-archive-identity-allocation',manifestId:row.manifestId,sourcePn:row.sourcePn,sourceOrdinal:row.sourceOrdinal,
  historicalNamespace:'political-cid',formalOrdinal:row.formalOrdinal,formalCid:row.formalCid,admitted:row.admitted,indexed:!!row.indexed,materialized:row.materialized,
  birthMs:row.sourceBirthMs,birthDateUTC8:c38BirthDate(row.sourceBirthMs),ageAtArchive:atArchive,sourceCutoffWorldMs:summary.sourceCutoffWorldMs,
  ageAtAuthoritativeWorldMs:derivedAge,ageAsOfWorldMs:worldMs,ageBasis:'archive-birth-utc8-anniversary',actualRecordedAge:currentAge,ageConflict,
  historicalHouseholdReference:row.sourceHouseholdReference,historicalHouseholdBasis:'archive-model-group-not-verified-current-kinship',historicalOccupationBaseline:row.sourceOccupationBaseline,historicalEducationBaseline:row.sourceEducationBaseline,
  historicalAliveAtArchive:row.sourceAliveAtArchive,historicalAdultAtArchive:row.sourceAdultAtArchive,historicalEligibilityAtArchive:row.sourceEligibilityAtArchive===true||row.sourceEligibilityAtArchive===false?row.sourceEligibilityAtArchive:null,
  historicalEligibilityBasis:row.sourceEligibilityBasis??null,historicalRegisteredVoter:null,currentRegisteredVoter:null,
  qualification:{adultAgeThreshold:18,adultAgeGateSatisfied:ageConflict?null:adultAtWorld,ageGateBasis:'historical-birth-derived-at-authoritative-world-clock-not-appointment',actualLifeState:currentLife,
   employmentEligible:null,formalRoleEligible:null,schoolEnrollment:null,votingEligible:null,reason:'requires-current-domain-proof-no-conversion-from-historical-source'},
  geographyProvenance:row.geographyProvenance,addedPopulation:0,authorizesAssets:false,authorizesEmployment:false,authorizesVoting:false};
}
// This wrapper receives only an already-authorized new population index
// response and a trusted read-only verified bridge. It performs no D1 writes.
export async function attachC38HistoricalPopulationIndex(result,{worldMs,bridge}={}){
 if(!result?.readOnly||!nat(worldMs)||worldMs<result.asOfWorldMs||!bridge?.readVerifiedManifestSummary||!bridge?.lookupHistoricalAllocation)return result;
 try{
  const s=await bridge.readVerifiedManifestSummary(identityBridgeAuthority);if(!validC38AllocationSummary(s,result))return result;
  const u=result.unifiedGeneratedAdmission,validUnified=u&&u.baselinePopulation===25000000&&u.firstRangeAdmitted===600000&&Number.isSafeInteger(u.registeredRangeTotal)&&u.registeredRangeTotal>=600000&&u.registeredRangeTotal<=25000000&&u.registeredRangeTotal===600000+u.appendRangeAdmitted;
  const base={...result,historicalC38Allocation:{...publicSummary(s),...(validUnified?{originalSignedAdmitted:600000,registeredRangeTotal:u.registeredRangeTotal,activeRangeTotal:u.activeRangeTotal,appendRangeAdmitted:u.appendRangeAdmitted,appendMaterializationOpen:u.appendMaterializationOpen}:{} )}};
  if(!result.resident)return base;
  const r=await bridge.lookupHistoricalAllocation({formalOrdinal:result.resident.ordinal},identityBridgeAuthority);
  // Bridge returns the same verified manifest's epoch; add explicit context
  // locally, not blindly from public caller input.
  const row=r?{...r,epochId:s.epochId,epochAt:s.epochAt}:null;
  const projected=validUnified&&u.resident?.ordinal===result.resident.ordinal?{...u.resident,registeredCid:u.resident.registeredCid??null}:null;
  if(projected?.admissionSource==='append-only-tranche-v1'){
   const view=projectC38HistoricalResident(row,projected,s,worldMs);
   return {...base,unifiedGeneratedAdmission:{...u,resident:{...u.resident,historicalC38Identity:view,historicalC38IdentityStatus:view?'verified-historical-alias':'unverified-or-unavailable'}}};
  }
  const view=projectC38HistoricalResident(row,result.resident,s,worldMs);
  return {...base,resident:{...result.resident,historicalC38Identity:view,historicalC38IdentityStatus:view?'verified-historical-alias':'unverified-or-unavailable'}};
 }catch{return result}
}
export async function resolveApprovedC38PnQuery(pn,bridge){
 if(!PN(pn)||!bridge?.lookupHistoricalAllocation||!bridge?.readVerifiedManifestSummary)return null;
 try{const s=await bridge.readVerifiedManifestSummary(identityBridgeAuthority);if(!s)return null;const r=await bridge.lookupHistoricalAllocation({sourcePn:pn},identityBridgeAuthority);return r?.manifestId===s.manifestId&&r.sourcePn===pn&&ordinal(r.formalOrdinal)&&r.aliasOnly===true&&r.addedPopulation===0?r.formalOrdinal:null;}catch{return null}
}
