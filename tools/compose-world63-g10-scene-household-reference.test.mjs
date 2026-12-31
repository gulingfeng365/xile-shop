import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {composeSceneHouseholdPrivacy,restoreSceneHouseholdPrivacy,internal,previous,reviewed} from './compose-world63-g10-scene-household-reference.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const fixture='function raw(o){return {'+internal+'}};function publicReply(scene,plans,scope,finalScope,allowedIds){return {'+previous+"==='model-visual-only'&&!q.formalPresence):[],writes:0}};";
test('exact single official projection: no private model household reference; same identities, routes, nested proof and counts',async()=>{
 const p=await composeSceneHouseholdPrivacy(fixture,sha(fixture));
 assert.equal(p.restoredExact,true);assert.equal(p.anchors,1);assert.equal(p.preservedInternalHouseholdLink,true);assert.equal(await restoreSceneHouseholdPrivacy(p.module,p.candidateSha,p.priorSha),fixture);
 const make=s=>new Function(s+';return {raw,publicReply};')();
 const a=make(fixture),b=make(p.module);
 const plans=Object.freeze([{ordinal:1,registeredCid:'fixture-cid',registeredGeneration:1,modelHouseholdReference:'fixture-household-private',pathPoints:[[1,2],[3,4]],committedRoutine:{source:'fixture',tickHash:'synthetic'}},{ordinal:2,registeredCid:'fixture-other',modelHouseholdReference:'fixture-private-2',other:'preserved'}].map(Object.freeze));
 const args=[{districtReads:2,entities:[{ordinal:1,positionAuthority:'model-visual-only',formalPresence:false}]} ,plans,{worldMs:10},{worldMs:10},new Set([1,2])],legacy=a.publicReply(...args),next=b.publicReply(...args);
 assert.deepEqual(next,{...legacy,modelPlans:legacy.modelPlans.map(({modelHouseholdReference,...q})=>q)});
 assert.deepEqual(a.raw({household:{reference:'fixture-only'}}),b.raw({household:{reference:'fixture-only'}}));assert.ok(plans.every(x=>Object.hasOwn(x,'modelHouseholdReference')));
});
test('changed/duplicate internal or public source anchors and wrong pin stop',async()=>{
 for(const s of [fixture.replace(internal,'unrelated:0'),fixture+'\n'+internal,fixture.replace(previous,'different:0'),fixture+'\n'+previous,fixture.replace(previous,reviewed)])await assert.rejects(composeSceneHouseholdPrivacy(s,sha(s)));
 await assert.rejects(composeSceneHouseholdPrivacy(fixture,'0'.repeat(64)));
 const p=await composeSceneHouseholdPrivacy(fixture,sha(fixture));await assert.rejects(restoreSceneHouseholdPrivacy(p.module+'\n',p.candidateSha,p.priorSha));
});
