import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {riverSurveyShape} from './road-topology-contract.mjs';
const p=JSON.parse(readFileSync(new URL('./proposal.json',import.meta.url),'utf8'));
assert.deepEqual(riverSurveyShape(p.riverSurvey,p.scope),{complete:false,authorityVerified:false,widthM:null,reason:'actual-original-river-owner-survey-required'});
// Artificial shape fixtures only, no map presence, survey or external rights.
const origin=[8030949.920378376,8325110.740744815],tangent=[0.23025452153099513,-0.9731304410584086],normal=[0.9731304410584086,0.23025452153099513],sourceAxis=[[8016797.592,8384923.08],[8404422.959999999,6746692.296000001]];
const sample=(chainageM,side)=>origin.map((v,i)=>v+(chainageM-500)*24*tangent[i]+side*6*24*normal[i]);
const lower=500,upper=510,square=[sample(lower,-1),sample(lower,1),sample(upper,1),sample(upper,-1),sample(lower,-1)];
const fixture={status:'owner-survey-reference',sourceRevision:p.scope.revision,sourceArtifactDigest:'a'.repeat(64),ownerReceiptDigest:'b'.repeat(64),reach:{riverId:'R1',segmentIndex:4,sourceAxis,origin,tangent,lengthM:1000},widthM:12,profile:'measured-bank-cross-sections',
 crossSections:[{chainageM:lower,leftBank:sample(lower,-1),rightBank:sample(lower,1),widthM:12},{chainageM:upper,leftBank:sample(upper,-1),rightBank:sample(upper,1),widthM:12}],
 explicitWaterMask:{coordinateFrame:'XL-KM-SE-1',polygons:[structuredClone(square)],sourceDigest:'c'.repeat(64)},
 bridgeCrossing:{edges:[[9559,11561,0],[9560,11561,0]],roadDeckPolygon:structuredClone(square),bankCrossSectionIndex:0,clearanceReceiptDigest:'d'.repeat(64)}};
assert.deepEqual(riverSurveyShape(fixture,p.scope),{complete:true,authorityVerified:false,widthM:12,reason:'untrusted-preliminary-shape-only-external-owner-and-native-geometry-unverified'});
const mutations=[e=>e.widthM=13,e=>e.crossSections[0].widthM=13,e=>e.ownerReceiptDigest=null,e=>e.sourceRevision='other',e=>e.explicitWaterMask.polygons[0].pop(),e=>e.bridgeCrossing.edges[0][0]++,e=>e.crossSections[1].chainageM=0,e=>e.bridgeCrossing.bankCrossSectionIndex=4,e=>e.reach.riverId='R2',e=>e.reach.segmentIndex=5,e=>e.crossSections[0].leftBank=[0,0],e=>e.explicitWaterMask.polygons[0]=[[0,0],[1,0],[1,1],[0,0]],e=>e.bridgeCrossing.roadDeckPolygon=[[0,0],[1,0],[1,1],[0,0]]];
for(const mutate of mutations){const bad=structuredClone(fixture);mutate(bad);assert.throws(()=>riverSurveyShape(bad,p.scope))}
console.log(JSON.stringify({sourceOnly:true,shapePositiveNoAuthority:true,negative:mutations.length,actualOwnerVerified:false,mayActivate:false}));
