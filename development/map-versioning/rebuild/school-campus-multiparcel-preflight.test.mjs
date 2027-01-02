import test from 'node:test';
import assert from 'node:assert/strict';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {loadMunicipalPlanningReservations} from './school-campus-municipal-planning-delta.mjs';
import {openVerifiedSchoolBoundaryContext} from './school-campus-site-review.mjs';
import {fileURLToPath} from 'node:url';
import {streetRect} from '../../../site/city2d-rebuild-block.js';
import {loadFixedCampusReservations,auditPreviouslySelectedConnectors,loadSoftIndustryReservations,loadLatestSoftIndustryReservations,loadCurrentSoftIndustryReservations,openSoftOwnerResolver,auditPreviouslySelectedSoftDelta,softFallbackPermitted,chooseCleanOrientationCombination,reviewSchoolMultiparcel,reviewSchoolMultiparcelV73,reviewSchoolMultiparcelV75,reviewSchoolMultiparcelV75Final} from './school-campus-multiparcel-preflight.mjs';

const files={schoolFile:process.env.SCHOOL_LAND_V3,institutionFile:process.env.INSTITUTION_LAND_V3,jointFile:process.env.JOINT_AREA_V3};
const hardInputs=[['extra','INSTITUTION_EXTRA_V1'],['station','STATION_SITE_V1'],['airport','AIRPORT_SITE_V1'],['annex','STATION_ANNEX_V1'],['annex6','STATION_ANNEX6_V1'],['annexFinal','STATION_ANNEX_FINAL_V1'],['retarget','INSTITUTION_RETARGET_V1']];
const softInputs=[['factory','FACTORY_SOFT_V3'],['freight','FREIGHT_SOFT_V2'],['shared','SHARED_SOFT_V1'],['ownerManifest','SOFT_OWNER_MANIFEST_V1'],['factoryCurrent','FACTORY_SOFT_CURRENT_V4'],['factoryLatest','FACTORY_SOFT_CURRENT_V5'],['legacy31','FACTORY_LEGACY31_V1'],['freightCurrent','FREIGHT_SOFT_CURRENT_V3'],['sharedCurrent','SHARED_SOFT_CURRENT_V2'],['school304Correction','INDUSTRY_SCHOOL304_V1'],['sharedRailCorrection','SHARED_RAIL_CORRECTION_V1'],['railOverlay','INDUSTRIAL_RAIL_OVERLAY_V1']];
function loadInputs(inputs){let missing=false;for(const [key,env] of inputs){const raw=process.env[env+'_RAW'];if(raw!==undefined){files[key+'Raw']=raw;delete process.env[env+'_RAW'];}else if(process.env[env])files[key+'File']=process.env[env];else missing=true;}return missing;}
const hardMissing=Object.values(files).some(v=>!v)||loadInputs(hardInputs),softMissing=loadInputs(softInputs);
const planningInputs={};let planningMissing=false;
 for(const [key,env] of [['fireLock','FIRE_PROVISIONAL_V1'],['fireRefit','FIRE_NATIVE_REFIT_V1'],['fireSummaryV3','FIRE_SUMMARY_V3'],['fireFullV3','FIRE_NATIVE_V3'],['designatedFactory','INDUSTRIAL_DESIGNATED_V1']]){
 const raw=process.env[env+'_RAW'];if(raw!==undefined){planningInputs[key+'Raw']=raw;delete process.env[env+'_RAW'];}else if(process.env[env])planningInputs[key+'File']=process.env[env];else planningMissing=true;}
 const municipalInputs={};let municipalMissing=false;
 for(const [key,env] of [['pilot','MUNICIPAL_PILOT_V1'],['remaining','MUNICIPAL_REMAINING_V1'],['protection','MUNICIPAL_PROTECTION_V1']]){
 const raw=process.env[env+'_RAW'];if(raw!==undefined){municipalInputs[key+'Raw']=raw;delete process.env[env+'_RAW'];}else if(process.env[env])municipalInputs[key+'File']=process.env[env];else municipalMissing=true;}
 const municipalReplacementRaw=process.env.MUNICIPAL_REPLACEMENT_V1_RAW;delete process.env.MUNICIPAL_REPLACEMENT_V1_RAW;
 const municipalReplacementFile=process.env.MUNICIPAL_REPLACEMENT_V1;
 const priorityRetentionRaw=process.env.SCHOOL_PRIORITY_RETAINED_RAW;delete process.env.SCHOOL_PRIORITY_RETAINED_RAW;
 const shardRaw=process.env.SOFT_OWNER_SHARDS_V1_RAW;delete process.env.SOFT_OWNER_SHARDS_V1_RAW;if(shardRaw)files.ownerShardsRaw=JSON.parse(shardRaw);
