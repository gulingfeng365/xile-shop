import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {verifyOriginalSchoolSportsEvidence} from './school-existing-sports-shared-evidence.mjs';
const coverage=readFileSync('./development/map-versioning/rebuild/evidence/school-multiparcel-v75-national5214-complete-static-coverage.json','utf8'),
 manifest=readFileSync('./development/map-versioning/rebuild/evidence/school-original-sports-shared-access-v1/manifest.json','utf8'),
 read=p=>readFileSync(p,'utf8');
await test('all 22 immutable source packs and 3009 original school identities independently decode and verify',()=>{
 const r=verifyOriginalSchoolSportsEvidence(coverage,manifest,read);assert.equal(r.packs,22);assert.equal(r.districts,125);assert.equal(r.schools,3009);assert.equal(r.originalSports,1308);assert.equal(r.indoorVerified,1308);assert.equal(r.outdoor,0);assert.equal(r.selected,2674);assert.equal(r.uniqueSelectedFacilities,633);assert.equal(r.maxPotentialSchoolLinksToOneOriginalFacility,32);assert.equal(r.actualCapacityOrOpening,null);assert.equal(r.actualSharedBooking,null);assert.equal(r.mayActivate,false);
});
await test('a changed evidence byte fails its exact Git blob guard',()=>{
 const first=JSON.parse(manifest).packs[0].path;
 assert.throws(()=>verifyOriginalSchoolSportsEvidence(coverage,manifest,p=>read(p)+(p===first?' ':'') ));
});
