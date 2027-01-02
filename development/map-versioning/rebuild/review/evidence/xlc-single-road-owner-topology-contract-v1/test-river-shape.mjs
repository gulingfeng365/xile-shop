import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {riverSurveyShape} from './road-topology-contract.mjs';
const p=JSON.parse(readFileSync(new URL('./proposal.json',import.meta.url),'utf8'));
assert.deepEqual(riverSurveyShape(p.riverSurvey,p.scope),{complete:false,authorityVerified:false,widthM:null,reason:'actual-original-river-owner-survey-required'});
// Artificial shape fixtures only, no map presence, survey or external rights.
const square=[[0,0],[288,0],[288,240],[0,240],[0,0]];
const fixture={status:'owner-survey-reference',sourceRevision:p.scope.revision,sourceArtifactDigest:'a'.repeat(64),ownerReceiptDigest:'b'.repeat(64),widthM:12,profile:'measured-bank-cross-sections',
 crossSections:[{chainageM:0,leftBank:[0,0],rightBank:[288,0],widthM:12},{chainageM:10,leftBank:[0,240],rightBank:[288,240],widthM:12}],
 explicitWaterMask:{coordinateFrame:'XL-KM-SE-1',polygons:[structuredClone(square)],sourceDigest:'c'.repeat(64)},
 bridgeCrossing:{edge:[9559,11562,0],roadDeckPolygon:structuredClone(square),bankCrossSectionIndex:0,clearanceReceiptDigest:'d'.repeat(64)}};
assert.deepEqual(riverSurveyShape(fixture,p.scope),{complete:true,authorityVerified:false,widthM:12,reason:'external-owner-receipts-and-native-geometry-still-unverified'});
const mutations=[e=>e.widthM=13,e=>e.crossSections[0].widthM=13,e=>e.ownerReceiptDigest=null,e=>e.sourceRevision='other',e=>e.explicitWaterMask.polygons[0].pop(),e=>e.bridgeCrossing.edge[0]++,e=>e.crossSections[1].chainageM=0,e=>e.bridgeCrossing.bankCrossSectionIndex=4];
for(const mutate of mutations){const bad=structuredClone(fixture);mutate(bad);assert.throws(()=>riverSurveyShape(bad,p.scope))}
console.log(JSON.stringify({sourceOnly:true,shapePositiveNoAuthority:true,negative:mutations.length,actualOwnerVerified:false,mayActivate:false}));
