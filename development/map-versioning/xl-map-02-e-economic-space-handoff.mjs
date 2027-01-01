// Original economy/workforce owner read contracts stay independent. The
// adapter exports only candidate-space constraints and public aggregates;
// no monetary account, identity, roster, recruitment, budget or GDP model.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
import {address,industries} from '../../site/city2d-jobs.js';
import {mapCities} from '../../site/city2d-cities.js';
import {isPopulationValidationContext} from './xl-map-02-e-population-validation-context.mjs';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sha=x=>createHash('sha256').update(x).digest('hex');
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const all=new Map(territories.map(x=>[x.id,x]));
const ancestors=d=>{const c=all.get(d)?.parentId,s=all.get(c)?.parentId;return [d,c,s,'YD']};
function parsePinned(json,pin){if(typeof json!=='string'||!hex(pin)||sha(json)!==pin)throw Error('owner proof pin mismatch');return JSON.parse(json)}
// These are prior owner-published aggregate snapshots, not a current live
// read, and not joined to district counts or each other's different versions.
export function createHistoricalEconomyOwnerContext({physicalJson,physicalDigest,workforceJson,workforceDigest,macroProofJson=null,macroProofDigest=null,periodProofJson=null,periodProofDigest=null,activityProofJson=null,activityProofDigest=null,businessProofJson=null,businessProofDigest=null,replayProofJson=null,replayProofDigest=null,populationValidation=null}={}){
 const p=parsePinned(physicalJson,physicalDigest),w=parsePinned(workforceJson,workforceDigest).actualSource;
 if(!nat(p.worldVersion)||!nat(p.worldMs)||!Array.isArray(p.citySectors)||p.citySectors.length!==63||p.citySectorColumns?.join('|')!=='actualUnits|verifiedPhysicalUnits|verifiedSites|uniqueWorkstations|baseRole0Stations|baseRole1Stations|baseRole2Stations|baseRole3Stations|baseRole4Stations'||p.citySectors.some(c=>!Array.isArray(c)||c.length!==12||c.some(r=>!Array.isArray(r)||r.length!==9||r.some(x=>!nat(x))))||
 !w||!nat(w.head?.worldVersion)||!nat(w.head?.worldMs)||w.writes!==0||!Array.isArray(w.sectors)||w.sectors.length!==12||w.sectors.some((x,i)=>x.sector!==i||x.actualAvailableVacancies!==null||x.actualEmployment!==null))throw Error('wrong owner aggregate scope');
 let macro=null;
 if(macroProofJson!==null||macroProofDigest!==null){
  const v=parsePinned(macroProofJson,macroProofDigest);
  if(v.validation?.noProductionWrites!==true||v.validation.actualReadOnlyProductionAggregate?.written!==0||v.validation.actualReadOnlyProductionAggregate?.changes!==0||v.validation.formalMacroSettlement!=='unconnected; GDP/real GDP and CPI unavailable'||v.allSignedStaticUnchanged!==true||!v.validation.v8?.includes('same actual owner SQL')||!v.validation.v8?.includes('formal GDP unknown'))throw Error('wrong macro owner validation proof');
  // Aggregate values intentionally absent due small private sample. Only
  // provenance/validation is exported, never inferred current observations.
  macro={scope:'owner-validation-metadata-only-not-statistics',source:'r850-economy-owner-sample-proof',sourceProofDigest:macroProofDigest,ownerReadValidated:true,formalMacroSettlementConnected:false,currentEmployment:null,currentIncome:null,currentGDP:null,currentCPI:null,formalWriteAuthorized:false};
 }
 let period=null,activity=null;
 if(periodProofJson!==null||periodProofDigest!==null){
  const v=parsePinned(periodProofJson,periodProofDigest),r=v.validation?.actualProductionReadOnly;
  if(v.validation?.noProductionWrites!==true||v.validation.nativeSQL?.productionWrites!==0||r?.meta?.written!==0||r.meta.changes!==0||r.headStable!==true||r.closedWindowExists!==false||r.smallSampleValuesOmitted!==true||v.validation.formalCalendarMonth!=='unknown, no authoritative closed-month ledger'||v.validation.formalGDP!=='unknown'||!v.validation.v8?.includes('GDP unknown'))throw Error('wrong receipt-period validation proof');
  period={scope:'owner-period-reconciliation-validation-metadata-only',source:'r853-economy-receipt-period-proof',sourceProofDigest:periodProofDigest,typedWageRentReceiptReadValidated:true,cadence:'30-authoritative-game-day-accounting-interval-not-civil-calendar-month',displayCalendarDoesNotAuthorizeAccrual:true,authoritativeElapsedSettlementCursorRequired:true,closedWindowFoundAtValidationSnapshot:false,smallSampleAmountsOmitted:true,currentWageAmount:null,currentRentAmount:null,currentClosedPeriodAvailable:null,calendarMonthGDP:null,formalWriteAuthorized:false};
 }
 if(activityProofJson!==null||activityProofDigest!==null){
  const v=parsePinned(activityProofJson,activityProofDigest);
  if(v.productionWrites!==0||v.formalWrites!==0||v.approvalPinsDefaultNull!==true||v.bindingsUntouched!==true||v.allEmbeddedAssetsUnchanged!==true||v.packedOwnerNative?.exitCode!==0||v.packedOwnerNative.default404BeforeAuthRead!==true)throw Error('wrong continuous activity owner route validation proof');
  activity={scope:'owner-continuous-activity-route-validation-metadata-only',source:'r853-first-continuous-owner-route-proof',sourceProofDigest:activityProofDigest,ownerRouteNativeValidation:true,approvalPinsDefaultNull:true,productionWrites:0,formalWrites:0,currentFormalActivity:null,currentEmployment:null,currentOnDuty:null,formalWriteAuthorized:false};
 }
 let business=null;
 if(businessProofJson!==null||businessProofDigest!==null){
  const v=parsePinned(businessProofJson,businessProofDigest),r=v.validation?.actualProductionReadOnly;
  if(v.validation?.noProductionWrites!==true||r?.baselineMeta?.written!==0||r.candidateMeta?.written!==0||r.privateSampleValuesOmitted!==true||r.oldSame!==true||v.validation.coverage!=='partial original commercial accounting postings only'||v.validation.formalCalendarMonth!=='unknown'||v.validation.GDP!=='unknown'||!v.validation.v8?.includes('active actual handler same query count'))throw Error('wrong business period validation proof');
  business={scope:'owner-business-period-validation-metadata-only',source:'r855-economy-business-period-proof',sourceProofDigest:businessProofDigest,originalCommercialBookReadValidated:true,coverage:'partial-original-commercial-accounting-postings-only',timeBasis:'closed-posted-four-game-hour-shifts/epoch-relative-thirty-game-day-window-not-civil-month',displayCalendarDoesNotAuthorizeAccrual:true,authoritativeElapsedSettlementCursorRequired:true,privateSampleAmountsOmitted:true,currentRevenue:null,currentCosts:null,currentWages:null,currentNetProfit:null,currentClosedPeriodAvailable:null,calendarMonthGDP:null,formalWriteAuthorized:false};
 }
 let replay=null;
 if(replayProofJson!==null||replayProofDigest!==null){
  const v=parsePinned(replayProofJson,replayProofDigest),t=v.ownerNative;
  if(v.historicalPinDefaultNull!==true||v.existingScopeAndRealClockUnchanged!==true||v.productionWrites!==0||v.all267AssetsUnchanged!==true||v.bindingsUnchanged!==true||t?.exitCode!==0||t.displayCalendarIndependent!==true||t.writeCalls!==0||t.knownLagLiveRejectedHistoricalPreviewReached!==true||t.negativePausedRevisionFutureExpiryRejected!==true)throw Error('wrong historical model replay validation proof');
  replay={scope:'historical-model-replay-validation-metadata-only',source:'r855-historical-model-replay-proof',sourceProofDigest:replayProofDigest,ruleBasis:'R857 PROJECT_RULES 7/7.1',simulationPreviewValidated:true,historicalPinDefaultNull:true,displayCalendarIndependent:true,authoritativeElapsedSettlementCursorRequired:true,displayCalendarChangeDoesNotCreateOrRevokeBusinessReceipts:true,formalActivityAuthorized:false,actualAttendance:null,actualEmployment:null,actualWageAccrual:null,actualRentAccrual:null,actualCumulativeRevenue:null,formalWriteAuthorized:false};
 }
 if(populationValidation!==null&&!isPopulationValidationContext(populationValidation))throw Error('unverified population publication context');
 return Object.freeze({
  pins:{physicalDigest,workforceDigest,...(macro?{macroProofDigest}:{}),...(period?{periodProofDigest}:{}),...(activity?{activityProofDigest}:{}),...(business?{businessProofDigest}:{}),...(replay?{replayProofDigest}:{}),...(populationValidation?{populationValidationDigest:populationValidation.digest}:{})},
  read(cityId,sector){
   const city=mapCities.findIndex(c=>c.id===cityId);if(city<0||!nat(sector)||sector>=12)return null;
   const row=p.citySectors[city][sector],workforce=w.sectors[sector];
   return {historicalPhysicalCitySector:{source:'existing-formal-physical-worksite-read-proof',scope:'city-sector-not-district',worldVersion:p.worldVersion,worldMs:p.worldMs,cityId,sector,actualUnitsAtSnapshot:row[0],verifiedPhysicalUnitsAtSnapshot:row[1],verifiedSitesAtSnapshot:row[2],uniqueWorkstationsAtSnapshot:row[3],actualVacancies:null,formalWriteAuthorized:false},
    historicalWorkforceNationalSector:{source:'existing-formal-workforce-capacity-read-proof',scope:'national-sector-not-city-or-district',worldVersion:w.head.worldVersion,worldMs:w.head.worldMs,sector,configuredRoleQuotesAtSnapshot:workforce.configuredRoleQuotes,legacySlotsAtSnapshot:workforce.legacySlotsObserved,actualEmployment:null,actualAvailableVacancies:null,approvedPayrollBudget:null,formalWriteAuthorized:false},...(macro?{macroValidationContext:structuredClone(macro)}:{}),...(period?{periodValidationContext:structuredClone(period)}:{}),...(activity?{activityValidationContext:structuredClone(activity)}:{}),...(business?{businessValidationContext:structuredClone(business)}:{}),...(replay?{replayValidationContext:structuredClone(replay)}:{}),...(populationValidation?{populationValidationContext:populationValidation.read()}: {})};
  }
 });
}
function mappedRows(observation,revision){
 if(observation?.scope!=='fixed-worksite-map-observation-national-v1'||observation.revision!==revision||observation.formalWriteAuthorized!==false||observation.formalJobs!==null||!Array.isArray(observation.districts)||observation.districts.length!==296)throw Error('wrong original map observation');
 const by=new Map(),seen=new Set();
 for(const d of observation.districts){
  if(all.get(d.districtId)?.tier!=='district'||all.get(d.districtId).parentId!==d.cityId||by.has(d.districtId)||d.formalJobs!==null||d.formalClinicCapacity!==null)throw Error('invalid district map scope');
  const {sourceDigest,...core}=d;if(h(core)!==sourceDigest)throw Error('map observation digest mismatch');
  const city=mapCities.findIndex(c=>c.id===d.cityId),sectors=new Map();
  for(const r of d.records){
   if(!nat(r.sector)||r.sector>=12||city<0||address(city,r.sector).id!==r.plotId||seen.has(r.plotId)||r.scope!=='mapped-source-station-routes-only'||r.actualAvailableJobs!==null||r.formalPresence!==false||!Array.isArray(r.reachableRoleStations)||new Set(r.reachableRoleStations).size!==r.reachableRoleStations.length)throw Error('original worksite mismatch');
   seen.add(r.plotId);sectors.set(r.sector,{siteId:r.plotId,mappedRoleStationsLowerBound:r.reachableRoleStations.length,mappedClinicWaitingLowerBound:r.sector===4?r.reachableClinicWaitingStations.length:null,mappedClinicProviderLowerBound:r.sector===4?r.reachableClinicProviderStations.length:null});
  }
  by.set(d.districtId,{districtId:d.districtId,cityId:d.cityId,sourceDigest,sectors});
 }
 return by;
}
export function createEconomicSpaceHandoff({revision,mapObservation,baseProofDigest,functionalPolicyDigest,ownerContext,readBaseDistrict,readFunctionalDistrict,readCandidateGroup}={}){
 if(!hex(baseProofDigest)||!hex(functionalPolicyDigest)||typeof ownerContext?.read!=='function'||[readBaseDistrict,readFunctionalDistrict,readCandidateGroup].some(f=>typeof f!=='function'))throw Error('owner readers required');
 const mapped=mappedRows(mapObservation,revision),cache=new Map();
 const scopeCache=new Map();
 return Object.freeze({
  async readDistrict({districtId,expectedFunctionalDigest,expectedCandidateDigest,sector}={}){
   const mapRow=mapped.get(districtId);if(!mapRow||!nat(sector)||sector>=12||!hex(expectedFunctionalDigest)||!hex(expectedCandidateDigest))return null;
   const [base,capacity,selection]=await Promise.all([readBaseDistrict(districtId),readFunctionalDistrict(districtId),readCandidateGroup(districtId)]);
   if(base?.scope!=='unified-district-space-v1'||base.districtId!==districtId||base.revision!==revision||base.formalWriteAuthorized!==false||
    capacity?.scope!=='functional-room-capacity-district-v1'||capacity.districtId!==districtId||capacity.revision!==revision||capacity.archiveKind!=='specialized-additive'||capacity.policyDigest!==functionalPolicyDigest||capacity.digest!==expectedFunctionalDigest||capacity.formalCapacity!==null||capacity.formalWriteAuthorized!==false||
    selection?.scope!=='candidate-combination-impact-v1'||selection.id!==districtId||selection.digest!==expectedCandidateDigest||selection.formalCapacity!==null||selection.formalWriteAuthorized!==false)return null;
   const {digest:baseDigest,...baseCore}=base,{digest:capacityDigest,...capCore}=capacity;
   if(h(baseCore)!==baseDigest||h(capCore)!==capacityDigest)return null;
   const key=districtId+':'+sector,sourceDigest=h([baseDigest,mapRow.sourceDigest,capacityDigest,selection.digest,ownerContext.pins,sector]);
   const prior=cache.get(key);if(prior?.sourceDigest===sourceDigest)return structuredClone(prior);
   const station=mapRow.sectors.get(sector)??null,cityIndex=mapCities.findIndex(c=>c.id===mapRow.cityId),sourceSite=cityIndex<0?null:address(cityIndex,sector).id;
   const functional=capacity.sectorPolicies.filter(p=>p.sector===sector);
   if(functional.some(p=>p.siteId!==sourceSite||p.formalCapacity!==null))return null;
   const selected=selection.candidateReviews.filter(r=>r.buildingId===sourceSite);
   const core={scope:'economic-sector-space-handoff-v1',revision,districtId,cityId:mapRow.cityId,sector,sectorName:industries[sector].name,sourceDigest,
    lineage:ancestors(districtId),sourcePins:{baseProofDigest,modelDigest:base.modelDigest,mapObservationDigest:mapRow.sourceDigest,functionalPolicyDigest,functionalDistrictDigest:capacityDigest,candidateGroupDigest:selection.digest,...ownerContext.pins},
    modelDistrictDemand:{modeledPopulation:base.metrics.modelPopulation,modeledEmployed:base.metrics.modelEmployed,modeledJobs:base.metrics.modelJobs,modeledSectorJobs:null,scope:'district-model-not-sector-vacancy'},
    mappedWorksiteLowerBound:station?{...station,scope:'original-fixed-worksite-first-floor-route-observation-not-hiring'}:null,
    candidateSectorRoomScenarios:functional.map(p=>({policyId:p.policyId,unit:p.unit,siteId:p.siteId,matchedRooms:p.matchedRooms,areaScenarioUnits:p.areaScenarioUnits,equipmentScenarioUnits:p.equipmentScenarioUnits,complianceScenarioUnits:p.complianceScenarioUnits,formalCapacity:null})),
    selectedCandidateReviews:selected.map(r=>({buildingId:r.buildingId,ownerReferenceDigest:r.ownerReferenceDigest,impactDigest:r.impactDigest,transportReviewDigest:r.transportReviewDigest,reason:r.reason,footprintDeltaM2:r.footprintDeltaM2,formalCapacity:null})),unattributedOtherDistrictCandidates:selection.candidateReviews.length-selected.length,
    ownerContext:ownerContext.read(mapRow.cityId,sector),actualEmployment:null,actualVacancies:null,actualOnDuty:null,actualOperatingCapacity:null,actualBusinessHours:null,approvedPayrollBudget:null,GDP:null,authorizesEmployment:false,authorizesPay:false,formalWriteAuthorized:false};
   cache.set(key,core);return structuredClone(core);
  },
  // Selected-combination aggregate belongs to the existing group index.
  // No new national/model aggregation. Cache each parent scope only if its
  // own selected digest changes; caller may independently read unchanged ones.
  async readCandidateScope({id,expectedDigest}={}){
   const g=await readCandidateGroup(id);if(g?.scope!=='candidate-combination-impact-v1'||g.id!==id||g.digest!==expectedDigest||g.formalCapacity!==null||g.formalWriteAuthorized!==false)return null;
   if(scopeCache.get(id)?.digest===g.digest)return structuredClone(scopeCache.get(id));
   const core={scope:'economic-candidate-space-constraint-v1',id,digest:g.digest,selectedCandidates:g.selectedPhysicalCandidates,candidateFootprintM2:g.candidateFootprintM2,footprintDeltaM2:g.footprintDeltaM2,candidateGrossM2:g.candidateGrossM2,candidateFunctionalRooms:g.candidateFunctionalRooms,actualJobs:null,actualOperatingCapacity:null,formalWriteAuthorized:false};
   scopeCache.set(id,core);return structuredClone(core);
  },
  stats:()=>({districtSectorEntries:cache.size,candidateScopeEntries:scopeCache.size})
 });
}