const retainedRaw=process.env.SCHOOL_RETAINED_COMPONENTS_V6_RAW;delete process.env.SCHOOL_RETAINED_COMPONENTS_V6_RAW;
const deltaRaw=process.env.SCHOOL_SOFT_DELTA_COMPONENTS_V71_RAW;delete process.env.SCHOOL_SOFT_DELTA_COMPONENTS_V71_RAW;
const railDeltaRaw=process.env.SCHOOL_RAIL_DELTA_COMPONENTS_V72_RAW;delete process.env.SCHOOL_RAIL_DELTA_COMPONENTS_V72_RAW;

test('exhaustive clean orientation search retains a third independently valid facing, not dirty fallback',()=>{
 const qa=[100,100,1,1],qb=[105,105,1,1],qc=[110,110,1,1],qd=[115,115,1,1],rb=streetRect(...qb);
 const acrossB=[[rb[0]-100,rb[1]+rb[3]/2],[rb[0]+rb[2]+100,rb[1]+rb[3]/2]],outside=[[-100000,-100000],[-99990,-99990]];
 const opt=(q,facing,n,route=outside)=>({q,lot:{facing,rect:streetRect(...q),proposedNativeLocalLayout:{parkingGeometry:[],roads:[]}},walk:{originalForward:{points:route,distanceM:n},originalReverse:{points:[...route].reverse(),distanceM:n},proposedSameSideConnector:outside,proposedConnectorDistanceM:1},softConflicts:[]});
 const group=third=>({wing:new Map([['a',[opt(qa,'N',1,acrossB),opt(qa,'S',2,acrossB),opt(qa,'W',3,third)]]]),gym:new Map([['b',[opt(qb,'N',1)]]]),field:new Map([['c',[opt(qc,'N',1)]]]),court:new Map([['d',[opt(qd,'N',1)]]])});
 const partial=chooseCleanOrientationCombination(group(outside),false);
 assert.equal(partial.result.selected,null);assert.equal(partial.fullOrientationSearch,false);
 assert.equal(softFallbackPermitted({anyExhaustedEmpty:false,allCleanSearchExhausted:false,cleanCombinationSearchCapped:partial.result.searchCapped}),false);
 const full=chooseCleanOrientationCombination(group(outside),true);
 assert.equal(full.fullOrientationSearch,true);assert.equal(full.options.wing.length,3);assert.equal(full.result.selected.length,4);assert.equal(full.result.selected.find(x=>JSON.stringify(x.q)===JSON.stringify(qa)).lot.facing,'W');
 const none=chooseCleanOrientationCombination(group(acrossB),true);
 assert.equal(none.fullOrientationSearch,true);assert.equal(none.result.selected,null);assert.equal(none.result.searchCapped,false);
 assert.equal(softFallbackPermitted({anyExhaustedEmpty:false,allCleanSearchExhausted:true,cleanCombinationSearchCapped:none.result.searchCapped}),true);
});
test('actual full clean combination cap stops unresolved instead of granting dirty permission',()=>{
 const outside=[[-100000,-100000],[-99990,-99990]],left=streetRect(500,500,1,1),right=streetRect(531,500,1,1);
 const barrierRoute=[[left[0]-100,left[1]+left[3]/2],[right[0]+right[2]+100,right[1]+right[3]/2]];
 const opt=(q,route)=>({q,lot:{facing:'N',rect:streetRect(...q),proposedNativeLocalLayout:{parkingGeometry:[],roads:[]}},walk:{originalForward:{points:route,distanceM:1},originalReverse:{points:[...route].reverse(),distanceM:1},proposedSameSideConnector:outside,proposedConnectorDistanceM:1},softConflicts:[]});
 const make=(x,y,route)=>new Map(Array.from({length:32},(_,i)=>[String(i),[opt([x+i,y,1,1],route)]]));
 const search=chooseCleanOrientationCombination({a:make(100,100,barrierRoute),b:make(200,200,outside),c:make(300,300,outside),d:make(500,500,outside)},true);
 assert.equal(search.fullOrientationSearch,true);assert.equal(search.result.selected,null);assert.equal(search.result.visited,25000);assert.equal(search.result.searchCapped,true);
 assert.equal(softFallbackPermitted({anyExhaustedEmpty:false,allCleanSearchExhausted:true,cleanCombinationSearchCapped:search.result.searchCapped}),false);
});
test('bounded clean search cap is not permission to displace an unsigned industrial proposal',()=>{
 assert.equal(softFallbackPermitted({anyExhaustedEmpty:false,allCleanSearchExhausted:false,cleanCombinationSearchCapped:false}),false);
 assert.equal(softFallbackPermitted({anyExhaustedEmpty:false,allCleanSearchExhausted:true,cleanCombinationSearchCapped:true}),false);
 assert.equal(softFallbackPermitted({anyExhaustedEmpty:true,allCleanSearchExhausted:false,cleanCombinationSearchCapped:true}),true);
 assert.equal(softFallbackPermitted({anyExhaustedEmpty:false,allCleanSearchExhausted:true,cleanCombinationSearchCapped:false}),true);
 assert.throws(()=>softFallbackPermitted({anyExhaustedEmpty:1,allCleanSearchExhausted:false,cleanCombinationSearchCapped:false}),/invalid soft fallback/);
});
test('exact current hard prior owner receipts and 200 retained native connectors remain valid',{skip:hardMissing||!retainedRaw?'requires hard exact proofs and previous 200 selected connectors':false},()=>{
 const fixed=loadFixedCampusReservations(files);assert.equal(fixed.reservations.length,2475);assert.equal(fixed.externalRects.length,4);assert.equal(fixed.reservations.filter(r=>r.protectWhole).length,189);
 for(const k of ['station','airport','annex','annex6','annexFinal','retarget'])assert.throws(()=>loadFixedCampusReservations({...files,[k+'Raw']:'{}'}),/wrong exact additional owner proof/);
 const r=auditPreviouslySelectedConnectors({...files,components:JSON.parse(retainedRaw)});assert.equal(r.observed,200);assert.deepEqual(r.conflicts,[]);assert.equal(r.mayActivate,false);
 assert.ok(r.rows.every(x=>Math.abs(routeMetres(x.connector)-x.connectorM)<1e-6));
});
test('exact 8719 soft geometry records and actual factory/shared/freight owner identities are verified without inventing legal rights',{skip:softMissing?'requires exact industry and owner index inputs':false},()=>{
 const r=loadSoftIndustryReservations(files);assert.deepEqual(r.counts,{factory:7119,freight:63,shared:1537});
 for(const k of ['factory','freight','shared'])assert.throws(()=>loadSoftIndustryReservations({...files,[k+'Raw']:'{}'}),/wrong exact soft industry proof/);
 const resolver=openSoftOwnerResolver({...files,softReservations:r}),get=(category,district,q)=>r.rows.find(x=>x.category===category&&x.district===district&&JSON.stringify(x.q)===JSON.stringify(q));
 const factory=resolver.resolve(get('factory','YD-YJ-03-D01',[1571,5681,1,2])),freight=resolver.resolve(get('freight','YD-YJ-03-D01',[1525,5691,1,2])),shared=resolver.resolve(get('shared','YD-YJ-01-D01',[2519,4328,1,2]));
 assert.equal(factory.ownerIdentity,'xlb-yd-yj-03-main-0001-266');assert.equal(freight.ownerIdentity,'district-49-8');assert.deepEqual(shared.ownerIdentity,['xlb-yd-yj-01-main-0001-5nc']);assert.deepEqual(factory.originalOwnerQ,[1568,5675,3,2]);
 assert.ok([factory,freight,shared].every(x=>x.mayActivate===false&&x.actualLandRights===null));
 assert.throws(()=>openSoftOwnerResolver({...files,ownerManifestRaw:'{}',softReservations:r}),/wrong exact soft owner identity manifest/);
 assert.throws(()=>openSoftOwnerResolver({...files,ownerShardsRaw:{YJ:'{}'},softReservations:r}).resolve(get('factory','YD-YJ-03-D01',[1571,5681,1,2])),/wrong exact soft owner partition/);
});
test('latest 8769 exact soft proposal geometry is an actual overlay, not invented identities or title',{skip:softMissing?'requires exact current soft overlay and owner index proof inputs':false},()=>{
 const r=loadLatestSoftIndustryReservations(files);assert.deepEqual(r.counts,{factory:7149,freight:63,shared:1557});assert.equal(r.added.length,55);assert.equal(r.removed.length,5);
 const resolver=openSoftOwnerResolver({...files,softReservations:r}),get=(category,district,q)=>r.rows.find(x=>x.category===category&&x.district===district&&JSON.stringify(x.q)===JSON.stringify(q));
 const factory=resolver.resolve(get('factory','YD-YJ-03-D01',[1574,5675,1,2])),freight=resolver.resolve(get('freight','YD-YJ-03-D01',[1531,5691,1,2])),shared=resolver.resolve(get('shared','YD-FY-01-D01',[12077,17684,1,2])),legacy=resolver.resolve(get('factory','YD-BC-02-D01',[15029,6767,1,2]));
 assert.equal(get('factory','YD-YJ-03-D01',[1571,5681,1,2]),undefined);assert.equal(get('freight','YD-YJ-03-D01',[1525,5691,1,2]),undefined);
 assert.equal(factory.ownerIdentity,'xlb-yd-yj-03-main-0001-266');assert.equal(freight.ownerIdentity,'district-49-8');assert.equal(legacy.ownerIdentity,'district-34-7');assert.deepEqual(shared.ownerIdentity,['xlb-yd-fy-01-main-0001-go5','xlb-yd-fy-01-main-0001-gp0']);
 assert.ok([factory,freight,shared,legacy].every(x=>x.mayActivate===false&&x.actualLandRights===null));
 for(const x of [{...factory,ownerIdentity:'fabricated'},{...freight,q:[1,1,1,1]},{...shared,proofSha256:'bad'}])assert.throws(()=>resolver.resolve(x),/soft owner input does not match exact receipt/);
 assert.throws(()=>openSoftOwnerResolver({...files,softReservations:{rows:r.rows}}),/requires exact verified proposal source/);
});
test('current 8966 unsigned soft protection retains old projected q and resolves all 197 new proposals to exact original owner',{skip:softMissing?'requires exact current owner and rail overlay proofs':false},()=>{
 const r=loadCurrentSoftIndustryReservations(files);assert.deepEqual(r.counts,{factory:7339,freight:70,shared:1557});assert.equal(r.railAdded.length,197);assert.equal(r.rows.length,8966);
 const resolver=openSoftOwnerResolver({...files,softReservations:r}),get=(category,district,q)=>r.rows.find(x=>x.category===category&&x.district===district&&JSON.stringify(x.q)===JSON.stringify(q));
 const old=resolver.resolve(get('factory','YD-BC-01-D01',[16805,7539,1,2])),next=resolver.resolve(get('factory','YD-BC-01-D01',[16802,7534,2,2]));
 assert.equal(old.ownerIdentity,'xlb-yd-bc-01-main-0001-5jn');assert.equal(next.ownerIdentity,old.ownerIdentity);assert.deepEqual(next.originalProjectedCandidateQ,old.q);
 assert.ok(r.railAdded.every(x=>x.ownerIdentity!==null&&x.actualLandRights===null&&x.mayActivate===false));
 assert.throws(()=>loadCurrentSoftIndustryReservations({...files,railOverlayRaw:'{}'}),/wrong exact current industrial rail overlay/);
});
test('actual CG-05-D01 latest school candidate search uses all current soft owners without issuing rights',{skip:hardMissing||softMissing?'requires all exact current source/owner inputs':false},()=>{
 const r=reviewSchoolMultiparcel({...files,districtIds:['YD-CG-05-D01']});
 assert.equal(r.observed,19);assert.equal(r.complete,10);const replaced=r.districts[0].rows.find(x=>x.sourceId==='road-382021732');assert.deepEqual(replaced.components.map(x=>[x.kind,x.q]),[['field',[15289,4581,3,2]],['gym',[15289,4585,3,2]],['wing',[15289,4587,3,2]],['court',[15292,4576,2,2]]]);assert.deepEqual(replaced.softReservationConflicts,[]);assert.deepEqual(r.softReservationProof.counts,{factory:7339,freight:70,shared:1557});
 for(const row of r.districts[0].rows.filter(r=>r.components)){assert.equal(row.existingAcademicSeats,850);assert.equal(row.additionalAcademicSeats,0);assert.equal(row.mayActivate,false);assert.equal(row.actualPlacement,null);assert.equal(row.actualLandRights,null);if(row.activationBlockedByCompetingUnsignedGeometry){assert.equal(row.cleanAlternativesExhausted,true);assert.ok(row.softReservationConflicts.length>0&&row.softReservationConflicts.every(c=>c.ownerIdentity!==null&&c.actualLandRights===null));}}
});
test('exact original route lengths of the affected retained 156 components remain clear of every added soft owner rectangle',{skip:hardMissing||softMissing||!deltaRaw?'requires exact current owner proofs and previous 156 affected-component evidence':false},()=>{
 const r=auditPreviouslySelectedSoftDelta({...files,components:JSON.parse(deltaRaw)});
 assert.equal(r.observed,156);assert.equal(r.reverified,156);assert.deepEqual(r.unverifiable,[]);assert.deepEqual(r.conflicts,[]);assert.equal(r.mayActivate,false);
});

