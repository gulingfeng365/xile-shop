import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {composeWorld63PoliceDeskRead,restoreWorld63PoliceDeskRead,identityBoundary,priorDesk,nextDesk}
 from './compose-world63-g10-police-desk-read.mjs';

const sha=s=>createHash('sha256').update(s).digest('hex');
const guards=['policeDispatch,policeReturn,...work','privatePoliceService'];
const packageMarkers=guards.map(k=>'// existing projection '+k+'\n').join('');
const marker='// unrelated packed asset region ' + 'common-asset-'.repeat(127)+'\n';
const legalPath=new URL('../development/society/legal.mjs',import.meta.url);
const legal=readFileSync(legalPath,'utf8'),deskStart=legal.indexOf('export async function caseDesk(');
const deskEnd=legal.indexOf('const helpKinds=',deskStart);
assert.ok(deskStart>=0&&deskEnd>deskStart);
const presence=readFileSync(new URL('../development/society/presence.mjs',import.meta.url),'utf8');
const nearbyStart=presence.indexOf('legalStage:record?.stage,nearby:results.map('),nearbyEnd=presence.indexOf('\n })}',nearbyStart);
assert.ok(nearbyStart>=0&&nearbyEnd>nearbyStart);
// Reuse the actual formal projection callback unchanged in the fixture.
// Never require production content or credentials in a source-only check.
const originalNear='function fixtureNear(results){return {'+presence.slice(nearbyStart,nearbyEnd)+'\n })}}';
const packedNear='function fixtureNear(b){return {legalStage:f?.stage,nearby:b.map(({detail:E,scene:D,contest:v,carried:M,armory:T,leisure:R,...S})=>{let{onlineSince:j,drive:X,_deskPresenceProof:discardPrivateDeskProof,registeredMotion:discardPrivateRegisteredParkingMotion,policeTrace:_discardPoliceTrace,...W}=JSON.parse(E||"{}"),J={...S,...W};if(R&&!S.vehicle)J.hobby=1;return J})}}';
// This is the historical one-time #1087 installer. Its *exact* old identity
// boundary is deliberately rejected on a newer packed source after #1143.
// Keep its old test input pinned; do not relax the production composer.
const currentPrefix=legal.slice(0,deskStart);
const strictBoundary=identityBoundary.replace('Array.isArray(scope)&&i[0]','Array.isArray(scope)&&scope.length===2&&i[0]');
const oldCount=currentPrefix.split(identityBoundary).length-1,strictCount=currentPrefix.split(strictBoundary).length-1;
assert.equal(oldCount+strictCount,1,'the historical installer fixture accepts only the reviewed prior or strict successor boundary');
const historicalPrefix=oldCount===1?currentPrefix:currentPrefix.replace(strictBoundary,()=>identityBoundary);
const fixture=marker+packageMarkers+originalNear+'\n'+historicalPrefix+priorDesk+legal.slice(deskEnd);
test('the old installer still rejects the newer exact scope guard rather than replacing it',()=>{
 const successor=fixture.replace(identityBoundary,()=>strictBoundary);
 assert.throws(()=>composeWorld63PoliceDeskRead(successor,sha(successor)),/prior #1061/);
});
test('one exact desk function is composed and byte-for-byte reversed without touching other main bytes',()=>{
 const candidate=composeWorld63PoliceDeskRead(fixture,sha(fixture));
 assert.equal(candidate.changedFunctions,1);
 assert.equal(candidate.addedBindings,0);
 assert.equal(candidate.priorDeskSha,sha(priorDesk));
 assert.equal(candidate.nextDeskSha,sha(nextDesk));
 assert.equal(candidate.main,fixture.replace(priorDesk,()=>nextDesk));
 assert.equal(restoreWorld63PoliceDeskRead(candidate.main,candidate.candidateMainSha,sha(fixture)),fixture);
 assert.throws(()=>restoreWorld63PoliceDeskRead(candidate.main+'\n',candidate.candidateMainSha,sha(fixture)),/exact active/);
});
test('wrong hashes, ambiguous anchors, changed identity or earlier missing coverage fail closed',()=>{
 assert.throws(()=>composeWorld63PoliceDeskRead(fixture,'0'.repeat(64)),/exact active/);
 for(const wrong of [fixture+priorDesk,fixture.replace(priorDesk,()=>priorDesk+'\n').replace('async function caseDesk(', 'async function other(')])
  assert.throws(()=>composeWorld63PoliceDeskRead(wrong,sha(wrong)),/source boundary/);
 for(const key of [...guards,identityBoundary]){
  const wrong=fixture.replace(key,'changed upstream');
  assert.throws(()=>composeWorld63PoliceDeskRead(wrong,sha(wrong)),/prior #1061/);
 }
 const done=composeWorld63PoliceDeskRead(fixture,sha(fixture));
 assert.throws(()=>composeWorld63PoliceDeskRead(done.main,done.candidateMainSha),/already present/);
});
test('the one nearby projection allows source order and packed reorder/aliases with the same direct filtered rest',()=>{
 const packed=fixture.replace(originalNear,()=>packedNear);
 const reordered=fixture.replace('registeredMotion,_deskPresenceProof,policeTrace,...appearance',
  'policeTrace:traceUnused,_deskPresenceProof:proofUnused,registeredMotion:motionUnused,...appearance');
 assert.notEqual(reordered,fixture);
 for(const current of [packed,reordered]){
  const candidate=composeWorld63PoliceDeskRead(current,sha(current));
  assert.equal(candidate.main,current.replace(priorDesk,()=>nextDesk));
  assert.equal(restoreWorld63PoliceDeskRead(candidate.main,candidate.candidateMainSha,sha(current)),current);
 }
});
test('missing private fields, raw detail projections and mismatched rest bindings fail closed',()=>{
 const denied=near=>{const source=fixture.replace(originalNear,()=>near);
  assert.throws(()=>composeWorld63PoliceDeskRead(source,sha(source)),/prior #1061/);};
 for(const missing of ['onlineSince','drive','registeredMotion','_deskPresenceProof','policeTrace'])
  denied(originalNear.replace(missing+',',''));
 for(const bad of [
  originalNear.replace('...p,...appearance','...p,...JSON.parse(detail)'),
  originalNear.replace('...p,...appearance','...p,...appearance,...JSON.parse(detail)'),
  originalNear.replace('return item','return JSON.parse(detail)'),
  originalNear.replace('return item','return\n item'),
  originalNear.replace('return item','Object.assign(item,JSON.parse(detail));return item'),
  originalNear.replace('return item','item.trace=policeTrace;return item'),
  originalNear.replace('JSON.parse(detail||','JSON.parse(scene||'),
  originalNear.replace('...p,...appearance','...p,...p'),
  originalNear.replace('...p,...appearance','...p,...notTheParsedRest'),
  originalNear.replace('leisure,...p','unexpected,...p'),
  packedNear.replace('policeTrace:_discardPoliceTrace,',''),
  packedNear.replace('J={...S,...W}','J={...S,...JSON.parse(E)}'),
  originalNear+'\n'+packedNear,
  '// policeTrace,...appearance'
 ])denied(bad);
});
test('the composed real-source function enforces current-role scope without the write candidate',async()=>{
 const {main}=composeWorld63PoliceDeskRead(fixture,sha(fixture));
 // Fixture-only import resolution; the actual composer keeps main bytes outside the desk intact.
 const loader=main.replace(/ from '([.][^']+)'/g,(_,rel)=>' from '+JSON.stringify(new URL(rel,legalPath).href));
 const api=await import('data:text/javascript;base64,'+Buffer.from(loader+'\nexport {caseDesk};').toString('base64'));
 const caller={cid:'synthetic-alpha',generation:2,policeCall:{at:7,kind:'help',subjectScope:[2,'synthetic-alpha']}};
 const db={prepare:()=>({bind:()=>({first:async()=>null})})},s={people:{demo:caller},firms:[],now:8};
 const read=(id='demo')=>api.caseDesk(db,s,id,{worldMs:8,paused:false},true);
 assert.deepEqual((await read()).call,{at:7,reason:'请求协助',status:'awaiting-review',locationAttached:false});
 assert.ok(!Object.hasOwn(await read('bystander'),'call'));
 const saved=structuredClone(caller.policeCall);
 caller.cid='synthetic-beta';
 assert.ok(!Object.hasOwn(await read(),'call'));
 assert.deepEqual(caller.policeCall,saved);
});
