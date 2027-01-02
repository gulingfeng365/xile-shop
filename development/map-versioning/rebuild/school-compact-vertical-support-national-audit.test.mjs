// Exact signed source static audit. Run from repository root with CITY_NATIONAL=1.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {reviewNationalCompactSchoolProfiles} from './school-compact-vertical-support-national-audit.mjs';
const mapRoot='./development/map-versioning/rebuild/rail-map',
 coverage=readFileSync('./development/map-versioning/rebuild/evidence/school-multiparcel-v75-national5214-complete-static-coverage.json','utf8');
export let verifiedNationalReport;
await test('actual 3009 unresolved schools are bound to 26 original specs, with only 4 representative additional-floor designs',()=>{
 const r=reviewNationalCompactSchoolProfiles(mapRoot,coverage),rows=r.districts.flatMap(d=>d.rows);verifiedNationalReport=r;
 assert.equal(r.actualOriginalSchoolIdentityCount,3009);assert.equal(r.actualOriginalDistrictCount,125);assert.equal(r.actualOriginalSpecProfileCount,26);assert.equal(r.originalAcademicSeats,2557650);
 assert.equal(r.planarConceptCompatibleSchoolCount,2926);assert.equal(r.representativeOriginalProfilesMeasured,26);assert.equal(r.representativeProposedPlanarGeometryCount,4);assert.equal(r.eligibleIdentitiesNotIndividuallyProposed,2922);assert.equal(r.existingOtherLevelOrUnresolvedSchoolCount,83);
 assert.equal(new Set(r.districts.flatMap(d=>d.rows.map(x=>d.district+'/'+x.sourceId))).size,3009);
 const index=new Map(r.profiles.map(p=>[p.specHash,p]));
 for(const row of rows){const profile=index.get(row.originalSpecHash);assert.ok(profile);assert.equal(profile.originalFloorPlanDigest,row.originalFloorPlanDigest);assert.equal(profile.concept.planarGeometryDigest,row.conceptualProfileDigest);assert.equal(row.originalAcademicSeats,850);assert.equal(row.actualAdditionalAcademicSeats,0);assert.equal(row.actualNewFloorIDs,null);assert.equal(row.actualNewRoomIDs,null);assert.equal(row.actualVerticalAccess,null);assert.equal(row.actualFireEgress,null);assert.equal(row.actualLandRights,null);assert.equal(row.mayActivate,false);assert.equal(row.outdoorSpaceStillUnresolved,true);}
 assert.equal(r.actualPlacedCount,0);assert.equal(r.formalWriteAuthorized,false);assert.equal(r.mayActivate,false);
});
await test('tampered coverage cannot authorize original identity scan',()=>assert.throws(()=>reviewNationalCompactSchoolProfiles(mapRoot,coverage+' '),/exact original national coverage proof/));
