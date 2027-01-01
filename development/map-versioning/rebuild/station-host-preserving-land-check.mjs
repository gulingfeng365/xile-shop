import assert from 'node:assert/strict';
import {hash} from './artifact.mjs';
import {reviewStationPreservingSites} from './station-host-preserving-land.mjs';
export function verifyExactStationPreservation(input){
 const r=reviewStationPreservingSites(input);
 assert.equal(r.sourceOnly,true);assert.equal(r.signedMap,false);assert.equal(r.mayActivate,false);
 assert.equal(r.otherInstitutionCandidatesRetained,464);assert.equal(r.schoolCandidatesRetained,1822);
 assert.equal(r.stationCandidateCount,5);
 assert.ok(r.results.every(x=>x.signingBlocked&&x.proposalCount===0&&x.counts.validLayouts===0&&x.gates.every(g=>g.oldValid&&!g.candidateValid)));
 assert.deepEqual(r.results.map(x=>[x.district,x.counts.nearRectangles,x.counts.occupied,x.counts.landRejected]),[['YD-BC-01-D01',34612,22437,10648],['YD-CG-01-D01',34716,31701,2474],['YD-HT-01-D01',34716,30818,3378],['YD-XL-XLC-YX',34716,30430,3806],['YD-XL2-01-D01',34716,28083,6061]]);
 assert.equal(hash(r),'19f7d412bd429383e91e56dc9dd9048e1d55783cca5395a039fa310ead1dc14f');
 return r;
}
if(import.meta.main){
 const [parentRoot,draftRoot,institutionPath,schoolPath,jointPath]=process.argv.slice(2);
 assert.ok(parentRoot&&draftRoot&&institutionPath&&schoolPath&&jointPath,'exact original and unsigned source paths required');
 console.log(JSON.stringify(verifyExactStationPreservation({parentRoot,draftRoot,institutionPath,schoolPath,jointPath})));
}
