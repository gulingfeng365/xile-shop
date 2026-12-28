import {freshPrincipalMealSchema} from './world63-formal-npc-economy-principal.mjs';
import {mealOwner,buyWorkdayMeal,advanceWorkdayMeal} from './world63-npc-workday-meal.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import{createHash}from'node:crypto';
import{resolveGeneratedPopulation}from'./world63-pop-generated-index.mjs';import{generatedFormalCidProposal}from'./world63-pop-formal-durable.mjs';
import{formalNpcEconomyPrincipalAuthority as A,principalMigrationDDL,installPrincipalCandidateMigration,rollbackEmptyPrincipalMigration,readFormalNpcPrincipal as read,openFormalNpcPrincipal as open,commitFormalNpcEconomicReceipt as commit,projectFormalNpcMarketActors as project}from'./world63-formal-npc-economy-principal.mjs';
import{readState,writeState}from'./storage.mjs';
import{formalNpcTenancyAtomicOwnerAuthority as TA,readFormalNpcTenancyPrincipalContext,commitIsolatedCertifiedTypedNpcTenancy}from'./world63-formal-npc-tenancy-atomic-owner.mjs';
import{prepareTypedNpcTenancy,typedNpcTenancyAuthority as P}from'./world63-typed-npc-tenancy-proof.mjs';
import{readHousingTenureShard,housingTenureShardAuthority as RA}from'./world63-housing-tenure-shard.mjs';
import catalogue from './housing-supply/housing-supply-catalogue.json' with {type:'json'};
import{homeQuote,homeMarketView,settleHome}from'./home-market.mjs';
const DDL=JSON.parse(readFileSync(new URL('./evidence/appointment-r602-actual-ddl.json',import.meta.url),'utf8'));
const bankDDL=readFileSync(new URL('../../database/migrations/youdan-bank.sql',import.meta.url),'utf8');
const C=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(C).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+C(x[k])).join(',')+'}'):JSON.stringify(x),H=x=>createHash('sha256').update(C(x)).digest('hex');
const epochId='national-initial-world.formal.v2',epochAt=1800000000000,worldMs=epochAt+1000,q={epochId,epochAt,ordinal:46};
for(const meal of [false,true])test(meal?'isolated typed NPC meal after earned wage, current quote and one atomic sale':'actual original-bank migration and typed zero opening / wage / rent atomic conservation and rollback',async t=>{
 const{Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href);const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('isolated fixture')}}",d1Databases:{DB:'npc-economy-principal-fixture'}});t.after(()=>mf.dispose());const db=await mf.getD1Database('DB'),run=(s,...a)=>db.prepare(s).bind(...a).run(),get=(s,...a)=>db.prepare(s).bind(...a).first(),batch=xs=>db.batch(xs.map(s=>db.prepare(s)));
 for(const x of DDL.filter(x=>x.type==='table'||x.type==='view'))await run(x.sql);
 await batch(bankDDL.match(/CREATE [\s\S]*?;(?:\s*END;)?(?=\s*CREATE|\s*$)/g).map(s=>s.trim()));
 await run('INSERT INTO society_world VALUES(1,?,?)',30,JSON.stringify({format:2,now:worldMs,tick:12}));await run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',epochId,'initial-national-world',0,2,epochAt);await run('INSERT INTO society_pop_registry_meta VALUES(?,?,?,?,?,?,?)',epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6',25000000,2,1,1);
 await run("INSERT INTO users VALUES('fixture-player','fixture-player','','',100,'')");await run("INSERT INTO bank_accounts VALUES('fixture-player',17,'fixture-card',0,'')");await run("INSERT INTO bank_events VALUES('fixture-player','old-open','open',0,'')");await run("INSERT INTO society_entities VALUES('people','fixture-player',20,?)",JSON.stringify({homeRevision:0}));
 const guard="CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts BEGIN SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version!=(SELECT version+1 FROM society_world); SELECT RAISE(ABORT,'society_bank') WHERE NEW.delta!=0 AND NOT EXISTS(SELECT 1 FROM bank_accounts WHERE user_id=NEW.actor AND frozen=0 AND deposit+NEW.delta BETWEEN 0 AND 9007199254740991); END";
 const post="CREATE TRIGGER society_post AFTER INSERT ON society_receipts WHEN NEW.delta!=0 BEGIN UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id=NEW.actor; END";
 await run(guard);await run(post);assert.equal((await installPrincipalCandidateMigration(db,A)).ok,true);
 assert.equal((await rollbackEmptyPrincipalMigration(db,A)).ok,true);if(meal)await batch(freshPrincipalMealSchema());else assert.equal((await installPrincipalCandidateMigration(db,A)).ok,true);
 // Player bank event and receipt behavior unchanged after migration.
 await run("INSERT INTO bank_events VALUES('fixture-player','deposit-1','deposit',10,'')");assert.equal((await get("SELECT balance FROM users")).balance,90);assert.equal((await get("SELECT deposit FROM bank_accounts WHERE user_id='fixture-player'")).deposit,27);
 await run("INSERT INTO society_receipts VALUES('fixture-player','player-fee','test',-2,31,?)",worldMs);await run('UPDATE society_world SET version=31');assert.equal((await get("SELECT deposit FROM bank_accounts WHERE user_id='fixture-player'")).deposit,25);
 const cid=await generatedFormalCidProposal(q),base=resolveGeneratedPopulation(q.ordinal,q),current={district:null,occupation:{assignmentId:'fixture-job',employerId:'formal-unit:'+H([epochId,epochAt,'0']),roleKey:'base:0',sector:6},household:null,age:30,attendance:{assignmentId:'fixture-job',siteId:'fixture-site',duty:'off-duty',worldMs:worldMs-1,proofReceipt:'fixture-attendance',revision:2},ownership:null,lifeState:'active',reason:'formal-materialized-event-overlay'},stateHash=H(current);
 await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,q.ordinal,base.populationReference,'generated-npc',base.populationReference,0,cid,1,'fixture-member','fixture-proof','1'.repeat(64),28,2,C(current),stateHash,worldMs-1,'fixture-event');
 await run('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,q.ordinal,cid,1,'fixture-event','fixture-attendance','attendance',29,worldMs-1,1,2,'{}','2'.repeat(64),'3'.repeat(64),C(current),stateHash);
 await run("INSERT INTO society_entities VALUES('firms','0',31,?)",JSON.stringify(meal?{cash:200,open:true,sector:6,stock:4,city:0}:{cash:200,open:true}));await run("INSERT INTO society_entities VALUES('firms','9',31,?)",JSON.stringify({cash:100,open:true}));
 assert.equal((await open(db,q,Symbol())).ok,false);
 const a=await open(db,q,A);assert.equal(a.ok,true,a.code);assert.equal(a.deposit,0);assert.equal((await get('SELECT count(*) n FROM users')).n,1);assert.equal((await get('SELECT count(*) n FROM bank_accounts')).n,2);assert.equal((await open(db,q,A)).principalKey,a.principalKey);
 assert.equal((await rollbackEmptyPrincipalMigration(db,A)).code,'nonempty-preserve-ledger-disable-owner');
 await assert.rejects(run('UPDATE bank_accounts SET deposit=10 WHERE npc_principal_key=?',a.principalKey));
 await assert.rejects(run("UPDATE society_npc_economic_principals SET actor_json='{}',actor_revision=1 WHERE principal_key=?",a.principalKey));
 await assert.rejects(run("INSERT INTO society_receipts VALUES(?, 'forged','npc-wage',50,32,?)",a.principalKey,worldMs));
 const checkout={...q,cid,generation:1,day:Math.floor((worldMs+28800000)/86400000),firmKey:'0'};
 const counter=x=>({...x,source:'committed-bakery-counter',present:true,consent:true,receiptId:'fixture-counter'});
 const buy=(source=counter,scope=checkout)=>buyWorkdayMeal(db,scope,source,mealOwner);
 if(meal)assert.equal((await buy()).code,'insufficient-funds');
 const wage={...q,kind:'npc-wage',requestId:'earned-shift-1'},de={},good={verified:true,principalKey:a.principalKey,memberRevision:a.memberRevision,proofId:'actual-isolated-shift-proof',firmKey:'0',firmRevision:31,amount:100,completedWork:true,assignmentId:'fixture-job',attendanceReceipt:'fixture-attendance',escrowReservedNotDebited:true};
 assert.equal((await commit(db,wage,{verifyOwner:async()=>({...good,completedWork:false})},A)).ok,false);
 assert.equal((await commit(db,wage,{verifyOwner:async()=>({...good,attendanceReceipt:'fake'})},A)).ok,false);
 const results=await Promise.all([commit(db,wage,{verifyOwner:async()=>good},A),commit(db,wage,{verifyOwner:async()=>good},A)]);assert.equal(results.filter(x=>x.ok&&!x.replayed).length,1);assert.equal((await read(db,q,A)).deposit,100);assert.equal(JSON.parse((await get("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='0'")).body).cash,100);
 assert.equal((await commit(db,wage,{verifyOwner:async()=>{throw Error('replay')}},A)).replayed,true);
 if(meal){
  for(const bad of [{consent:false},{present:false},{price:1},{cid:'other'},{worldVersion:1},{firmRevision:0}])
   assert.equal((await buy(x=>({...counter(x),...bad}))).code,'counter-required');
  assert.equal((await buy()).code,'counter-required','callback cannot create consent or presence');
  const identity=await read(db,q,A);
  const seller=await get("SELECT revision FROM society_entities WHERE kind='firms' AND entity_id='0'");
  let seq=0;
  async function visit(receipt,{present=1,consent=1,price=18,site='fixture-site',version=identity.worldVersion}={}){
   const id='visit-'+(++seq);
   await run('INSERT INTO npc_meal_visits VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',id,a.principalKey,seq,
    identity.memberRevision,'fixture-attendance','fixture-job',site,'0',seller.revision,version,worldMs,present);
   if(receipt===null)return id;
   await run('INSERT INTO npc_meal_decisions VALUES(?,?,?,?,?)',receipt,id,a.principalKey,price,consent);
  }
  const locate=receiptId=>x=>({...counter(x),receiptId});
  for(const invalid of [{present:0},{consent:0},{site:'wrong'},{price:1},{version:identity.worldVersion-1}]){
   const id='invalid-'+seq;
   await visit(id,invalid);
   assert.equal((await buy(locate(id))).code,'counter-required');
  }
  await visit('left');
  await visit('revoked');
  assert.equal((await buy(locate('left'))).code,'counter-required');
  await assert.rejects(run("UPDATE npc_meal_decisions SET consent=1 WHERE receipt_id='revoked'"));
  await assert.rejects(run("DELETE FROM npc_meal_visits WHERE visit_id='visit-1'"));
  await assert.rejects(run("INSERT OR REPLACE INTO npc_meal_decisions SELECT * FROM npc_meal_decisions WHERE receipt_id='revoked'"));
  const raceDB={prepare:sql=>db.prepare(sql),batch:async statements=>{
   await run("INSERT INTO npc_meal_revocations VALUES('revoked')");
   return db.batch(statements);
  }};
  const revoked=await buyWorkdayMeal(raceDB,checkout,locate('revoked'),mealOwner);
  assert.equal(revoked.code,'meal-outcome-unconfirmed');
  assert.equal((await get("SELECT count(*) n FROM npc_meal_revocations")).n,1);
  assert.equal((await buy(locate('revoked'))).code,'counter-required');
  await assert.rejects(run("DELETE FROM npc_meal_revocations"));
  await visit('fixture-counter');
  const shop=async()=>JSON.parse((await get("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='0'")).body);
  const raced=await buy(async x=>{
   await run("UPDATE society_entities SET body=json_set(body,'$.stock',0) WHERE kind='firms' AND entity_id='0'");
   return counter(x);
  });
  assert.equal(raced.ok,false);
  assert.equal((await read(db,q,A)).deposit,100);
  assert.equal((await buy()).code,'store-unavailable');
  assert.equal((await get("SELECT count(*) n FROM society_npc_economic_authorizations WHERE kind='npc-meal'")).n,0);
  await run("UPDATE society_entities SET body=json_set(body,'$.stock',4) WHERE kind='firms' AND entity_id='0'");
  const visitId=await visit(null);
  const event=()=>advanceWorkdayMeal(db,visitId,mealOwner);
  assert.equal((await advanceWorkdayMeal(db,visitId,Symbol())).code,'meal-scope');
  assert.equal((await advanceWorkdayMeal(db,'visit-2',mealOwner)).code,'meal-declined');
  const pair=await Promise.all([event(),event()]);
  assert.deepEqual(await event(),{ok:true,replayed:true,delta:-18});
  assert.equal((await get('SELECT count(*) n FROM npc_meal_decisions WHERE visit_id=?',visitId)).n,1);
  assert.equal(pair.filter(r=>r.ok&&!r.replayed).length,1,JSON.stringify(pair));
  assert.deepEqual(await buy(()=>assert.fail('receipt must win')),{ok:true,replayed:true,delta:-18});
  assert.equal((await buy(counter,{...checkout,firmKey:'9'})).code,'day-conflict');
  const after=await read(db,q,A);
  assert.equal(after.deposit,82);
  assert.equal(after.actor.lastMealDay,checkout.day);
  assert.equal((await shop()).cash,118);
  assert.equal((await shop()).stock,3);
  assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE command='npc-meal'")).n,1);
  assert.equal((await get("SELECT deposit FROM bank_accounts WHERE user_id='fixture-player'")).deposit,25);
  return;
 }

 const state={now:worldMs,tick:12,people:{'fixture-player':{homeRevision:0}},firms:[]};state.firms[0]={cash:100,open:true};state.firms[9]={cash:100,open:true};const price=homeQuote(0,new Map()).rent;
 const stalePlayer=await readState(db);
 const rent={...q,kind:'npc-rent',requestId:'rent-1'},owner={...good,proofId:'actual-isolated-lease-consent',firmKey:'9',firmRevision:31,amount:price,consent:true,actorRevision:1,unit:0,worldState:state};
 assert.equal((await commit(db,rent,{verifyOwner:async()=>({...owner,consent:false})},A)).ok,false);
 assert.equal((await commit(db,rent,{verifyOwner:async()=>({...owner,worldState:{...state,people:{}}})},A)).ok,false);
 // Legal reader can race legacy old-address state: direct writer must
 // atomically reject even if an otherwise trusted owner callback is stale.
 const probe=structuredClone(state);probe.people['fixture-probe']={homeRevision:0};settleHome(probe,'fixture-probe',{type:'homeMarket',op:'rent',unit:0,revision:0,price});
 const probeLease=probe.people['fixture-probe'].lease;
 await run("INSERT INTO society_entities VALUES('npcs','fixture-preexisting-legacy-home',31,?)",JSON.stringify({birthHome:{home:probeLease.door+':'+probeLease.floor,door:probeLease.door,floor:probeLease.floor}}));
 assert.equal((await commit(db,rent,{verifyOwner:async()=>owner},A)).ok,false);
 assert.equal((await read(db,q,A)).deposit,100);assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE request_id='rent-1'")).n,0);
 await run("DELETE FROM society_entities WHERE kind='npcs' AND entity_id='fixture-preexisting-legacy-home'");
 const ctx=await readFormalNpcTenancyPrincipalContext(db,q,TA);assert.equal(ctx.ok,true,ctx.code);assert.equal(ctx.principal.actorRevision,1);assert.equal(ctx.principal.homeRevision,0);
 const [marketUnit,plot,floor]=catalogue.cities[0].listings[0],door='road-'+plot,homeId=door+'#'+floor+'01',floorKey=door+':'+floor,district='fixture-district',digest='a'.repeat(64),auth={...ctx.scope,authorityVerified:true};
 const actualHome={homeId,door,floor,floorKey,district,exclusiveScope:'floor',geometrySha:digest,settlementClass:'main',actualIndependentBeds:2,liveGeometryVerified:true,currentLayoutPersisted:true,legacyMarketUnit:marketUnit,nativeMarketListingExact:true};
 const makeBusiness=async c=>{const s=await readHousingTenureShard(db,{epochId,epochAt,homes:[actualHome]},RA);assert.ok(s);const a={...c.scope,authorityVerified:true};const settled=(await get("SELECT sum(delta) n FROM society_receipts WHERE actor=? AND command='npc-wage'",c.principal.principalKey)).n;
 return {authorizedIsolatedSynthetic:true,household:{...a,cid,generation:1,householdId:'fixture-house',memberCount:1,membersVerified:true,tenureIntent:'rent',district,noCurrentHousingConflict:true,sourceDigest:digest},rights:{...a,cid,generation:1,householdId:'fixture-house',currentHolding:'none',memberRightsComplete:true,coTenancyConflicts:0,rightsRevision:2,sourceDigest:digest},unit:{...a,homeId,floorKey,district,geometrySha:digest,nativeMarketListingExact:true,legalExclusiveLayoutVerified:true,marketUnit,verifiedBeds:2,exclusiveScope:'floor'},tenureSnapshot:{...a,...s},consent:{...a,kind:'original-market-provider-offer',homeId,floorKey,district,providerId:9,providerRevision:31,ownerAuthorityVerified:true,offerOpen:true,ownerConsentVerified:true,tenantJurisdictionVerified:true,householdDistrict:district,allowLease:true,sourceDigest:digest},income:{...a,cid,generation:1,householdId:'fixture-house',source:'settled-household-net-income',completePeriod:true,periodShifts:42,currency:'联邦币',amount:settled,sourceDigest:digest},policy:{...a,approvedForIsolatedSyntheticOnly:true,maximumRentShareBps:10000,sourceDigest:digest}}};
 const prepared=await prepareTypedNpcTenancy({...await makeBusiness(ctx),scope:ctx.scope,requestId:rent.requestId,state:ctx.state,principal:{...ctx.principal,autonomousSyntheticAuthorized:true},marketOccupancy:ctx.marketOccupancy},P);assert.equal(prepared.status,'ready-for-isolated-atomic-writer-review',prepared.reason);assert.equal(prepared.payload.quotedRent,price);
 assert.equal((await commitIsolatedCertifiedTypedNpcTenancy(db,rent,{...prepared,proofDigest:'b'.repeat(64)},{readVerifiedBusinessInputs:makeBusiness},TA)).ok,false);
 const y=await commitIsolatedCertifiedTypedNpcTenancy(db,rent,prepared,{readVerifiedBusinessInputs:makeBusiness},TA);assert.equal(y.ok,true,y.code);assert.equal(y.receipt.verified,true);assert.equal((await commitIsolatedCertifiedTypedNpcTenancy(db,rent,prepared,{readVerifiedBusinessInputs:async()=>{throw Error('replay')}},TA)).replayed,true);assert.equal((await read(db,q,A)).deposit,100-price);assert.equal(JSON.parse((await get("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='9'")).body).cash,100+price);
 const p=await project(db,state,A);assert.equal(p.people[a.principalKey].lease.unit,0);assert.equal(homeMarketView(p,'fixture-player').quotes.some(x=>x[0]===0),false);assert.equal((await get("SELECT count(*) n FROM society_entities WHERE kind='people'")).n,1);
 const loaded=await readState(db);assert.equal(loaded.state.formalNpcHousing.length,1);assert.equal(Object.keys(loaded.state.people).length,1);assert.equal(homeMarketView(loaded.state,'fixture-player').quotes.some(x=>x[0]===0),false);
 assert.throws(()=>settleHome(loaded.state,'fixture-player',{type:'homeMarket',op:'rent',unit:0,revision:0,price}));
 assert.throws(()=>settleHome(loaded.state,'fixture-player',{type:'homeMarket',op:'buy',unit:0,revision:0,price:price*120}));
 assert.equal(JSON.stringify(loaded.state).includes(a.principalKey),false);
 // Stale original player transaction with current receipt version still rolls back at D1
 // guard rather than taking typed occupancy or debiting player bank.
 const oldPrice=homeQuote(0,new Map()).rent;const [badDelta]=settleHome(stalePlayer.state,'fixture-player',{type:'homeMarket',op:'rent',unit:0,revision:0,price:oldPrice});
 // Make player balance sufficient solely for the isolated stale-transaction test.
 await run("INSERT INTO bank_events VALUES('fixture-player','deposit-2','deposit',60,'')");
 const oldBank=(await get("SELECT deposit FROM bank_accounts WHERE user_id='fixture-player'")).deposit;
 const version=loaded.version+1;
 await assert.rejects(db.batch([db.prepare("INSERT INTO society_receipts VALUES('fixture-player','stale-rent','homeMarket',?,?,?)").bind(badDelta,version,worldMs),...writeState(db,stalePlayer.state,version,stalePlayer.previous)]),/npc_home_occupied/);
 assert.equal((await get("SELECT deposit FROM bank_accounts WHERE user_id='fixture-player'")).deposit,oldBank);
 assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE request_id='stale-rent'")).n,0);
 const lease=loaded.state.formalNpcHousing[0].lease;
 await assert.rejects(run("UPDATE society_entities SET body=json_set(body,'$.birthHome',json(?)) WHERE kind='people' AND entity_id='fixture-player'",JSON.stringify({home:lease.home,door:lease.door})),/npc_home_occupied/);
 await assert.rejects(run("INSERT INTO society_entities VALUES('npcs','fixture-legacy-tenant',?,?)",version,JSON.stringify({birthHome:{home:lease.door+':'+lease.floor,door:lease.door,floor:lease.floor}})),/npc_home_occupied/);
 await run("INSERT INTO society_entities VALUES('npcs','fixture-legacy-tenant',?,?)",version,JSON.stringify({funds:2}));
 await assert.rejects(run("UPDATE society_entities SET body=json_set(body,'$.lease',json(?)) WHERE kind='npcs' AND entity_id='fixture-legacy-tenant'",JSON.stringify({home:lease.door+'#ambiguous',door:lease.door,until:999})),/npc_home_occupied/);
 await run("UPDATE society_entities SET body=json_set(body,'$.funds',3) WHERE kind='npcs' AND entity_id='fixture-legacy-tenant'");
 await assert.rejects(run("UPDATE society_pop_members SET current_json=json_set(current_json,'$.homeId',?) WHERE ordinal=?",lease.door,q.ordinal),/npc_formal_home_occupied/);
 // A current ordinary player rents another original listing with the exact same
 // processWorld-style receipt + writeState batch, proving no typed migration regression.
 const available=await readState(db);const offer=homeMarketView(available.state,'fixture-player').quotes.find(x=>x[0]===1);assert.ok(offer);
 const playerRent=offer[1],playerVersion=available.version+1;
 const [playerDelta]=settleHome(available.state,'fixture-player',{type:'homeMarket',op:'rent',unit:1,revision:0,price:playerRent});
 await db.batch([db.prepare("INSERT INTO society_receipts VALUES('fixture-player','valid-other-rent','homeMarket',?,?,?)").bind(playerDelta,playerVersion,worldMs),...writeState(db,available.state,playerVersion,available.previous)]);
 const playerBalance=oldBank-playerRent;assert.equal((await get("SELECT deposit FROM bank_accounts WHERE user_id='fixture-player'")).deposit,playerBalance);
 assert.equal(JSON.parse((await get("SELECT body FROM society_entities WHERE kind='people' AND entity_id='fixture-player'")).body).lease.unit,1);
 assert.equal(JSON.parse((await get("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='9'")).body).cash,100+price+playerRent);


 assert.equal((await get("SELECT deposit FROM bank_accounts WHERE user_id='fixture-player'")).deposit,playerBalance);
 assert.equal((await get("SELECT count(*) n FROM society_npc_economic_authorizations")).n,2);
 assert.equal((await get("SELECT count(*) n FROM bank_events")).n,3);
 await assert.rejects(run("INSERT INTO bank_events VALUES(NULL,'npc-deposit','deposit',1,'')"));
 await assert.rejects(run("INSERT INTO users VALUES(?,?,?,?,?,?)",a.principalKey,'invalid','','',0,''));
 await assert.rejects(run('DELETE FROM bank_accounts WHERE npc_principal_key=?',a.principalKey));

 assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE actor=?",a.principalKey)).n,2);
 assert.equal((await get("SELECT sum(deposit) n FROM bank_accounts")).n,playerBalance+100-price);
 t.diagnostic(JSON.stringify({actualWorkerd:true,emptyRollback:true,playerBankFKAndEventsUnchanged:true,zeroOpening:true,noLogin:true,proofOnlyWage:true,wageConserved:true,rentOriginalPricingAndInventory:true,stalePlayerReceiptRollback:true,differentPlayerRent:true,formalAddressConflictDenied:true,legacyNpcOverlapDenied:true,preexistingLegacyOverlapRentRollback:true,legacyUnrelatedFundsUpdateUnchanged:true,unconsentedRejected:true,productionWrites:0}));
});
