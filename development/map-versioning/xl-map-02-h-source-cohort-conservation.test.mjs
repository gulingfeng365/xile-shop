import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {auditLocalSourceCohortConservation as audit} from './xl-map-02-h-source-cohort-conservation.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const fixture=JSON.parse(process.env.XL_MAP_H_COHORT_RECEIPTS??'null');
function read(p){return {bytes:readFileSync(p.path),sha256:p.sha256}}
function mutate(x,fn){const v=JSON.parse(x.bytes);fn(v);const bytes=Buffer.from(JSON.stringify(v));return {bytes,sha256:hash(bytes)}}
test('missing receipts rejected, no formal or public claims',()=>assert.throws(()=>audit({}),/Exact A first receipt required/));
test('actual independently verified source cohort aggregate arithmetic and no external or formal inference',{skip:!fixture},()=>{
 const c={expectedDistrictCount:fixture.expectedDistrictCount,dSourceManifestDigests:fixture.dSourceManifestDigests,aFirst:read(fixture.aFirst),aSecond:read(fixture.aSecond),bFirst:read(fixture.bFirst),bSecond:read(fixture.bSecond),dCohorts:fixture.dCohorts.map(read),fCumulative:read(fixture.fCumulative)};
 const r=audit(c);assert.deepEqual(r,fixture.expected);assert.equal(r.externalDisclosureApproved,false);assert.equal(r.formalPublishAuthorized,false);assert.equal(r.actualBuildingsConstructed,null);assert.equal(r.actualOperatingCapacity,null);
 assert.throws(()=>audit({...c,aFirst:{...c.aFirst,sha256:'0'.repeat(64)}}),/Exact A first receipt/);
 assert.throws(()=>audit({...c,aSecond:mutate(c.aSecond,v=>{v.before.objects++})}),/archive chain mismatch/);
 assert.throws(()=>audit({...c,bSecond:mutate(c.bSecond,v=>{v.priorB41MissingPairOverlapCount++})}),/scope or overlap mismatch/);
 assert.throws(()=>audit({...c,bSecond:mutate(c.bSecond,v=>{v.rows[1].districtId=v.rows[0].districtId})}),/district identity/);
 assert.throws(()=>audit({...c,bSecond:mutate(c.bSecond,v=>{v.rows[0].sourcePin.registryDigest='0'.repeat(64)})}),/historical original pin mismatch/);
 assert.throws(()=>audit({...c,dSourceManifestDigests:['0'.repeat(64),...c.dSourceManifestDigests.slice(1)]}),/cohort provenance/);
 assert.throws(()=>audit({...c,dCohorts:[c.dCohorts[1],c.dCohorts[0],c.dCohorts[2]]}),/cohort provenance/);
 assert.throws(()=>audit({...c,dCohorts:[mutate(c.dCohorts[0],v=>{v.districts[0].sourceBuildings++}),...c.dCohorts.slice(1)]}),/district cohort mismatch/);
 assert.throws(()=>audit({...c,fCumulative:mutate(c.fCumulative,v=>{v.cumulative.oldBProofPinMatchesNewRegistry=true})}),/F local source scope/);
 assert.throws(()=>audit({...c,fCumulative:mutate(c.fCumulative,v=>{v.incremental.rows[0].sourceKinds[0].newlyRegisteredSourceCount++})}),/F source conservation/);
 assert.throws(()=>audit({...c,aFirst:mutate(c.aFirst,v=>{v.formalRightsGranted=true})}),/non-formal archive/);
 console.log(JSON.stringify(r));
});
