import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync}from'node:fs';
import{verifyMallNativeSanitaryEvidence}from'./mall-native-sanitary-concept-evidence.mjs';
const raw=readFileSync(new URL('./evidence/mall-native-sanitary-concept-v1-manifest.json',import.meta.url),'utf8'),m=JSON.parse(raw);
const wrapper=readFileSync(new URL('./evidence/mall-native-sanitary-concept-v1.json',import.meta.url),'utf8');
test('actual original mall four specs, all tenant doors, mirrored sanitary fixture orientation',()=>{
 const r=verifyMallNativeSanitaryEvidence(raw,wrapper);assert.equal(r.rows.length,4);assert.equal(r.summary.malls,156);assert.equal(r.summary.floors,579);assert.equal(r.summary.visitorPlaces,94860);assert.equal(r.summary.toilets,3474);
 assert.equal(r.summary.checks.originalTenantDoors,r.summary.tenants);assert.equal(r.unmodified.shop.firstFloorsWithoutSanitary,27106);assert.equal(r.unmodified.supermarket.firstFloorsWithoutSanitary,2371);
});
test('reject changed actual source, invented tenant or admission, false orientation-owner permission',()=>{
 assert.throws(()=>verifyMallNativeSanitaryEvidence(raw,wrapper+' '));
 const bad=structuredClone(m);bad.actualFloorPins['city2d-rebuild-services.js']='wrong';assert.throws(()=>verifyMallNativeSanitaryEvidence(JSON.stringify(bad),wrapper));
 for(const changes of [{actualTenantTitle:'fake'},{actualVisitorAdmission:20},{rendererOrientationAndMapOwnerRequired:false},{largerMallCandidateChanged:true}])assert.throws(()=>verifyMallNativeSanitaryEvidence(JSON.stringify({...m,...changes}),wrapper));
});
