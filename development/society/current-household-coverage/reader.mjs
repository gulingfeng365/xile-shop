// Owner-only optional decision-support attachment; no routes, write API, or asset rights.
import {currentOpeningPin} from '../current-opening-r2/national-opening-r2-reader.mjs';
import {readIncomeAggregate} from '../pop-formal-income-runtime.mjs';
import {pickIncomeProjection,TARGET} from '../world63-c38-income-distribution.mjs';
export const householdCoverageAuthority=Symbol('trusted owner household coverage');
const N=x=>Number.isSafeInteger(x)&&x>=0;
const assert=x=>{if(!x)throw Error('household coverage unavailable')};
const D=x=>typeof x==='string'&&/^YD-[A-Z0-9-]{3,40}$/.test(x);
const closure='0e23f5cd78e64744f28455a34177fe66b1cef8e58516b9cd97fad6e4dc9f7aeb';
export const housingEvidenceSQL=`SELECT r.district district,count(*) registeredUnits,sum(r.verified_sleeping_places) verifiedSleepingPlaces,
 count(a.assignment_id) assignmentRecords,coalesce(sum(a.member_count),0) assignedMembers,
 sum(CASE WHEN a.member_count=1 THEN 1 ELSE 0 END) singleAssignments,
 sum(CASE WHEN a.member_count>1 THEN 1 ELSE 0 END) multiAssignments
 FROM world63_residential_unit_registration_v1 r
 LEFT JOIN world63_residential_family_assignment_v1 a
 ON a.epoch_id=r.epoch_id AND a.epoch_at=r.epoch_at AND a.home_id=r.home_id AND a.world_version<=? AND a.world_ms<=?
 WHERE r.epoch_id=? AND r.epoch_at=? AND r.world_version<=?
 GROUP BY r.district ORDER BY r.district`;
export const vehicleEvidenceSQL=`SELECT count(*) AS purchaseRecords,
 coalesce((SELECT count(*) FROM world63_family_vehicle_rights_v1 r WHERE r.epoch_id=? AND r.epoch_at=? AND r.world_version<=?
 AND r.issued_ms<=? AND r.until_ms>? AND r.domain='parking'
 AND NOT EXISTS(SELECT 1 FROM world63_family_vehicle_rights_v1 n WHERE n.epoch_id=r.epoch_id AND n.epoch_at=r.epoch_at AND n.domain=r.domain AND n.resource=r.resource AND n.revision>r.revision AND n.world_version<=? AND n.issued_ms<=?)),0) AS currentParkingEvidenceRecords
 FROM world63_family_vehicle_checkout_v1 c JOIN society_receipts s ON s.actor=c.actor AND s.request_id=c.request_id
 WHERE c.epoch_id=? AND c.epoch_at=? AND s.version<=? AND s.world_ms<=?`;
