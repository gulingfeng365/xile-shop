import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

process.env.CITY_NATIONAL='1';
const {createNationalHouseholdMeals:create,nationalHouseholdMealsAuthority:A}=await import('./world63-national-household-meals.mjs');
const {formalNpcEconomyPrincipalAuthority:P,openFormalNpcPrincipal,commitFormalNpcEconomicReceipt,
 freshPrincipalMealSchema}=await import('./world63-formal-npc-economy-principal.mjs');
const {buyWorkdayMeal,mealOwner}=await import('./world63-npc-workday-meal.mjs');
const {generatedFormalCidProposal}=await import('./world63-pop-formal-durable.mjs');
const {resolveGeneratedPopulation}=await import('./world63-pop-generated-index.mjs');
const {residentialGrantBytes}=await import('./world63-residential-unit-registration.mjs');
const {createOfficialHouseholdPurchaseReader}=await import('../commerce/formal-household-purchase-read.mjs');
const {familyShoppingReadAuthority}=await import('../commerce/formal-household-purchase-read-core.mjs');
const hash=x=>createHash('sha256').update(residentialGrantBytes(x)).digest('hex');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const epochId='national-initial-world.formal.v2',epochAt=10,worldMs=57599999,homeId='fixture-home';
const householdId='fixture-family',assignmentId='fixture-assignment',firmKey='6',district='C38-A';

function adapter(sqlite){
 function statement(sql,args=[]){
  const s=sqlite.prepare(sql);
  return {bind:(...a)=>statement(sql,a),first:()=>s.get(...args),all:()=>({results:s.all(...args)}),run:()=>s.run(...args)};
 }
 return {prepare:statement,batch(ss){
  sqlite.exec('BEGIN');
  try{const rows=ss.map(s=>s.run());sqlite.exec('COMMIT');return rows}
  catch(e){sqlite.exec('ROLLBACK');throw e}
 }};
}