test('exact native original routes of selected affected components checked against newest 197 soft rectangles',{skip:hardMissing||softMissing||!railDeltaRaw?'requires exact current proof and previous affected component evidence':false},()=>{
 const r=auditPreviouslySelectedSoftDelta({...files,components:JSON.parse(railDeltaRaw),deltaScope:'rail197'});
 assert.equal(r.observed,360);assert.equal(r.reverified,360);assert.deepEqual(r.unverifiable,[]);assert.deepEqual(r.conflicts,[]);assert.equal(r.mayActivate,false);
});

test('actual V7.3 protects 118 conservative fire holds and 3 actual original factory identities, emits exact compact row recovery',{skip:hardMissing||softMissing||planningMissing?'requires all exact signed-map and current cross-owner proofs':false},()=>{
 const detail=[];
 const r=reviewSchoolMultiparcelV73({...files,planningDeltaInputs:planningInputs,districtIds:['YD-SY-04-D01'],compactOutput:true,progressRowDetail:e=>detail.push(e)});
 assert.equal(r.preservedFixedReservations.fireProvisional,118);assert.equal(r.preservedFixedReservations.total,2593);assert.equal(r.preservedFixedReservations.airportRects,4);
 assert.deepEqual(r.softReservationProof.counts,{factory:7342,freight:70,shared:1557});
 assert.equal(r.observed,8);assert.equal(r.complete,0);assert.equal(detail.length,8);assert.equal(new Set(detail.map(e=>e.sourceId)).size,8);
 assert.ok(detail.every(e=>e.sourceId&&e.existingAcademicSeats===850&&e.additionalAcademicSeats===0&&e.mayActivate===false&&e.actualLandRights===null));
 assert.equal(r.districts[0].rows.length,8);assert.equal(r.mayActivate,false);assert.equal(r.actualLandRights,null);
 assert.throws(()=>reviewSchoolMultiparcelV73({...files,planningDeltaInputs:{...planningInputs,fireSummaryV3Raw:'{}'},districtIds:['YD-SY-04-D01']}),/wrong exact planning reservation proof fireSummaryV3/);
});

