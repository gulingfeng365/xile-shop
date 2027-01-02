import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {verifyOfficeNativeSanitaryEvidence} from './office-native-sanitary-concept-evidence.mjs';
const raw=readFileSync(new URL('./evidence/office-native-sanitary-concept-v1-manifest.json',import.meta.url),'utf8'),m=JSON.parse(raw);
const wrapper=readFileSync(new URL('./evidence/office-native-sanitary-concept-v1.json',import.meta.url),'utf8');
test('actual original office sanitary concept national source, preserve all workstations',()=>{
 const x=verifyOfficeNativeSanitaryEvidence(raw,wrapper);
 assert.equal(x.rows.length,38);assert.equal(x.summary.buildings,42898);assert.equal(x.summary.work,3365502);assert.equal(x.summary.toilets,328429);
 assert.equal(x.summary.oldWorkWithApproach,x.summary.work);
});
test('reject changed source packet, unknown original module, invented formal access',()=>{
 assert.throws(()=>verifyOfficeNativeSanitaryEvidence(raw,wrapper+' '));
 const bad=structuredClone(m);bad.actualFloorPins['city2d-rebuild-services.js']='wrong';assert.throws(()=>verifyOfficeNativeSanitaryEvidence(JSON.stringify(bad),wrapper));
 const rights=structuredClone(m);rights.actualToiletOperation=true;rights.newFormalFixtures=1;assert.throws(()=>verifyOfficeNativeSanitaryEvidence(JSON.stringify(rights),wrapper));
});