const keys=['registeredUnits','verifiedSleepingPlaces','assignmentRecords','assignedMembers','singleAssignments','multiAssignments'];
const empty=()=>Object.fromEntries(keys.map(k=>[k,0]));
const clockKeys=['epochId','epochAt','worldVersion','processedWorldMs','clockRevision','paused'];
function validClock(h){return h?.ok===true&&h.source==='formal-committed-processed-clock-v1'&&h.epochId===currentOpeningPin.anchor[0]&&h.epochAt===currentOpeningPin.anchor[1]&&N(h.worldVersion)&&h.worldVersion>=currentOpeningPin.anchor[2]&&N(h.processedWorldMs)&&h.processedWorldMs>=currentOpeningPin.anchor[3]&&N(h.clockRevision)&&N(h.authoritativeWorldMs)&&h.authoritativeWorldMs>=h.processedWorldMs&&h.lagMs===h.authoritativeWorldMs-h.processedWorldMs&&h.maxActualEventWorldMs===h.processedWorldMs&&typeof h.paused==='boolean'&&h.authorizesPay===false&&h.writes===0&&h.clockWrites===0}
function matchView(v,h){return v?.ok===true&&v.modelOnly===true&&v.staticOpening===true&&v.manifestHash===currentOpeningPin.manifestHash&&v.storageClosureHash===closure&&v.formalWrites===0&&v.executedEvents===0&&v.activationReady===false&&v.observedCurrent?.version===h.worldVersion&&v.observedCurrent?.elapsedMs===h.processedWorldMs-h.epochAt&&v.coverage?.districts===296&&v.coverage.completeSeal===true&&v.national?.population===25000000&&v.national?.households===13227834}
function additive(r){assert(keys.every(k=>N(r[k]))&&r.assignmentRecords<=r.registeredUnits&&r.verifiedSleepingPlaces>=r.registeredUnits&&r.verifiedSleepingPlaces<=4*r.registeredUnits&&r.singleAssignments+r.multiAssignments===r.assignmentRecords&&r.assignedMembers>=r.singleAssignments+2*r.multiAssignments&&r.assignedMembers<=r.singleAssignments+4*r.multiAssignments&&r.assignedMembers<=r.verifiedSleepingPlaces);return Object.fromEntries(keys.map(k=>[k,r[k]]))}
function comparison(model,registered){assert(N(model?.population)&&N(model?.households)&&model.households<=model.population&&N(model.assignedModelPosts));return {
 modelOpening:{population:model.population,households:model.households,assignedModelPosts:model.assignedModelPosts},
 formalRegistrationEvidence:registered,
 unrepresentedModelHouseholds:Math.max(0,model.households-registered.registeredUnits),
 unrepresentedModelResidents:Math.max(0,model.population-registered.verifiedSleepingPlaces),
 evidenceCoverage:{registeredUnitsPerModelHousehold:model.households?registered.registeredUnits/model.households:null},
 actualVacancy:null,actualHousingShortage:null,actualTenantHouseholds:null,actualOwnerOccupiedHouseholds:null,
 actualOccupancy:null,authorizesAllocation:false}}
function requestOK(r,env,actor,report){const u=new URL(r.url),p=u.searchParams,o=r.headers.get('origin'),s=r.headers.get('sec-fetch-site');
return r.method==='GET'&&u.origin==='https://xn--fjqs1p.shop'&&u.pathname==='/api/world/world63/society'&&!u.hash&&(!o||o===u.origin)&&(!s||s==='same-origin')&&r.headers.get('X-Xile-Map-Mode')==='national-63'&&!r.headers.get('Accept')?.includes('text/html')&&[...p.keys()].length===2&&p.getAll('feed').length===1&&p.getAll('section').length===1&&p.get('feed')==='national-statistics'&&p.get('section')==='economy'&&env?.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&typeof actor==='string'&&actor!==''&&actor===env.XILE_OWNER_UID&&report?.ok===true&&report.readOnly===true&&report.schema==='world63-statistics-v1'&&report.section==='economy'}
function validIncomeSummary(p){return p?.manifestId==='abca3870754dc31f738a139ab1b95d921c3752bde5f2ddcd2156fb578ee28cde'&&p.sourceCatalogManifest==='5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e'&&p.sourceIdentityRoot==='4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274'&&p.allocationHash==='59e4ab46617ca965d1d56f30dd4df72fe3180b12827255346f39e5ff3bca7280'&&p.population===25000000&&p.aliasOnly===true&&p.authorizesAssets===false&&p.authorizesEmployment===false}
function incomeRows(a){return {people:a.people,households:a.households,singleHouseholds:a.singleHouseholds,multiHouseholds:a.multiHouseholds,
 meanHousehold:a.meanHousehold,meanAffordableRent:a.meanAffordableRent,
 groups:a.groups.map(g=>({name:g.name,people:g.people,households:g.households,singleHouseholds:g.singleHouseholds,multiHouseholds:g.multiHouseholds,meanHousehold:g.meanHousehold,meanAffordableRent:g.meanAffordableRent}))}}
