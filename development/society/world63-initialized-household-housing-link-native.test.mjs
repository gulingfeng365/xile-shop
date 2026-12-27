import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const {createInitializedHouseholdHousingLink,initializedHouseholdHousingAuthority:A}=process.env.HOUSING_LINK_MODULE?await import(pathToFileURL(process.env.HOUSING_LINK_MODULE).href):await import('./world63-initialized-household-housing-link.mjs');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const pins={epochId:'national-initial-world.formal.v2',epochAt:11,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)},worldVersion=100,processedWorldMs=9999,originDistrict='D-1',baselineCity=1;
const id=o=>'npc-cid-'+hash(['fixture-only-cid',o]),member=o=>({ordinal:o,cid:id(o),generation:1});
const model=(o,ref,size,position)=>({ok:true,contract:'formal-population-simulation-state-v1',...pins,ordinal:o,cid:id(o),generation:1,originDistrict,baselineCity,receiptId:hash(['fixture-receipt',o]),stateHash:hash(['fixture-state',o]),worldVersion,processedWorldMs,simulationState:{status:'initialized-synthetic-baseline',household:{modelReference:ref,modelSize:size,position,kind:size===1?'single':'family',actualHousehold:null,actualHome:null,model:true},rightsAuthority:false},rightsAuthority:false,allowActivityPlanning:true});
const reserved=o=>({...model(o,'unused',1,0),simulationState:{status:'canonical-overlay-reserved',household:null,rightsAuthority:false},allowActivityPlanning:false});
const home=(n,beds,unit=null)=>({door:'road-'+n,floor:2,floorKey:'road-'+n+':2',homeId:'road-'+n+'#201',exclusiveScope:'floor',district:originDistrict,settlementClass:'main',geometrySha:hash(['fixture-existing-physical-geometry',n]),actualIndependentBeds:beds,currentLayoutPersisted:true,liveGeometryVerified:true,legacyMarketUnit:unit,nativeMarketListingExact:unit!==null});
const defs=[
 'CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)',
 'CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)',
 'CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT)',
 'CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT,generation INTEGER,source_kind TEXT,world_version INTEGER,revision INTEGER,state_hash TEXT,current_json TEXT)',
 'CREATE TABLE world63_c38_alias_index(manifest_id TEXT,formal_ordinal INTEGER,formal_cid TEXT,generation INTEGER)',
 'CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT)',
 'CREATE TABLE world63_c38_initial_household_receipt_v1(epoch_id TEXT,epoch_at INTEGER,household_id TEXT,manifest_id TEXT,source_digest TEXT,member_count INTEGER,members_json TEXT,district TEXT,cohort TEXT)',
 'CREATE TABLE world63_residential_unit_registration_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT,geometry_sha TEXT,verified_sleeping_places INTEGER,district TEXT)',
 'CREATE TABLE world63_residential_family_assignment_v1(epoch_id TEXT,epoch_at INTEGER,assignment_id TEXT,home_id TEXT,household_id TEXT,member_count INTEGER,members_json TEXT)'
];
test('native D1 initialized household to verified existing housing: public, renter/owner holders, deterministic review-only matches', {timeout:180000},async t=>{
 const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
 const tmp=mkdtempSync(join(tmpdir(),'initialized-housing-fixture-')),mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("fixture only")}}',d1Databases:{DB:'initialized-household-housing-fixture'},d1Persist:tmp,host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01'});
 t.after(async()=>{await mf.dispose();rmSync(tmp,{recursive:true,force:true})});
 const db=await mf.getD1Database('DB'),stmt=(sql,...args)=>db.prepare(sql).bind(...args),run=async(sql,...args)=>stmt(sql,...args).run(),all=async sql=>(await db.prepare(sql).all()).results;
 await db.batch(defs.map(s=>db.prepare(s)));
 await db.batch([stmt('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',pins.epochId,'initial-national-world',0,2,pins.epochAt),stmt('INSERT INTO society_world VALUES(?,?,?)',1,worldVersion,JSON.stringify({format:2,tick:500,now:processedWorldMs})),stmt('INSERT INTO society_entities VALUES(?,?,?,?)','firms','21',99,'{"open":1}')]);
 const homes=[home(1,1,30),home(2,3,31),home(3,2),home(4,4),home(5,2),home(6,1,32),home(7,1,33),home(8,1,34),home(9,2,35)];
 const entity=(kind,id,body)=>stmt('INSERT INTO society_entities VALUES(?,?,?,?)',kind,id,99,JSON.stringify(body));
 const person=(o,household,homeId,source='generated-npc')=>stmt('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?)',pins.epochId,pins.epochAt,o,id(o),1,source,99,2,hash(['current',o]),JSON.stringify({lifeState:'active',household,homeId,ownership:null}));
 const alias=o=>stmt('INSERT INTO world63_c38_alias_index VALUES(?,?,?,?)',pins.manifestId,o,id(o),1);
 const receipt=(h,os)=>stmt('INSERT INTO world63_c38_initial_household_receipt_v1 VALUES(?,?,?,?,?,?,?,?,?)',pins.epochId,pins.epochAt,h,pins.manifestId,hash(['fixture-household',h]),os.length,JSON.stringify(os.map(member)),originDistrict,'append');
 const right=(n,unit,extension={})=>({home:'road-'+n+'#201',door:'road-'+n,floor:2,room:'201',unit,city:1,...extension});
 await db.batch([entity('people','fixture-existing-birth',{birthHome:{door:'road-4'}}),entity('npcs','fixture-native-renter',{lease:right(6,32,{until:540})}),entity('npcs','fixture-native-owner',{homeTitle:right(7,33,{serial:4}),homeRevision:4}),
 ...[200,201].flatMap(o=>[person(o,'fixture-public-family','road-5#201'),alias(o)]),receipt('fixture-public-family',[200,201]),
 stmt('INSERT INTO world63_residential_unit_registration_v1 VALUES(?,?,?,?,?,?)',pins.epochId,pins.epochAt,'road-5#201',homes[4].geometrySha,2,originDistrict),
 stmt('INSERT INTO world63_residential_family_assignment_v1 VALUES(?,?,?,?,?,?,?)',pins.epochId,pins.epochAt,'fixture-public-assignment','road-5#201','fixture-public-family',2,JSON.stringify([200,201].map(member))),
 person(210,'fixture-renter-single','road-6#201'),alias(210),receipt('fixture-renter-single',[210]),
 person(220,'fixture-owner-single','road-7#201'),alias(220),receipt('fixture-owner-single',[220]),
 person(230,'fixture-unhoused-single',null),alias(230),receipt('fixture-unhoused-single',[230]),
 person(240,'fixture-ambiguous',null),alias(240),receipt('fixture-ambiguous',[240]),person(241,'fixture-ambiguous',null,'legacy-npc')]);
 const states=new Map([[100,model(100,'model-family',2,0)],[101,model(101,'model-family',2,1)],[102,model(102,'model-single',1,0)],[103,model(103,'model-incomplete',2,0)],[200,reserved(200)],[210,reserved(210)],[220,reserved(220)],[230,reserved(230)],[240,reserved(240)]]);
 const rightsBinding=async(_e,{state,householdId,homeId,worldVersion})=>[210,220].includes(state.ordinal)?{verified:true,...pins,cid:state.cid,generation:1,worldVersion,householdId,homeId,entityKind:'npcs',entityId:state.ordinal===210?'fixture-native-renter':'fixture-native-owner'}:null;
 const opts={readInitializedState:async(_e,q)=>states.get(q.ordinal)??null,readVerifiedHousingCatalogue:async()=>({verified:true,authorizesWrite:false,...pins,worldVersion,processedWorldMs,originDistrict,baselineCity,homes}),readTenureIntent:async(_e,h)=>({verified:true,reference:h.reference,memberCount:h.memberCount,worldVersion:h.worldVersion,designOnly:!h.actualHouseholdVerified,kind:h.reference==='model-family'?'public':h.reference==='model-single'?'buy':'rent'}),readCanonicalNativeHousingBinding:rightsBinding,readOriginalMarketQuote:async(_e,x)=>({verified:true,...x,currency:'联邦币',amount:x.kind==='rent'?60:7200,termShifts:x.kind==='rent'?42:null})};
 const handler=createInitializedHouseholdHousingLink(opts),e={XILE_DB:db},q={...pins,ordinals:[100,101,102,103,200,210,220,230,240]},tables=defs.map(x=>x.match(/CREATE TABLE (\w+)/)[1]),before=await Promise.all(tables.map(x=>all('SELECT * FROM '+x)));
 const a=await handler(e,q,A);assert.equal(a.ok,true,JSON.stringify(a));const by=new Map(a.households.map(x=>[x.reference,x]));
 assert.equal(by.get('model-family').householdKind,'multi-person');assert.equal(by.get('model-family').matchCandidate.homeId,'road-3#201');assert.equal(by.get('model-family').actualHouseholdId,null);assert.equal(by.get('model-family').actualHome,null);
 assert.equal(by.get('model-single').householdKind,'single-person');assert.equal(by.get('model-single').matchCandidate.requestedTenure,'buy');assert.equal(by.get('model-single').matchCandidate.quoteVerified,true);assert.equal(by.get('model-single').actualNewTitle,null);
 assert.equal(by.get('model-incomplete').code,'model-household-not-all-initialized');assert.equal(by.get('fixture-public-family').actualHome,'road-5#201');assert.equal(by.get('fixture-public-family').actualHouseholdOccupancyVerified,true);
 assert.equal(by.get('fixture-renter-single').currentTenure,'renter');assert.equal(by.get('fixture-renter-single').leaseUntilTick,540);assert.equal(by.get('fixture-owner-single').currentTenure,'owner');
 assert.equal(by.get('fixture-unhoused-single').matchCandidate.requestedTenure,'rent');assert.notEqual(by.get('fixture-unhoused-single').matchCandidate.homeId,by.get('model-single').matchCandidate.homeId);assert.equal(by.get('fixture-unhoused-single').actualNewLease,null);
 assert.ok(a.actorStatus.some(x=>x.ordinal===240&&x.code==='canonical-household-changed-or-incomplete'));assert.equal(a.matchedReviewOnly,3);assert.equal(a.currentPublicOccupancyVerified,1);assert.equal(a.currentNativeRenterHolders,1);assert.equal(a.currentNativeOwnerHolders,1);
 assert.equal(a.households.every(x=>x.actualNewLease===null&&x.actualNewTitle===null&&x.actualNewOccupancy===null&&x.actualCharge===null&&x.authorizesHousingRights===false),true);
 const b=await handler(e,{...q,ordinals:[...q.ordinals].reverse()},A);assert.equal(b.linkDigest,a.linkDigest);
 assert.equal((await handler(e,q,Symbol())).ok,false);
 assert.equal((await createInitializedHouseholdHousingLink({...opts,readVerifiedHousingCatalogue:async()=>({verified:true,authorizesWrite:false,...pins,worldVersion:worldVersion+1,processedWorldMs,originDistrict,baselineCity,homes})})(e,q,A)).code,'current-canonical-geometry-unverified');
 const withoutBinding=await createInitializedHouseholdHousingLink({...opts,readCanonicalNativeHousingBinding:null})(e,{...q,ordinals:[210,220]},A);assert.equal(withoutBinding.currentNativeRenterHolders,0);assert.equal(withoutBinding.currentNativeOwnerHolders,0);assert.ok(withoutBinding.households.every(h=>h.actualHome===null));
 assert.deepEqual(await Promise.all(tables.map(x=>all('SELECT * FROM '+x))),before);
 t.diagnostic(JSON.stringify({nativeWorkerd:true,fixtureOnly:true,modelHouseholdCandidates:2,canonicalUnhousedMarketCandidate:1,verifiedCurrentPublicHouseholds:1,verifiedNativeRenterHolder:1,verifiedNativeOwnerHolder:1,incompleteModelFamilyDenied:true,ambiguousExtraHouseholdMemberDenied:true,unprovedNativeIdentityDenied:true,deterministicReplay:true,actualNewLeaseTitleOccupancyPayments:0,unchangedTables:tables.length,productionWrites:0}));
});