import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {releasedWorld63Floor,inspectWorld63Artifact,diffWorld63Artifacts} from '../../tools/world63-artifact-preservation.mjs';
import {reviewShadowMapArtifact} from './xl-map-02-a-artifact.mjs';
// Public inventory names from existing #1250 and R850 hash-only proof.
// All actual code/gzip bytes in these fixtures are synthetic.
const proof=JSON.parse(fs.readFileSync(new URL('../../tools/fixtures/r849-prestatic-nine-pr-proof.json',import.meta.url))).proof;
const signedPaths=proof.signed66.assets.map(x=>x.path);
const assets=new Map([...new Set([...releasedWorld63Floor.assets,...signedPaths])].map(p=>[p,gzipSync('synthetic fixture '+p).toString('base64')]));
const auxiliary=new Map(releasedWorld63Floor.modules.filter(n=>n!=='worker.js').map(n=>[n,'export const fixture='+JSON.stringify(n)]));
const pack=(a=assets,m=auxiliary)=>new Map([['worker.js','const assets='+JSON.stringify(Object.fromEntries(a))+'; export default {fetch(){return new Response("synthetic")}};'],...m]);
const parentEntries=pack(),parent=await inspectWorld63Artifact(parentEntries);
const signedAssetPins=signedPaths.map(path=>{const r=parent.assets.find(x=>x.path===path);return {path,sourceSha:r.sha256,gzipSha:r.packedSha256}});
const expectedParentMainSha=parent.modules.find(x=>x.name==='worker.js').sha256;
const check=async candidateEntries=>reviewShadowMapArtifact({parentEntries,candidateEntries,
  reviewedDelta:await diffWorld63Artifacts(parent,await inspectWorld63Artifact(candidateEntries)),expectedParentMainSha,signedAssetPins});
test('missing actual artifact stays blocked; synthetic identity and exact unsigned addition preserve signed floor',async()=>{
 assert.equal((await reviewShadowMapArtifact()).disposition,'actual-artifact-unavailable');
 const r=await check(parentEntries);assert.equal(r.ok,true);assert.equal(r.verifiedSignedAssets,66);assert.match(r.reviewedDeltaDigest,/^[a-f0-9]{64}$/);assert.match(r.signedAssetPinsDigest,/^[a-f0-9]{64}$/);assert.equal(r.activationEligible,false);
 const extra=new Map(assets);extra.set('/xl-map-02-shadow-fixture.json',gzipSync('synthetic').toString('base64'));
 const a=await check(pack(extra));assert.equal(a.ok,true);assert.equal(a.changedAssets,1);assert.equal(a.signedAssetPinsDigest,r.signedAssetPinsDigest);assert.notEqual(a.reviewedDeltaDigest,r.reviewedDeltaDigest);
});
test('even explicitly reviewed signed raw or gzip change fails extra map guard',async()=>{
 const path=signedPaths[0],raw=new Map(assets);raw.set(path,gzipSync('modified signed synthetic input').toString('base64'));
 assert.deepEqual((await check(pack(raw))).signedAssetsMismatched,[path]);
 const gzip=new Map(assets),bytes=Buffer.from(gzip.get(path),'base64');bytes[4]^=1;gzip.set(path,bytes.toString('base64'));
 assert.equal((await check(pack(gzip))).disposition,'signed-map-assets-changed');
});
test('actual owner main pin and #1250 no-removal guard both remain mandatory',async()=>{
 const result=await reviewShadowMapArtifact({parentEntries,candidateEntries:parentEntries,
  reviewedDelta:await diffWorld63Artifacts(parent,parent),expectedParentMainSha:'f'.repeat(64),signedAssetPins});
 assert.equal(result.disposition,'wrong-parent-main');
 const stripped=await check(pack(assets,new Map()));
 assert.equal(stripped.disposition,'artifact-preservation-blocked');
});