test('whole-campus fully occupied no-priority cohort still queries smaller components on native source, not a blanket exclusion',{skip:hardMissing||softMissing||planningMissing?'requires exact current planning inputs':false},()=>{
 const r=reviewSchoolMultiparcelV73({...files,planningDeltaInputs:planningInputs,targetCohort:'whole-campus-fully-occupied-no-priority',districtIds:['YD-BC-01-D02'],compactOutput:true});
 assert.equal(r.observed,1);assert.equal(r.complete,0);assert.equal(r.districts[0].rows[0].sourceId,'xlb-yd-bc-01-town-0009-1');assert.equal(r.districts[0].rows[0].existingAcademicSeats,850);assert.equal(r.mayActivate,false);
 assert.throws(()=>reviewSchoolMultiparcelV73({...files,planningDeltaInputs:planningInputs,targetCohort:'whole-campus-fully-occupied-no-priority',districtIds:['YD-SY-01-D03']}),/mixed district needs verified prior priority reservations/);
});
test('mixed fully occupied cohort preserves exact original four priority components then searches new blocked school',{skip:hardMissing||softMissing||planningMissing||!priorityRetentionRaw?'requires exact current planning and pinned prior retention receipt':false},()=>{
 const progress=[];
 const r=reviewSchoolMultiparcelV73({...files,planningDeltaInputs:planningInputs,targetCohort:'whole-campus-fully-occupied-after-priority',priorityRetentionRaw,districtIds:['YD-SY-01-D03'],compactOutput:true,progress:p=>progress.push(p)});
 assert.equal(r.observed,1);assert.equal(r.complete,0);assert.equal(r.districts[0].priorityRetained,1);assert.equal(r.districts[0].priorityRetainedComponents,4);assert.equal(progress[0].priorityRetainedComponents,4);
 assert.equal(r.districts[0].rows[0].sourceId,'xlb-yd-sy-01-town-0015-1');assert.equal(r.mayActivate,false);
 assert.throws(()=>reviewSchoolMultiparcelV73({...files,planningDeltaInputs:planningInputs,targetCohort:'whole-campus-fully-occupied-after-priority',priorityRetentionRaw:'{}',districtIds:['YD-SY-01-D03']}),/wrong exact prior priority retention receipt/);
});

