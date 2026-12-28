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

test('a signed four-person home keeps two incumbents, a child and an older adult distinct',
 {skip:!process.env.MINIFLARE_PACKAGE},async t=>{
 const {residentialLandedFixture}=await import('./world63-national-residence-workerd-fixture.mjs');
 const {get,env,residences,scopes,readResidence,readHousehold}=await residentialLandedFixture(t,{withDependents:true});
 const [a,b]=residences;
 assert.equal(a.householdId,b.householdId);
 assert.equal(a.homeId,b.homeId);
 assert.equal(a.floorKey,b.floorKey);
 assert.equal(a.interior.beds,4);
 assert.equal(a.interior.bedrooms,2);
 assert.equal(a.interior.mayEnter,false);
 assert.equal(a.interior.mayAllocate,false);
 assert.deepEqual(a.interior,b.interior);
 assert.equal(a.interior.roomKeys.length,4);
 assert.equal(a.interior.roomKeys[0],a.homeId);
 assert.equal(a.inside,undefined);
 assert.equal(a.members,undefined);
 const h1=await readHousehold(scopes[0]),h2=await readHousehold(scopes[1]);
 assert.equal(h1.assignmentId,h2.assignmentId);
 assert.equal(h1.memberDigest,h2.memberDigest);
 assert.deepEqual(h1.members,h2.members);
 assert.deepEqual(h1.members.map(m=>m.ordinal),[46,47,48,49]);
 assert.equal(await readHousehold({...scopes[1],principalKey:a.principalKey}),null);
 const {createNationalHouseholdMeals,nationalHouseholdMealsAuthority}=await import('./world63-national-household-meals.mjs');
 const meals=createNationalHouseholdMeals({env,readResidence:readHousehold},nationalHouseholdMealsAuthority);
 const sales=[];
 for(const [i,scope] of scopes.entries()){
  const result=await meals.readHouseholdMeals(scope);
  assert.ok(result.ok,JSON.stringify(result));
  assert.equal(result.confirmedPurchases,1);
  assert.equal(result.memberCount,4);
  assert.deepEqual(result.members.map(m=>m.status),['purchased','no-purchase','no-account','no-account']);
  assert.equal(result.members[0].paid,i===0?18:null);
  assert.equal(result.need,null);
  assert.equal(result.consumed,null);
  assert.equal(result.authorizesPayment,false);
  sales.push(result);
 }
 assert.equal(sales[0].householdDayKey,sales[1].householdDayKey);
 assert.notEqual(a.principalKey,b.principalKey);
 assert.notEqual(a.proofId,b.proofId);
 assert.equal(await readResidence({...scopes[1],principalKey:a.principalKey}),null);
 const h=await get('SELECT member_count n, members_json members FROM world63_residential_family_assignment_v1 WHERE home_id=?',a.homeId);
 assert.equal(h.n,4);
 assert.deepEqual(JSON.parse(h.members).map(r=>r.ordinal),[46,47,48,49]);
 assert.equal((await get('SELECT count(*) n FROM world63_residential_family_assignment_v1')).n,1);
 for(const ordinal of [46,47,48,49]){
  const row=await get('SELECT current_json state FROM society_pop_members WHERE ordinal=?',ordinal);
  const m=JSON.parse(row.state);
  assert.equal(m.homeId,a.homeId);
  assert.equal(m.household,a.householdId);
  assert.equal(m.lifeState,'active');
  assert.equal(m.age,ordinal<48?30:ordinal===48?9:76);
  const n=await get('SELECT count(*) n FROM society_npc_economic_principals WHERE ordinal=?',ordinal);
  assert.equal(n.n,Number(ordinal<48));
  if(ordinal<48){
   assert.ok(m.occupation?.assignmentId);
   assert.equal(m.attendance.duty,'off-duty');
  }else{
   assert.equal(m.occupation,null);
   assert.equal(m.attendance,null);
  }
 }
 // Wages and checkout belong to each principal. Sharing a registered home
 // confers no access to a housemate's money or screen presence.
 assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE command='npc-wage' AND request_id!='legacy-wage'")).n,2);
 assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE command='npc-meal'")).n,1);
});
