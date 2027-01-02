import assert from 'node:assert/strict';import test from 'node:test';import {readFileSync} from 'node:fs';
import {reviewNationalKindergartenPlanningGap} from './kindergarten-national-gap-preflight.mjs';
const mapRoot='./development/map-versioning/rebuild/rail-map',age=readFileSync('./development/society/evidence/world63-c38-public-service-age-cohort-world3591.json','utf8'),regions=readFileSync('./design/world/regions.json','utf8');
export let verifiedGap;
await test('exact actual historical 600000 anonymous age source and all 63 current original mapped kindergarten/civic identities',()=>{
 const r=reviewNationalKindergartenPlanningGap(mapRoot,age,regions);verifiedGap=r;
 assert.equal(r.actualCities,63);assert.equal(r.actualDistricts,296);assert.equal(r.history.admitted,600000);assert.equal(r.history.age0to5,55357);assert.equal(r.history.unknown,0);assert.equal(r.history.notLiveClockReceipt,true);
 const rows=r.cityRows,missing=rows.filter(x=>x.sourceKindergartenMissing);assert.equal(missing.length,62);assert.equal(missing.reduce((n,x)=>n+x.historicalAge0to5,0),48885);assert.ok(missing.every(x=>x.historicalAge0to5>0));
 const x=rows.find(c=>c.cityId==='YD-XL-XLC');assert.equal(x.historicalAge0to5,6472);assert.equal(x.originalTypedKindergartenCount,20);assert.equal(x.originalMappedDesignChildPlaces,720);
 assert.equal(rows.reduce((n,x)=>n+x.sourceEnvelopeReviewOnlyCount,0),1487);assert.equal(missing.reduce((n,x)=>n+x.sourceEnvelopeReviewOnlyCount,0),1314);assert.ok(missing.every(x=>x.sourceEnvelopeReviewOnlyCount>0));assert.equal(rows.reduce((n,x)=>n+x.sourcePhysicalDirectSixRoomAreaMatches,0),0);
 assert.equal(rows.reduce((n,x)=>n+x.originalPublicFacilityCounts['public-library'],0),15);assert.equal(rows.reduce((n,x)=>n+x.originalOtherEducationBuildingCounts['learning-centre'],0),469);
 for(const city of rows){assert.equal(city.actualCurrent25MAge0to5,null);assert.equal(city.actualAge3to5,null);assert.equal(city.actualChildcareDemand,null);assert.equal(city.actualOperatingChildcareCapacity,null);assert.equal(city.actualUnmetChildcareSlots,null);assert.equal(city.actualAvailableReusablePublicBuildings,null);assert.equal(city.actualCertifiedChildcarePlanningParcels,null);assert.equal(city.noExistingSchoolOrOtherEducationCountedAsChildcare,true);assert.equal(city.publicEnvelopeReviewDoesNotEstablishVacancyOrReuse,true);assert.equal(city.formalWriteAuthorized,false);assert.equal(city.mayActivate,false);assert.ok(city.existingPublicEnvelopeReviewOnly.every(x=>['culture','public-library','civic'].includes(x.originalType)&&x.originalUseRetained&&x.actualVacancy===null&&x.actualChildcareReuseAuthority===null&&x.actualNewChildPlaces===0&&x.mayActivate===false));}
});
await test('modified historical or region source rejects before opening map',()=>{
 assert.throws(()=>reviewNationalKindergartenPlanningGap('not-opened',age+' ',regions),/exact original anonymous age and region sources/);
 assert.throws(()=>reviewNationalKindergartenPlanningGap('not-opened',age,regions+' '),/exact original anonymous age and region sources/);
});