const route='/candidate-economic-space-handoff',pinKeys=['revision','baseProofDigest','functionalPolicyDigest','physicalDigest','workforceDigest'];
const headers={'Cache-Control':'private, no-store','Vary':'Authorization, Cookie','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'"};
const deny=status=>new Response(null,{status,headers});
const ownerOptionalPins=['macroProofDigest','periodProofDigest','activityProofDigest','businessProofDigest','replayProofDigest','populationValidationDigest'];
const eq=(a,b)=>pinKeys.every(k=>a?.[k]===b?.[k])&&ownerOptionalPins.every(k=>(a?.[k]??null)===(b?.[k]??null));
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const format=x=>x===null?'未知':typeof x==='number'?x.toLocaleString('zh-CN',{maximumFractionDigits:3}):x;
function page(v,pin){
 const table=(title,data)=>'<section><h2>'+esc(title)+'</h2><table>'+Object.entries(data).filter(([,x])=>x===null||['string','number','boolean'].includes(typeof x)).map(([k,x])=>'<tr><th>'+esc(k)+'</th><td>'+esc(format(x))+'</td></tr>').join('')+'</table></section>';
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>经济空间约束交接</title><style>body{font:16px system-ui;margin:auto;max-width:820px;padding:16px;background:#f5f7fa;color:#1b2b3d}section{background:white;margin:12px 0;padding:12px}table{width:100%;table-layout:fixed;border-collapse:collapse}td,th{text-align:left;overflow-wrap:anywhere;padding:7px;border-bottom:1px solid #ddd}p,h1{overflow-wrap:anywhere}</style><h1>经济空间约束交接 · '+esc(v.sectorName+' · '+v.districtId)+'</h1><p>当前候选地图源几何版本 '+esc(v.revision)+'（与历史owner快照分开）</p><p>设计候选不创造岗位、工资、营业许可，也不能从历史城市行业总量分摊当前区级岗位。</p>'+table('区级原模型需求（非行业空缺）',v.modelDistrictDemand)+table('原固定地点地图工位下界',v.mappedWorksiteLowerBound??{mappedRoleStationsLowerBound:null})+v.candidateSectorRoomScenarios.map(p=>table('行业已证功能房间面积情景',p)).join('')+(v.candidateSectorRoomScenarios.length?'':'<p>本区本行业候选空间未知。</p>')+v.selectedCandidateReviews.map(p=>table('选中候选审阅约束',p)).join('')+table('原工作地点owner历史城市行业快照（独立版本）',v.ownerContext.historicalPhysicalCitySector)+table('原就业owner历史全国行业快照（独立版本）',v.ownerContext.historicalWorkforceNationalSector)+(v.ownerContext.macroValidationContext?table('R853 owner样本验证（未保存私人小样本统计）',v.ownerContext.macroValidationContext):'')+(v.ownerContext.periodValidationContext?table('R855 工资租金周期对账验证（金额省略）',v.ownerContext.periodValidationContext):'')+(v.ownerContext.activityValidationContext?table('R855 持续活动owner验证（正式授权未获）',v.ownerContext.activityValidationContext):'')+(v.ownerContext.businessValidationContext?table('R856 原企业经营周期对账验证（金额省略）',v.ownerContext.businessValidationContext):'')+(v.ownerContext.replayValidationContext?table('R857 日历与历史模型续算验证（非正式出勤）',v.ownerContext.replayValidationContext):'')+(v.ownerContext.populationValidationContext?table('原600k历史未签模型方案（不是实际居民）',v.ownerContext.populationValidationContext.historicalUnsignedPopulationContinuation)+table('后续598464条件计划（未证原审批完成）',v.ownerContext.populationValidationContext.postPilotProposedContinuation)+table('家庭登记只读候选验证（非正式上线）',v.ownerContext.populationValidationContext.householdEnrollmentReadCandidate):'')+table('当前正式就业、营业和GDP', {actualEmployment:null,actualVacancies:null,actualOnDuty:null,actualOperatingCapacity:null,actualBusinessHours:null,approvedPayrollBudget:null,GDP:null})+'</html>';
}
export function createEconomicSpaceHandoffHandler({authorize,readCurrentPin,readDistrict,readCandidateScope}={}){
 if([authorize,readCurrentPin,readDistrict,readCandidateScope].some(f=>typeof f!=='function'))throw Error('owner readers required');
 return async req=>{
  const u=new URL(req.url),preview=u.pathname===route+'/preview',group=u.pathname===route+'/scope';
  if(!preview&&!group&&u.pathname!==route)return deny(404);if(req.method!=='GET')return deny(405);
  const keys=[...pinKeys,...ownerOptionalPins.filter(k=>u.searchParams.has(k)),...(group?['scopeId','candidateDigest']:['districtId','sector','functionalDigest','candidateDigest'])],pin=Object.fromEntries(pinKeys.map(k=>[k,u.searchParams.get(k)])),id=u.searchParams.get(group?'scopeId':'districtId'),sector=Number(u.searchParams.get('sector')),candidateDigest=u.searchParams.get('candidateDigest'),functionalDigest=u.searchParams.get('functionalDigest');
  for(const k of ownerOptionalPins)if(u.searchParams.has(k))pin[k]=u.searchParams.get(k);
  if(ownerOptionalPins.some(k=>pin[k]!==undefined&&!hex(pin[k]))||[...u.searchParams.keys()].length!==keys.length||keys.some(k=>u.searchParams.getAll(k).length!==1)||!/^[0-9a-f]{40}$/.test(pin.revision)||pinKeys.slice(1).some(k=>!hex(pin[k]))||!hex(candidateDigest)||group&&id!=='YD'&&!['state','city','district'].includes(all.get(id)?.tier)||!group&&(all.get(id)?.tier!=='district'||String(sector)!==u.searchParams.get('sector')||!nat(sector)||sector>=12||!hex(functionalDigest)))return deny(400);
  try{
   const scope={scopeId:id,sector:group?null:sector,pin};
   if(await authorize(req,scope)!==true)return deny(403);if(!eq(pin,await readCurrentPin()))return deny(409);
   const payload=group?await readCandidateScope({id,expectedDigest:candidateDigest}):await readDistrict({districtId:id,sector,expectedFunctionalDigest:functionalDigest,expectedCandidateDigest:candidateDigest});
   if(!eq(pin,await readCurrentPin()))return deny(409);if(await authorize(req,scope)!==true)return deny(403);if(!eq(pin,await readCurrentPin()))return deny(409);
   if(!payload||payload.formalWriteAuthorized!==false)return deny(404);
   if(group?(payload.id!==id||payload.digest!==candidateDigest||payload.actualJobs!==null||payload.actualOperatingCapacity!==null):(payload.districtId!==id||payload.sector!==sector||payload.revision!==pin.revision||payload.sourcePins.baseProofDigest!==pin.baseProofDigest||payload.sourcePins.functionalPolicyDigest!==pin.functionalPolicyDigest||payload.sourcePins.physicalDigest!==pin.physicalDigest||payload.sourcePins.workforceDigest!==pin.workforceDigest||ownerOptionalPins.some(k=>(payload.sourcePins[k]??null)!==(pin[k]??null))||payload.sourcePins.functionalDistrictDigest!==functionalDigest||payload.sourcePins.candidateGroupDigest!==candidateDigest||payload.actualEmployment!==null||payload.actualVacancies!==null||payload.actualOperatingCapacity!==null||payload.authorizesPay!==false||payload.authorizesEmployment!==false))return deny(503);
   return new Response(preview?page(payload,pin):JSON.stringify(payload),{headers:{...headers,'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8'}});
  }catch{return deny(503)}
 };
}
