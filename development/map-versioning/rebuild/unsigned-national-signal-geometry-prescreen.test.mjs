// Synthetic mathematical contract only, no game or actual signal.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {reviewDistrict,signedManifest} from './unsigned-national-signal-geometry-prescreen.mjs';
const raw=o=>JSON.stringify(o),district='YD-BC-01-D01',shape={district,city:'YD-BC-01',state:'YD-BC',places:[{id:'abstract-fixture',blocks:[[10,10,2,2,0,[],[],1],[12,10,2,2,0,[],[],2],[10,12,2,2,0,[],[],3],[12,12,2,2,0,[],[],4]]}]};
const hash=s=>createHash('sha256').update(s).digest('hex');
const review=(o)=>{const s=raw(o);return reviewDistrict(s,{id:district,city:shape.city,state:shape.state,digest:hash(s),bytes:Buffer.byteLength(s)})};
test('four distinct original-shaped blocks yield a pending geometry site, never a signal',()=>{
 const r=review(shape);assert.equal(r.status,'geometry-prescreen-only');assert.equal(r.geometricCorners,1);
 assert.equal(r.candidateSample[0].junctionId,'junction-'+(10000+12*20829+12));assert.equal(r.eligiblePlans,0);assert.equal(r.officialSignal,false);
 for(const k of ['roadLevelVerified','roadClassVerified','existingFacilityAbsenceVerified','stationOrUndergroundClearanceVerified','actualSegmentTurnAndCrossingVerified','maySign','mayDeploy'])assert.equal(r[k],false);
 const c=structuredClone(shape);c.places[0].blocks.reverse();assert.equal(review(c).candidateDigest,r.candidateDigest);
});
test('unverified raw, missing arm, mixed place and overlaps never establish geometry',()=>{
 assert.throws(()=>signedManifest('{}'));const s=raw(shape);
 assert.equal(reviewDistrict(s+' ',{id:district,digest:hash(s),bytes:Buffer.byteLength(s)}).status,'unverified');
 let c=structuredClone(shape);c.places[0].blocks.pop();assert.equal(review(c).geometricCorners,0);
 c=structuredClone(shape);c.places.push({id:'other-fixture',blocks:[c.places[0].blocks.pop()]});assert.equal(review(c).geometricCorners,0);
 c=structuredClone(shape);c.places[0].blocks.push(c.places[0].blocks[0]);assert.equal(review(c).status,'unverified');
 c=structuredClone(shape);c.district='other';assert.equal(review(c).status,'unverified');
});