test('mixed main districts remain explicitly blocked until current municipal/justice protection is bound',()=>{
 assert.throws(()=>reviewSchoolMultiparcelV73({targetCohort:'whole-campus-fully-occupied-after-priority',districtIds:['YD-QL-02-D01']}),/mixed main district requires exact current municipal\/justice planning reservation proof/);
 assert.throws(()=>reviewSchoolMultiparcelV73({targetCohort:'whole-campus-fully-occupied-after-priority',districtIds:['YD-XL-XLC-YX']}),/mixed main district requires exact current municipal\/justice planning reservation proof/);
});

test('actual main mixed school cohort accepts only the exact 94 municipal and judicial source holds',{skip:hardMissing||softMissing||planningMissing||municipalMissing||!priorityRetentionRaw?'requires exact current native planning receipts':false},()=>{
 const r=reviewSchoolMultiparcelV75({...files,planningDeltaInputs:planningInputs,municipalDeltaInputs:municipalInputs,targetCohort:'whole-campus-fully-occupied-after-priority',priorityRetentionRaw,districtIds:['YD-CG-04-D01'],compactOutput:true});
 assert.equal(r.preservedFixedReservations.fireProvisional,118);assert.equal(r.preservedFixedReservations.municipalProvisional,94);assert.equal(r.preservedFixedReservations.total,2687);assert.equal(r.preservedFixedReservations.airportRects,4);
 assert.equal(r.observed,1);assert.equal(r.districts[0].priorityRetained,1);assert.equal(r.districts[0].priorityRetainedComponents,4);assert.equal(r.mayActivate,false);assert.equal(r.actualLandRights,null);
 assert.throws(()=>reviewSchoolMultiparcelV75({...files,planningDeltaInputs:planningInputs,municipalDeltaInputs:{...municipalInputs,pilotRaw:municipalInputs.remainingRaw},targetCohort:'whole-campus-fully-occupied-after-priority',priorityRetentionRaw,districtIds:['YD-CG-04-D01']}),/wrong exact municipal planning proof pilot/);
});

