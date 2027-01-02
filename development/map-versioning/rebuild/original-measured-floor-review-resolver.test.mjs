import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {verifyFutureTypedReviewDraft,verifyExplicitTypedDraftComposition} from './explicit-measured-floor-parts-review.mjs';
import {openOriginalMeasuredFloorReview} from './original-measured-floor-review-resolver.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const explicit=gunzipSync(Buffer.from(fs.readFileSync(new URL('./evidence/explicit-measured-floor-typed-draft-v1.json.gzip.b64',import.meta.url),'utf8'),'base64'));
const typed=JSON.parse(explicit);
test('exact serialised explicit draft, immutable original frame and refusal of tamper',()=>{
 assert.equal(sha(explicit),'007fb79704b3d1cdb1611ee1c03b7257d65116d93f1b065f5d62f5bd5387e9e0');
 const pinned='58d78e0f36a51c7b98f5a2305838ccc429c104c168fb3759eafdfcb1c35de320';
 const receipt=verifyFutureTypedReviewDraft(typed,pinned);assert.equal(receipt.actualWorldFloors,140);assert.equal(receipt.originalBuildings,68);assert.equal(receipt.mayActivate,false);
 let b=structuredClone(typed);b.body.rows[0].world[0].oldLocalOffset=[44,0];assert.throws(()=>verifyFutureTypedReviewDraft(b,pinned));
 b=structuredClone(typed);b.mayActivate=true;assert.throws(()=>verifyFutureTypedReviewDraft(b,pinned));
 b=structuredClone(typed);b.body.cases[0].levels[0].prospectivePlan.rooms[0].id='different';assert.throws(()=>verifyFutureTypedReviewDraft(b,pinned));
 assert.throws(()=>verifyFutureTypedReviewDraft(typed,'0'.repeat(64)));
 const forged=structuredClone(typed);forged.body.rows[0].world[0].oldLocalOffset=[666,0];forged.bodySHA256=sha(JSON.stringify(forged.body));assert.throws(()=>verifyFutureTypedReviewDraft(forged,forged.bodySHA256));assert.throws(()=>verifyFutureTypedReviewDraft({...typed,unknown:'authority'},pinned));
});
test('all actual selected original measured floor records (explicit raw inputs)',{skip:!process.env.XL_LEGACY_REAR_REVIEW_RAW||!process.env.XL_SCALE_COMPOSITION_RAW},()=>{
 const legacy=fs.readFileSync(process.env.XL_LEGACY_REAR_REVIEW_RAW),composition=fs.readFileSync(process.env.XL_SCALE_COMPOSITION_RAW);
 const a=verifyExplicitTypedDraftComposition(typed,typed.bodySHA256,composition);assert.equal(a.compositionExactOriginalOwnerMatches,68);
 const source={legacyBytes:legacy,explicitBytes:explicit,compositionBytes:composition},r=openOriginalMeasuredFloorReview(source),l=JSON.parse(legacy);
 let n=0;for(const [kind,rs] of [['legacy',l.rows],['explicit',typed.body.rows]])for(const x of rs){
   const levels=kind==='legacy'?x.levels:x.world.length,originalSpecDigest=kind==='legacy'?x.specDigest:x.originalSpecDigest,q={district:x.district,buildingId:x.id,level:1,originalSpecDigest};
   for(let level=1;level<=levels;level++){const a=r.reviewFloor({...q,level});assert.ok(a&&a.level===level&&a.mayActivate===false&&a.actualNewRoomIds===null);n++;}
   assert.equal(r.reviewFloor({...q,level:levels+1}),null);assert.equal(r.reviewFloor({...q,originalSpecDigest:'different'}),null);assert.equal(r.reviewFloor({...q,district:x.district+'x'}),null);
 }
 assert.equal(n,4002);
 let q={district:l.rows[0].district,buildingId:l.rows[0].id,level:1,originalSpecDigest:l.rows[0].specDigest};r.reviewFloor(q).prospectivePlan.rooms[0].id='changed';assert.notEqual(r.reviewFloor(q).prospectivePlan.rooms[0].id,'changed');
 assert.throws(()=>openOriginalMeasuredFloorReview({...source,legacyBytes:Buffer.concat([legacy,Buffer.from(' ')])}));
 assert.throws(()=>verifyExplicitTypedDraftComposition(typed,typed.bodySHA256,Buffer.concat([composition,Buffer.from(' ')])));
 const actual=r.summarise(),saved=JSON.parse(fs.readFileSync(new URL('./evidence/original-measured-floor-review-resolver-v1-summary.json',import.meta.url),'utf8'));
 assert.equal(sha(JSON.stringify(actual)),saved.resultSHA);assert.deepEqual(actual,saved.summary);assert.equal(actual.separateAreaContribution,false);
});
