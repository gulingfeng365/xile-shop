import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {verifySchoolNativeSanitaryEvidence} from './school-native-sanitary-concept-evidence.mjs';
const raw=readFileSync(new URL('./evidence/school-native-sanitary-concept-v1-manifest.json',import.meta.url),'utf8'),m=JSON.parse(raw);
const wrapper=readFileSync(new URL('./evidence/school-native-sanitary-concept-v1.json',import.meta.url),'utf8');
test('all actual original school pupil seats and old routes preserved, no operational child privacy claim',()=>{
 const q=verifySchoolNativeSanitaryEvidence(raw,wrapper);assert.equal(q.rows.length,27);assert.equal(q.summary.schools,5214);assert.equal(q.summary.pupilSeats,4431900);assert.equal(q.summary.checks.originalPupilWithApproach,q.summary.pupilSeats);
 assert.equal(q.summary.toilets,108194);assert.equal(q.summary.proposedBasins,41712);
});
test('reject changed actual source, false child-safety, school admission or privacy door',()=>{
 assert.throws(()=>verifySchoolNativeSanitaryEvidence(raw,wrapper+' '));
 const bad=structuredClone(m);bad.actualFloorPins['city2d-rebuild-services.js']='wrong';assert.throws(()=>verifySchoolNativeSanitaryEvidence(JSON.stringify(bad),wrapper));
 for(const values of [{actualChildPrivacySafetyCertification:true},{actualFormalAdmission:1},{privacyDoorOwnerRequired:false},{originalCampusCandidatesChanged:true}]){
  const fake={...m,...values};assert.throws(()=>verifySchoolNativeSanitaryEvidence(JSON.stringify(fake),wrapper));
 }
});