async function historicalIncomeReference(readIncomeSource,env,request,opening,selectedDistrict){
 if(typeof readIncomeSource!=='function')return null;
 try{const source=await readIncomeSource(env,request);if(!validIncomeSummary(source?.c38Summary))return null;
 const p=await readIncomeAggregate(source.incomeEncoded),all=pickIncomeProjection(p);if(!all||all.people!==opening.national.population||all.households!==opening.national.households)return null;
 const district=selectedDistrict===undefined?null:pickIncomeProjection(p,{district:selectedDistrict});
 if(selectedDistrict!==undefined&&(!district||district.people!==opening.district?.population||district.households!==opening.district?.households))return null;
 return {sourceSHA:'284e23a29802487885af6347a95f7be4fdce675bd94cfd39050e87c936602dd9',scope:'historical-C38-projected-household-income-not-current-paid-income',currency:TARGET.currency,calibration:{gini:p.calibration.gini,s80s20:p.calibration.s80s20,targetGini:TARGET.gini,targetS80s20:TARGET.s80s20},
 national:incomeRows(all),district:district?incomeRows(district):null,actualRent:null,actualIncome:null,authorizesPay:false};
 }catch{return null}
}
export function createHouseholdCoverageReader({authorize,readProcessedHead,openingReader,readIncomeSource}={},authority){
assert(authority===householdCoverageAuthority&&typeof authorize==='function'&&typeof readProcessedHead==='function'&&typeof openingReader?.forStatistics==='function');
return Object.freeze({async forStatistics({request,env,actor,report,selectedDistrict,openingView}={}){
try{
if(!requestOK(request,env,actor,report)||await authorize(request,env)!==actor||!env.XILE_DB||(selectedDistrict!==undefined&&!D(selectedDistrict)))return null;
// Caller must not pass an untrusted client view: always run trusted opening owner reader.
assert(openingView===undefined);
const before=await readProcessedHead(env);assert(validClock(before));
const v=await openingReader.forStatistics({request,env,actor,report,selectedDistrict});assert(matchView(v,before));
assert(report.asOf?.version===before.worldVersion&&report.asOf?.worldMs===before.processedWorldMs&&report.asOf?.elapsedMs===before.processedWorldMs-before.epochAt&&report.asOf?.paused===before.paused);
const {epochId:e,epochAt:t,worldVersion:w,processedWorldMs:m}=before;
const [h,veh]=await Promise.all([
env.XILE_DB.prepare(housingEvidenceSQL).bind(w,m,e,t,w).all(),
env.XILE_DB.prepare(vehicleEvidenceSQL).bind(e,t,w,m,m,w,m,e,t,w,m).all()]);
assert(h?.success===true&&Array.isArray(h.results)&&h.results.length<=296&&veh?.success===true&&Array.isArray(veh.results)&&veh.results.length===1);
const total=empty(),seen=new Map();
for(const r of h.results){assert(D(r.district)&&!seen.has(r.district));const row=additive(r);seen.set(r.district,row);for(const k of keys)total[k]+=row[k];}
additive(total);
const q=veh.results[0];assert(N(q.purchaseRecords)&&N(q.currentParkingEvidenceRecords));
const income=await historicalIncomeReference(readIncomeSource,env,request,v,selectedDistrict);
const after=await readProcessedHead(env);assert(validClock(after)&&clockKeys.every(k=>after[k]===before[k])&&after.authoritativeWorldMs>=before.authoritativeWorldMs&&await authorize(request,env)===actor&&actor===env.XILE_OWNER_UID);
let district=null;
if(selectedDistrict!==undefined){assert(v.coverage.requestedDistrictHashVerified===true&&v.district?.district===selectedDistrict);district={id:selectedDistrict,...comparison(v.district,seen.get(selectedDistrict)||empty())}}
return {ok:true,readOnly:true,modelOnlyComparison:true,anchor:v.baseline,observedCurrent:v.observedCurrent,
 national:comparison(v.national,total),district,formalVehicleEvidence:{purchaseRecords:q.purchaseRecords,currentParkingEvidenceRecords:q.currentParkingEvidenceRecords,actualOwnership:null,actualParkingCapacity:null,actualPrivateCarUsage:null,authorizesPurchase:false},
 historicalIncomeReference:income,currentModelIncomeDistribution:null,currentFormalIncome:null,actualWages:null,sourceManifest:v.manifestHash,writes:0,
 warnings:['Registration coverage is not actual housing shortage or vacancy.','Assignment records do not prove current occupancy, rent, or ownership.','Purchase/parking evidence records are not vehicle fleet/space capacity.','Historical C38 reference income and affordable-rent estimates are not current earned income or rental prices; never infer from opening cash.']};
}catch{return null}}});
}
