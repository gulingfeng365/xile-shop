import test from 'node:test';
import assert from 'node:assert/strict';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {loadFixedCampusReservations,auditPreviouslySelectedConnectors,loadSoftIndustryReservations,openSoftOwnerResolver,softFallbackPermitted,reviewSchoolMultiparcel} from './school-campus-multiparcel-preflight.mjs';

const files={schoolFile:process.env.SCHOOL_LAND_V3,institutionFile:process.env.INSTITUTION_LAND_V3,jointFile:process.env.JOINT_AREA_V3};
const hardInputs=[['extra','INSTITUTION_EXTRA_V1'],['station','STATION_SITE_V1'],['airport','AIRPORT_SITE_V1'],['annex','STATION_ANNEX_V1'],['annex6','STATION_ANNEX6_V1'],['annexFinal','STATION_ANNEX_FINAL_V1'],['retarget','INSTITUTION_RETARGET_V1']];
const softInputs=[['factory','FACTORY_SOFT_V3'],['freight','FREIGHT_SOFT_V2'],['shared','SHARED_SOFT_V1'],['ownerManifest','SOFT_OWNER_MANIFEST_V1']];
function loadInputs(inputs){let missing=false;for(const [key,env] of inputs){const raw=process.env[env+'_RAW'];if(raw!==undefined){files[key+'Raw']=raw;delete process.env[env+'_RAW'];}else if(process.env[env])files[key+'File']=process.env[env];else missing=true;}return missing;}
const hardMissing=Object.values(files).some(v=>!v)||loadInputs(hardInputs),softMissing=loadInputs(softInputs);
const shardRaw=process.env.SOFT_OWNER_SHARDS_V1_RAW;delete process.env.SOFT_OWNER_SHARDS_V1_RAW;if(shardRaw)files.ownerShardsRaw=JSON.parse(shardRaw);
const retainedRaw=process.env.SCHOOL_RETAINED_COMPONENTS_V6_RAW;delete process.env.SCHOOL_RETAINED_COMPONENTS_V6_RAW;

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
 const resolver=openSoftOwnerResolver(files),get=(category,district,q)=>r.rows.find(x=>x.category===category&&x.district===district&&JSON.stringify(x.q)===JSON.stringify(q));
 const factory=resolver.resolve(get('factory','YD-YJ-03-D01',[1571,5681,1,2])),freight=resolver.resolve(get('freight','YD-YJ-03-D01',[1525,5691,1,2])),shared=resolver.resolve(get('shared','YD-YJ-01-D01',[2519,4328,1,2]));
 assert.equal(factory.ownerIdentity,'xlb-yd-yj-03-main-0001-266');assert.equal(freight.ownerIdentity,'district-49-8');assert.deepEqual(shared.ownerIdentity,['xlb-yd-yj-01-main-0001-5nc']);assert.deepEqual(factory.originalOwnerQ,[1568,5675,3,2]);
 assert.ok([factory,freight,shared].every(x=>x.mayActivate===false&&x.actualLandRights===null));
 assert.throws(()=>openSoftOwnerResolver({...files,ownerManifestRaw:'{}'}),/wrong exact soft owner identity manifest/);
 assert.throws(()=>openSoftOwnerResolver({...files,ownerShardsRaw:{YJ:'{}'}}).resolve(get('factory','YD-YJ-03-D01',[1571,5681,1,2])),/wrong exact soft owner partition/);
});
test('actual additional YD-YJ-04-D01 district prefers a fully clean four-component school with original 850 design seats',{skip:hardMissing||softMissing?'requires all exact source candidate inputs':false},()=>{
 const r=reviewSchoolMultiparcel({...files,districtIds:['YD-YJ-04-D01']});
 assert.equal(r.observed,14);assert.equal(r.complete,1);assert.equal(r.cleanComplete,1);assert.equal(r.softConflictComplete,0);
 const row=r.districts[0].rows.find(x=>x.components);assert.equal(row.sourceId,'road-356887428');assert.equal(row.existingAcademicSeats,850);assert.equal(row.additionalAcademicSeats,0);
 assert.deepEqual(row.components.map(c=>[c.kind,c.q,c.candidateDoor,c.walk.originalForward.distanceM,c.walk.originalReverse.distanceM,c.walk.proposedConnectorDistanceM]),[["field",[1244,4280,3,2],[1046640,3083288],62.208333333333336,62.208333333333336,47.5],["gym",[1244,4284,3,2],[1046640,3085112],135.6302336799911,135.6302336799911,48.0892556509888],["wing",[1244,4272,3,2],[1046640,3077528],209.35460584350255,209.35460584350258,47.5],["court",[1249,4280,2,2],[1049772,3082760],119.20833333333333,119.20833333333333,25]]);
 assert.deepEqual(row.softReservationConflicts,[]);assert.equal(row.activationBlockedByCompetingUnsignedGeometry,false);assert.equal(row.mayActivate,false);assert.equal(row.actualPlacement,null);assert.equal(row.actualLandRights,null);
});