test('six superseded government q stay allocation locks only, new 94 prospective geometry preserves original JC03 school paths',{skip:hardMissing||softMissing||planningMissing||municipalMissing||!priorityRetentionRaw||(!municipalReplacementRaw&&!municipalReplacementFile)?'requires exact latest replacement source and verified prior receipt':false},()=>{
 const finalMunicipal={...municipalInputs,...(municipalReplacementRaw?{replacementRaw:municipalReplacementRaw}:{replacementFile:municipalReplacementFile})};
 const mapRoot=fileURLToPath(new URL('./rail-map',import.meta.url));
 const ctx=openVerifiedSchoolBoundaryContext(mapRoot),gov=loadMunicipalPlanningReservations(ctx,{...finalMunicipal,verifyOwnerDistricts:['YD-JC-03-D01']});
 assert.equal(gov.rows.length,100);assert.equal(gov.currentProspectiveCount,94);assert.equal(gov.retired.length,6);assert.equal(gov.replacements.length,6);
 assert.ok(gov.retired.every(x=>x.pathProtection===false&&x.protectWhole===true&&x.supersededUnsignedCandidate===true&&x.mayActivate===false));
 assert.ok(gov.replacements.every(x=>x.pathProtection===true&&x.protectWhole===true&&x.supersededUnsignedCandidate===false&&x.mayActivate===false));
 const r=reviewSchoolMultiparcelV75Final({...files,planningDeltaInputs:planningInputs,municipalDeltaInputs:finalMunicipal,targetCohort:'whole-campus-fully-occupied-after-priority',priorityRetentionRaw,districtIds:['YD-JC-03-D01'],compactOutput:true});
 assert.equal(r.preservedFixedReservations.total,2693);assert.equal(r.preservedFixedReservations.municipalProvisional,100);assert.equal(r.preservedFixedReservations.municipalCurrentProspective,94);assert.equal(r.preservedFixedReservations.municipalRetiredAllocationOnly,6);
 assert.equal(r.observed,1);assert.equal(r.complete,0);assert.equal(r.districts[0].priorityRetained,13);assert.equal(r.districts[0].priorityRetainedComponents,52);assert.equal(r.mayActivate,false);
 assert.throws(()=>loadMunicipalPlanningReservations(ctx,{...finalMunicipal,replacementRaw:municipalInputs.remainingRaw}),/wrong exact municipal planning proof replacement/);
});
