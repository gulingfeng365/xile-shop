import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
test('two isolated D1 employees retain their own signed public homes after checkout, wages and shopping',
 {skip:!process.env.MINIFLARE_PACKAGE},async t=>{
 const {residentialLandedFixture}=await import('./world63-national-residence-workerd-fixture.mjs');
 const {get,residences,scopes,readResidence}=await residentialLandedFixture(t);
 const [a,b]=residences;
 assert.equal(residences.length,2);
 assert.notEqual(a.proofId,b.proofId);
 assert.notEqual(a.householdId,b.householdId);
 assert.notEqual(a.floorKey,b.floorKey);
 assert.deepEqual(a.door,b.door);
 for(const [i,r] of residences.entries()){
  const q=scopes[i];
  assert.equal(q.landing.phase,'landing');
  assert.equal(q.landing.principal_key,r.principalKey);
  assert.equal(r.authorizesMove,false);
  assert.equal(await readResidence({...q,homeId:residences[1-i].homeId}),null);
  assert.equal(await readResidence({...q,memberRevision:q.memberRevision-1}),null);
  const event=await get("SELECT proof_id FROM society_pop_events WHERE ordinal=? AND event_type='residence'",q.ordinal);
  assert.equal(r.proofId,event.proof_id);
 }
});