async function family(t){
 const s=new DatabaseSync(':memory:');t.after(()=>s.close());
 const db=adapter(s),run=(sql,...args)=>s.prepare(sql).run(...args),get=(sql,...args)=>s.prepare(sql).get(...args);
 for(const name of ['schema','migrations/youdan-bank','migrations/city2d-society'])s.exec(read('../../database/'+name+'.sql'));
 s.exec(`CREATE TABLE society_pop_registry_meta(epoch_id,epoch_at,PRIMARY KEY(epoch_id,epoch_at));
 CREATE TABLE society_pop_legacy_identity(epoch_id,epoch_at,cid,generation,source_key);
 CREATE TABLE society_pop_legacy_current(epoch_id,epoch_at,cid,generation,source_key);
 CREATE TABLE world63_residential_unit_registration_v1(epoch_id,epoch_at,home_id,door_id,floor);
 CREATE TABLE world63_residential_family_assignment_v1(epoch_id,epoch_at,assignment_id,home_id,household_id,
  batch_approval_id,member_count,member_digest,members_json,world_version,world_ms);
 CREATE TABLE world63_c38_initial_household_receipt_v1(epoch_id,epoch_at,household_id,batch_approval_id,
  member_count,manifest_id,district,members_json);
 CREATE TABLE world63_c38_allocation_manifest(epoch_id,epoch_at,manifest_id);
 CREATE TABLE world63_c38_alias_index(manifest_id,formal_ordinal,formal_cid,generation,source_ordinal,origin_district);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id);`);
 for(const row of JSON.parse(read('evidence/appointment-r602-actual-ddl.json')))
  if(['society_pop_members','society_pop_events'].includes(row.name))s.exec(row.sql);
 for(const sql of freshPrincipalMealSchema())s.exec(sql);
 run('INSERT INTO society_world VALUES(1,1,?)',JSON.stringify({format:2,now:worldMs,tick:9}));
 run("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)",epochId,epochAt);
 s.exec('UPDATE society_world SET version=8');
 run("INSERT INTO society_entities VALUES('firms','6',8,?)",JSON.stringify({city:0,sector:6,open:true,stock:6,cash:1200,sites:[]}));
 run('INSERT INTO society_pop_registry_meta VALUES(?,?)',epochId,epochAt);
 run("INSERT INTO world63_c38_allocation_manifest VALUES(?,?,'manifest')",epochId,epochAt);
 const members=[],archive=[],assignment=[],ages=[37,31,8,71];
 for(const age of ages){
  const ordinal=members.length+1,q={epochId,epochAt,ordinal},cid=await generatedFormalCidProposal(q);
  const ref=resolveGeneratedPopulation(ordinal,q).populationReference,m={ordinal,cid,generation:1};
  const first={household:householdId,lifeState:'active',age,district},home={...first,homeId};
  const duty={...home,occupation:{assignmentId:'job'+ordinal,sector:6,employerId:'formal-unit:'+hash([epochId,epochAt,firmKey])},
   attendance:{proofReceipt:'off'+ordinal,duty:'off-duty',assignmentId:'job'+ordinal,siteId:'site',revision:4,worldMs}};
  const worker=ordinal<=2,current=worker?duty:home;
  members.push(m);archive.push({...m,sourceOrdinal:ordinal+100});assignment.push({...m,revision:2,stateHash:hash(first)});
  run("INSERT INTO world63_c38_alias_index VALUES('manifest',?,?,1,?,?)",ordinal,cid,ordinal+100,district);
  run("INSERT INTO society_pop_members VALUES(?,?,?,?,'generated-npc',?,0,?,1,?,?,?,8,?,?,?,?,?)",
   epochId,epochAt,ordinal,ref,ref,cid,'register'+ordinal,'admit'+ordinal,hash(m),worker?4:3,JSON.stringify(current),
   hash(current),worldMs,(worker?'attendance':'residence')+ordinal);
  function event(type,revision,proof,old,next){
   run('INSERT INTO society_pop_events VALUES(?,?,?,?,1,?,?,?,8,?,?,?,?,?,?,?,?)',epochId,epochAt,ordinal,cid,
    type+ordinal,proof,type,worldMs,revision-1,revision,'{}',hash({}),hash(old),JSON.stringify(next),hash(next));
  }
  event('household',2,'member'+ordinal,{},first);
  event('residence',3,'housing'+ordinal,first,home);
  if(worker)event('attendance',4,'off'+ordinal,home,duty);
 }
 const memberDigest=hash(assignment);
 run("INSERT INTO world63_c38_initial_household_receipt_v1 VALUES(?,?,?,'batch',4,'manifest',?,?)",
  epochId,epochAt,householdId,district,JSON.stringify(archive));
 run("INSERT INTO world63_residential_family_assignment_v1 VALUES(?,?,?,?,?,'batch',4,?,?,8,?)",
  epochId,epochAt,assignmentId,homeId,householdId,memberDigest,JSON.stringify(assignment),worldMs);
 const version=()=>get('SELECT version FROM society_world').version;
 const scope=(i=1)=>({epochId,epochAt,...members[i-1],memberRevision:i<=2?4:3,homeId,
  principalKey:'npc-economy:'+hash([epochId,epochAt,members[i-1].cid,1]),worldVersion:version(),
  worldMs:get("SELECT json_extract(body,'$.now') now FROM society_world").now});
 const env={XILE_DB:db,SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1'};
 const readResidence=q=>({...q,verified:true,authorizesMove:false,householdId,proofId:'housing'+q.ordinal,
  assignmentId,memberDigest,members});
 const readMeals=async(q=scope(),options={})=>{
  const changes=()=>get('SELECT total_changes() n').n,before=changes();
  s.exec('PRAGMA query_only=ON');
  try{return await create({env,readResidence,...options},A).readHouseholdMeals(q)}
  finally{s.exec('PRAGMA query_only=OFF');assert.equal(changes(),before)}
 };
 for(const i of [1,2]){
  const q=scope(i);
  const opened=await openFormalNpcPrincipal(db,q,P);
  assert.equal(opened.nativeMarketAccount,true,JSON.stringify(opened));
  const wage=await commitFormalNpcEconomicReceipt(db,{...q,requestId:'wage'+i,kind:'npc-wage'},{
   verifyOwner:v=>({verified:true,principalKey:v.principalKey,memberRevision:4,proofId:'wage-proof'+i,
    assignmentId:'job'+i,attendanceReceipt:'off'+i,firmKey,firmRevision:version(),amount:75,
    completedWork:true,escrowReservedNotDebited:true})
  },P);
  assert.equal(wage.ok,true,JSON.stringify(wage));
 }
 const buy=async(i=1,consent=1)=>{
  const q=scope(i);
  run("INSERT INTO npc_meal_visits VALUES(?,?,1,4,?,?,'site','6',?,?,?,1)",'visit'+i,q.principalKey,'off'+i,
   'job'+i,get("SELECT revision FROM society_entities WHERE kind='firms'").revision,q.worldVersion,q.worldMs);
  run('INSERT INTO npc_meal_decisions VALUES(?,?,?,18,?)','choice'+i,'visit'+i,q.principalKey,consent);
  return buyWorkdayMeal(db,{...q,day:0,firmKey},p=>({...p,present:true,consent:true,
   source:'committed-bakery-counter',receiptId:'choice'+i}),mealOwner);
 };
 return {s,db,env,readResidence,scope,get,run,readMeals,buy,members};
}

test('two real typed wages, two dependants without accounts and no implicit family budget',async t=>{
 const f=await family(t);
 const r=await f.readMeals({...f.scope(),day:100,approved:true,price:0,consent:true,need:true,members:[]});
 assert.equal(r.ok,true,JSON.stringify(r));
 assert.deepEqual(r.members.map(m=>m.status),['no-purchase','no-purchase','no-account','no-account']);
 assert.equal(r.unverifiedMembers,2);assert.equal(r.confirmedPurchases,0);
 assert.equal(r.need,null);assert.equal(r.authorizesPayment,false);assert.equal(r.writes,0);
 assert.equal((await f.readMeals(f.scope(3))).ok,false);
});

test('actual meal trigger, replay, separate wallets and purchases after the world advances',async t=>{
 const f=await family(t);
 assert.deepEqual(await f.buy(),{ok:true,replayed:false,delta:-18});
 const replay=await buyWorkdayMeal(f.db,{...f.scope(),day:0,firmKey},()=>null,mealOwner);
 assert.deepEqual(replay,{ok:true,replayed:true,delta:-18});
 const r=await f.readMeals(),other=await f.readMeals(f.scope(2));
 assert.equal(r.ok,true,JSON.stringify(r));
 assert.equal(r.confirmedPurchases,1);assert.equal(r.consumed,null);
 assert.deepEqual(r.members[0],{ordinal:1,status:'purchased',purchased:true,paid:18});
 assert.equal(other.members[0].paid,null);assert.equal(other.householdDayKey,r.householdDayKey);
 assert.deepEqual(await f.readMeals(),r);
 assert.equal((await f.buy(2)).ok,true);
 const both=await f.readMeals(f.scope(2));
 assert.equal(both.confirmedPurchases,2);assert.deepEqual(both.members.map(m=>m.paid),[null,18,null,null]);
 assert.equal(f.get('SELECT sum(deposit) n FROM bank_accounts').n,114);
 assert.equal(f.get("SELECT json_extract(body,'$.stock') n FROM society_entities").n,4);
 assert.doesNotMatch(JSON.stringify(both),/principal|npc-cid|deposit|balance|account_id|firm_key|actor_json/);
});

// Isolated owner evidence exercises the existing official planner. The real
// application must omit the reader whenever those owners are unavailable.
function ownerProofs({units=0,mayBuy=true,available=75}={}){
 const proof=(q,scope,rest)=>({...q,verified:true,scope,proofId:'fixture-'+scope,...rest});
 const doorId='district-0-6';
 return {
  readBudget:(_db,q)=>proof(q,'formal-household-discretionary-budget-v1',
   {actorMayPurchase:mayBuy,complete:true,available,optional:0}),
  readMealInventory:(_db,q)=>proof(q,'formal-household-meal-stock-v1',{complete:true,transferableMealUnits:units}),
  readHousing:(_db,q)=>proof(q,'formal-current-household-housing-right-v1',{active:true,tenure:'public',doorId:homeId,city:0}),
  readPresence:(_db,q)=>proof(q,'formal-current-actor-origin-v1',{onFoot:true,originId:doorId,city:0,motionRevision:1}),
  readDoors:(_db,q)=>[proof(q,'formal-map-door-route-v1',{doorId,kind:'firm-food',firmIndex:6,city:0,
   lot:{plotId:doorId,city:0,use:'retail',sector:6,name:'fixture-food'},actualEntrance:true,walkable:true,
   route:{reachable:true,originId:doorId,doorId,worldVersion:q.worldVersion,metres:0,arrivalMs:q.worldMs}})]
 };
}

const official=options=>createOfficialHouseholdPurchaseReader(ownerProofs(options),familyShoppingReadAuthority);

test('one-day private purchase recommendation requires every existing commerce owner',async t=>{
 const f=await family(t);
 const plan=options=>f.readMeals(f.scope(),{readApprovedNeed:official(options)});
 const yes=await plan();
 assert.equal(yes.need,true,JSON.stringify(yes));assert.equal(yes.proposedUnits,1);
 assert.equal(yes.confirmedPurchases,0);assert.equal(yes.authorizesPayment,false);
 assert.equal((await plan({units:7})).need,false);
 assert.equal((await plan({mayBuy:false})).need,null);
 assert.equal((await plan({available:0})).need,null);
 assert.equal((await f.readMeals(f.scope(),{readApprovedNeed:()=>({need:true})})).need,null);
 assert.equal((await f.readMeals(f.scope(),{readApprovedNeed:db=>db.prepare('DELETE FROM society_receipts')})).need,null);
 assert.equal(f.get('SELECT sum(deposit) n FROM bank_accounts').n,150);
 assert.equal(f.get("SELECT json_extract(body,'$.stock') n FROM society_entities").n,6);
});

test('no extra household review after any sale, even with a different shopper, until the +08 day rolls',async t=>{
 const f=await family(t),q=f.scope();
 assert.equal((await f.buy()).ok,true);
 assert.equal((await f.readMeals(q)).ok,false);
 let calls=0;
 const readApprovedNeed=(...args)=>{calls++;return official()(...args)};
 const today=await f.readMeals(f.scope(2),{readApprovedNeed});
 assert.equal(today.need,null);assert.equal(today.confirmedPurchases,1);assert.equal(calls,0);
 f.s.exec("UPDATE society_world SET version=version+1,body=json_set(body,'$.now',57600000)");
 const tomorrow=await f.readMeals(f.scope(2),{readApprovedNeed});
 assert.equal(tomorrow.day,1);assert.notEqual(tomorrow.householdDayKey,today.householdDayKey);
 assert.equal(tomorrow.confirmedPurchases,0);assert.equal(tomorrow.need,true);assert.equal(calls,1);
});

test('declined checkout or a revoked decision never substantiates an authorised meal',async t=>{
 const f=await family(t);
 assert.equal((await f.buy(1,0)).ok,false);
 assert.equal((await f.readMeals()).confirmedPurchases,0);
 assert.equal((await f.buy(2)).ok,true);
 f.s.exec("INSERT INTO npc_meal_revocations VALUES('choice2')");
 const r=await f.readMeals(f.scope(),{readApprovedNeed:official()});
 assert.equal(r.confirmedPurchases,0);assert.equal(r.need,null);
 assert.deepEqual(r.members[1],{ordinal:2,status:'unverified',purchased:null,paid:null});
 assert.equal(f.get('SELECT sum(deposit) n FROM bank_accounts').n,132);
});

test('unbound family, missing signed members, duplicate identities and changed scope fail closed',async t=>{
 const f=await family(t),q=f.scope();
 assert.equal(create({env:f.env,readResidence:f.readResidence},Symbol()),null);
 assert.equal(create({env:{...f.env,SOCIETY:'production'},readResidence:f.readResidence},A),null);
 for(const patch of [{cid:f.members[1].cid},{generation:2},{principalKey:f.scope(2).principalKey},
  {homeId:'unrelated'},{memberRevision:3},{worldMs:q.worldMs+1}]){
  assert.equal((await f.readMeals({...q,...patch})).ok,false);
 }
 for(const patch of [{verified:false},{memberDigest:'a'.repeat(64)},{assignmentId:'other'},{householdId:'other'},
  {members:f.members.slice(1)},{members:[f.members[0],...f.members.slice(0,3)]},
  {members:f.members.map(m=>m.ordinal===4?{...m,generation:2}:m)}]){
  const r=await f.readMeals(q,{readResidence:p=>({...f.readResidence(p),...patch})});
  assert.equal(r.ok,false);assert.equal(r.members,undefined);
 }
 let n=0;
 const changed=await f.readMeals(q,{readResidence:p=>++n===1?f.readResidence(p):null});
 assert.equal(changed.ok,false);assert.equal(changed.code,'scope-changed');
 f.s.exec("UPDATE world63_c38_alias_index SET source_ordinal=999 WHERE formal_ordinal=4");
 assert.equal((await f.readMeals()).ok,false);
 f.s.exec("UPDATE world63_c38_alias_index SET source_ordinal=104 WHERE formal_ordinal=4");
 f.s.exec("INSERT INTO world63_c38_allocation_revocations VALUES('manifest')");
 assert.equal((await f.readMeals()).ok,false);
});

test('malformed historical evidence stays unknown, even with a valid lastMealDay marker',async t=>{
 const f=await family(t);
 assert.equal((await f.buy()).ok,true);
 const principal=f.scope().principalKey;
 for(const sql of [
  "UPDATE society_receipts SET request_id='other-sale' WHERE command='npc-meal'",
  "UPDATE society_receipts SET world_ms=world_ms-1 WHERE command='npc-meal'",
  "UPDATE society_receipts SET command='unrelated' WHERE command='npc-wage' AND request_id='wage1'",
  "UPDATE society_pop_events SET proof_id='other-shift' WHERE proof_id='off1'",
  "UPDATE society_pop_events SET next_state_json=json_set(next_state_json,'$.attendance.siteId','elsewhere') WHERE proof_id='off1'",
  "DROP TRIGGER npc_proof_immutable; UPDATE society_npc_economic_authorizations SET firm_next=json_set(firm_next,'$.stock',99) WHERE kind='npc-meal'",
  "DROP TRIGGER npc_proof_immutable; UPDATE society_npc_economic_authorizations SET proof_id='npc-meal:unknown' WHERE kind='npc-meal'",
  "DROP TRIGGER npc_proof_immutable; UPDATE society_npc_economic_authorizations SET firm_old=json_set(firm_old,'$.owner',1),firm_next=json_set(firm_next,'$.owner',1) WHERE kind='npc-meal'",
  "DROP TRIGGER npc_proof_no_delete; DELETE FROM society_npc_economic_authorizations WHERE kind='npc-meal'",
  "DROP TRIGGER society_guard; DROP TRIGGER society_post; DROP TRIGGER npc_meal_guard; INSERT INTO society_receipts SELECT actor,'extra','npc-meal',0,version,world_ms FROM society_receipts WHERE command='npc-meal'"
 ]){
  f.s.exec('SAVEPOINT corruption');f.s.exec(sql);
  const r=await f.readMeals(f.scope(),{readApprovedNeed:official()});
  assert.equal(r.ok,true,sql);assert.equal(r.confirmedPurchases,0,sql);
  assert.equal(r.members[0].status,'unverified',sql);assert.equal(r.members[0].paid,null,sql);assert.equal(r.need,null,sql);
  f.s.exec('ROLLBACK TO corruption; RELEASE corruption');
 }
 f.run('UPDATE bank_accounts SET frozen=1 WHERE npc_principal_key=?',principal);
 assert.equal((await f.readMeals()).ok,false);
 const other=await f.readMeals(f.scope(2));
 assert.equal(other.members[0].status,'unverified');assert.equal(other.members[0].paid,null);
});

test('a move by a dependent invalidates the previously signed household',async t=>{
 const f=await family(t);
 const changed=JSON.parse(f.get('SELECT current_json FROM society_pop_members WHERE ordinal=3').current_json);
 changed.homeId='other-home';
 f.run('UPDATE society_pop_members SET current_json=?,state_hash=? WHERE ordinal=3',JSON.stringify(changed),hash(changed));
 f.run('UPDATE society_pop_events SET next_state_json=?,next_state_hash=? WHERE ordinal=3 AND revision=3',
  JSON.stringify(changed),hash(changed));
 assert.equal((await f.readMeals()).ok,false);
});

async function addOtherPeople(f,count){
 const state={lifeState:'active',age:25,household:'unrelated'},digest=hash(state);
 const put=f.s.prepare("INSERT INTO society_pop_members VALUES(?,?,?,?,'generated-npc',?,0,?,1,?,?,?,8,1,?,?,?,NULL)");
 for(let ordinal=5;ordinal<count+5;ordinal++){
  const q={epochId,epochAt,ordinal};
  const ref=resolveGeneratedPopulation(ordinal,q).populationReference;
  const cid=await generatedFormalCidProposal(q);
  put.run(epochId,epochAt,ordinal,ref,ref,cid,'register'+ordinal,'admit'+ordinal,hash(q),JSON.stringify(state),digest,worldMs);
 }
}

test('registered household lookup still reads genuine member sales above the old sparse roster cap',async t=>{
 const f=await family(t);
 await addOtherPeople(f,260);
 assert.equal(f.get('SELECT count(*) n FROM society_pop_members').n,264);
 const before=await f.readMeals(f.scope(),{readApprovedNeed:official()});
 assert.equal(before.ok,true);assert.equal(before.memberCount,4);assert.equal(before.need,null);
 assert.equal((await f.buy(2)).ok,true);
 const after=await f.readMeals();
 assert.equal(after.ok,true);assert.equal(after.confirmedPurchases,1);assert.equal(after.memberCount,4);
 assert.equal(after.members[1].purchased,true);assert.equal(after.members[1].paid,null);
 assert.deepEqual(after.members.map(m=>m.ordinal),[1,2,3,4]);
});

test('separate signed input needs a complete current household, approved actor, live quote and non-revoked owner',async t=>{
 const f=await family(t);
 await addOtherPeople(f,260);
 const {publicKey,privateKey}=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 const issuerKeyId='fixture-key',source='formal-household-shopping-budget-owner';
 const readTrustedIssuer=()=>({source,issuerKeyId,valid:true,revoked:false,publicKey});
 function signed(change=()=>{}){
  return async scope=>{
   const o=ownerProofs(),q=structuredClone(scope);
   const payload={scope:q,source,issuerKeyId,receiptId:'fixture-approval',committed:true,
    completeHousehold:true,needVerified:true,budgetVerified:true,quoteVerified:true,
    from:worldMs,to:worldMs+1,siteId:'district-0-6',quotedPrice:18,availableBudget:75,
    inventory:o.readMealInventory(null,q),presence:o.readPresence(null,q),housing:o.readHousing(null,q),
    budget:o.readBudget(null,q),doors:o.readDoors(null,q)};
   change(payload);
   const sig=await crypto.subtle.sign('Ed25519',privateKey,residentialGrantBytes(payload));
   return {payload,signatureHex:Buffer.from(sig).toString('hex')};
  };
 }
 const review=(reader,options={})=>f.readMeals(f.scope(),{readSignedNeed:reader,readTrustedIssuer,...options});
 const yes=await review(signed());
 assert.equal(yes.need,true,JSON.stringify(yes));assert.equal(yes.proposedUnits,1);
 assert.equal(yes.confirmedPurchases,0);assert.equal(yes.writes,0);
 assert.equal((await review(signed(),{readApprovedNeed:official()})).need,null); // no fallback from original denial
 for(const change of [p=>p.committed=false,p=>p.completeHousehold=false,p=>p.scope.actor.ordinal=2,p=>p.scope.memberDigest='wrong',
  p=>p.scope.familyDigest='stale',p=>p.to=worldMs,p=>p.quotedPrice=2,p=>p.inventory=null,p=>p.budget.actorMayPurchase=false,
  p=>p.budget.complete=false,p=>p.availableBudget=99,p=>p.doors[0].walkable=false,p=>p.housing.active=false,
  p=>p.presence.onFoot=false,p=>p.siteId='other-store']){
  assert.equal((await review(signed(change))).need,null,String(change));
 }
 assert.equal((await review(async q=>({...await signed()(q),signatureHex:'f'.repeat(128)}))).need,null);
 let calls=0;
 assert.equal((await review(signed(),{readTrustedIssuer:()=>({...readTrustedIssuer(),revoked:++calls>1})})).need,null);
 const stale=await review(async()=>({committed:true,source,needVerified:true,budgetVerified:true,quoteVerified:true}));
 assert.equal(stale.need,null);
 f.s.exec("UPDATE society_entities SET body=json_set(body,'$.stock',0) WHERE kind='firms'");
 assert.equal((await review(signed())).need,null);
 assert.equal(f.get('SELECT sum(deposit) n FROM bank_accounts').n,150);
});
