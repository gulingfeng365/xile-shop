// F joins district-level evidence from the original E planning dashboard,
// not a replica of the E capacity model. No private records, route-to-capacity
// attribution, allocation or actual service impact inferred.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const pinKeys=['revision','mapManifestDigest','baseProofDigest','specializedManifestDigest','residentialExportDigest'];
const hex=(s,n=64)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const pinValid=p=>hex(p?.revision,40)&&pinKeys.slice(1).every(k=>hex(p?.[k]));
const same=(a,b)=>pinKeys.every(k=>a?.[k]===b?.[k]);
const groupKeys={
 model:['modelPopulation','modelEmployed','modelJobs','modelPupilDemand','modelSchoolSeats','modelClinicDailyDemand','modelClinicDailyCapacity'],
 mapped:['mappedNonresidentialBuildings','mappedNonresidentialFootprintM2','namedSchoolMappedSeatsLowerBound','mappedFixedWorksitesVerified','mappedClinicWaitingStationsLowerBound','mappedClinicProviderStationsLowerBound'],
 candidate:['candidateSchoolAreaPlaces','candidateClinicAreaConsultRooms','candidateOfficeAreaWorkstations'],
 formal:['formalResidents','formalStaffedSchoolSeats','formalClinicDailyCapacity','formalDistrictJobs','formalSchoolGap','formalClinicGap','formalEmploymentGap']
};
const unavailable=reason=>({status:'unavailable',reason,formalImpact:null,activationEligible:false});
export function createFSceneCapacityReader({readCurrentPin,readE}={}){
 if(typeof readCurrentPin!=='function'||typeof readE!=='function')throw Error('explicit E owner reader required');
 return async function readSceneCapacity(authority,{districtId,aPin}={}){
  let current;try{current=await readCurrentPin();}catch{return unavailable('E-current-source-unavailable');}
  if(!pinValid(current)||current.revision!==aPin?.sourceRevision||current.mapManifestDigest!==aPin?.manifestDigest)
   return unavailable('E-source-map-pin-mismatch');
  const pin=Object.fromEntries(pinKeys.map(k=>[k,current[k]]));
  try{
   const response=await readE(authority,'/candidate-planning-capacity?'+new URLSearchParams({districtId,...pin}));
   if(response?.status!==200)return unavailable(response?.status===403?'E-district-read-denied':response?.status===409?'E-source-pin-stale':'E-district-read-unavailable');
   const value=await response.json();
   if(!same(pin,await readCurrentPin())||!same(pin,value.pin))return unavailable('E-source-pin-stale');
   if(value.scope!=='district-planning-capacity-preview-v1'||value.districtId!==districtId||value.formalWriteAuthorized!==false||
    value.activationEligible!==false||!hex(value.sourceDigests?.district)||Object.values(value.sections?.formal??{}).some(x=>x!==null))return unavailable('E-response-scope-mismatch');
   let sourceBindings=null;
   if(value.sourceBindings!==undefined){
    const a=value.sourceBindings?.baseAndSpecialized,b=value.sourceBindings?.residential;
    const good=x=>{if(!x||!hex(x.bindingDigest))return false;const {bindingDigest,...body}=x;return hash(body)===bindingDigest;};
    if(!good(a)||!good(b)||a.scope!=='district-base-and-specialized-source-binding-v1'||b.scope!=='C-residential-export-source-binding-v1'||
      a.districtId!==districtId||b.districtId!==districtId||a.revision!==pin.revision||b.revision!==pin.revision||
      a.baseProofDigest!==pin.baseProofDigest||a.mapManifestDigest!==pin.mapManifestDigest||a.specializedManifestDigest!==pin.specializedManifestDigest||
      b.residentialExportDigest!==pin.residentialExportDigest||a.baseDistrictDigest!==value.sourceDigests.district||
      a.specializedSourceDigest!==value.sourceDigests.specialized||a.specializedArchiveDistrictDigest!==value.sourceDigests.specializedArchiveDistrict||
      b.summaryDigest!==value.sourceDigests.residentialSummary||b.districtArchiveDigest!==value.sourceDigests.residentialArchiveDistrict)return unavailable('E-source-binding-unverified');
    sourceBindings={baseAndSpecialized:a.bindingDigest,residential:b.bindingDigest};
   }
   const sections={};
   for(const [group,keys] of Object.entries(groupKeys)){
    const src=value.sections?.[group];if(!src||keys.some(k=>!Object.hasOwn(src,k)||src[k]!==null&&(!Number.isFinite(src[k])||src[k]<0)))return unavailable('E-metric-evidence-invalid');
    sections[group]=Object.fromEntries(keys.map(k=>[k,src[k]]));
   }
   return {status:'source-district-planning-context',scope:'E-district-level-only',districtId,pin,sourceDigest:value.sourceDigests.district,
    sections,sourceBindings,attributionToSceneryNode:null,formalImpact:null,formalAccess:null,activationEligible:false};
  }catch{return unavailable('E-district-read-unavailable');}
 }
}
