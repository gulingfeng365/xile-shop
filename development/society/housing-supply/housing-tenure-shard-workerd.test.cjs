// Node 22 + Miniflare; no production data or write, actual D1 snapshot/negative tests.
const assert=require('node:assert/strict'),{Miniflare}=require('miniflare'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{const mod=await import(pathToFileURL(path.join(__dirname,'../world63-housing-tenure-shard.mjs')).href),A=mod.housingTenureShardAuthority,mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("ok")}}',d1Databases:['DB']});
try{const db=await mf.getD1Database('DB'),epochId='national-initial-world.formal.v2',epochAt=11;
const create=[
'CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)',
'CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)',
'CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT)',
'CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,current_json TEXT)',
'CREATE TABLE world63_residential_unit_registration_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT)',
'CREATE TABLE world63_residential_family_assignment_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT,household_id TEXT,member_count INTEGER)',
"INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,11)",
"INSERT INTO society_world VALUES(1,100,'{\"format\":2,\"tick\":500}')"
];await db.batch(create.map(s=>db.prepare(s)));
const h=(n,override={})=>({door:'road-'+n,floor:2,floorKey:'road-'+n+':2',homeId:'road-'+n+'#201',exclusiveScope:'floor',district:'D-1',settlementClass:'main',geometrySha:'a'.repeat(64),actualIndependentBeds:2,currentLayoutPersisted:true,liveGeometryVerified:true,legacyMarketUnit:null,nativeMarketListingExact:false,...override});
const native=(id,body)=>db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').bind('people',id,99,JSON.stringify(body)),pop=(body)=>db.prepare('INSERT INTO society_pop_members VALUES(?,?,?)').bind(epochId,epochAt,JSON.stringify(body)),registration=id=>db.prepare('INSERT INTO world63_residential_unit_registration_v1 VALUES(?,?,?)').bind(epochId,epochAt,id),assignment=(id,family,n)=>db.prepare('INSERT INTO world63_residential_family_assignment_v1 VALUES(?,?,?,?,?)').bind(epochId,epochAt,id,family,n);
await db.batch([native('p1',{lease:{home:'road-1#201',until:501}}),native('p2',{homeTitle:{door:'road-2',floor:2}}),native('p3',{lease:{home:'road-3#201',until:499}}),native('p4',{birthHome:{door:'road-4'}}),pop({homeId:'road-5#201',household:'other'}),
registration('road-6#201'),assignment('road-6#201','public',2),pop({homeId:'road-6#201',household:'public'}),pop({homeId:'road-6#201',household:'public'}),registration('road-7#201'),
db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').bind('firms','21',99,'{"open":1}'),db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').bind('firms','33',99,'{"open":0}'),
native('p11',{birthHome:{home:'road-11#invalid'}}),native('p12',{homeTitle:{home:'road-12#201'}}),native('p13',{homeTitle:{home:'road-13#201'}}),native('p14a',{homeTitle:{home:'road-14#201'}}),native('p14b',{lease:{home:'road-14#201',until:600}})]);
const homes=Array.from({length:14},(_,i)=>h(i+1));homes[7]=h(8,{legacyMarketUnit:30,nativeMarketListingExact:true});homes[8]=h(9,{legacyMarketUnit:60,nativeMarketListingExact:true});homes[11]=h(12,{floor:1,floorKey:'road-12:1',homeId:'road-12#101',exclusiveScope:'building',settlementClass:'village'});homes[12]=h(13,{floor:1,floorKey:'road-13:1',homeId:'road-13#101'});
const snapshot=await mod.readHousingTenureShard(db,{epochId,epochAt,homes},A);assert.ok(snapshot,'real D1 snapshot');const actual=Object.fromEntries(snapshot.items.map(x=>[x.homeId,x]));
const expect=['preserve-existing-active-lease','preserve-existing-title','preserve-unresolved-or-expired-lease','preserve-birth-residence','preserve-existing-pop-residence-without-verified-tenure','verified-existing-public-occupancy','preserve-existing-physical-registration','native-market-quote-possible','native-market-provider-unavailable','physical-unallocated-unverified-legal-use','preserve-birth-residence','preserve-existing-title','physical-unallocated-unverified-legal-use','conflicting-or-ambiguous-existing-rights'];
for(let i=0;i<homes.length;i++){const x=actual[homes[i].homeId];assert.equal(x.tenure,expect[i],homes[i].homeId);assert.equal(x.authorizesWrite,false);assert.equal(x.actualNewLease,null);assert.equal(x.actualNewTitle,null)}
assert.equal(snapshot.formalPublicOccupancies,1);assert.equal(actual['road-12#101'].publicInitialEligibilityNeedsSpecificLegalApproval,false);assert.equal(actual['road-13#101'].publicInitialEligibilityNeedsSpecificLegalApproval,true);
assert.equal(await mod.readHousingTenureShard(db,{epochId,epochAt,homes},Symbol()),null);
assert.equal(await mod.readHousingTenureShard(db,{epochId,epochAt:99,homes},A),null);
assert.equal(await mod.readHousingTenureShard(db,{epochId,epochAt,homes:[homes[0],homes[0]]},A),null);
assert.equal(await mod.readHousingTenureShard(db,{epochId,epochAt,homes:[homes[11],h(12)]},A),null);
assert.equal(await mod.readHousingTenureShard(db,{epochId,epochAt,homes:[{...homes[0],currentLayoutPersisted:false}]},A),null);
const again=await mod.readHousingTenureShard(db,{epochId,epochAt,homes:homes.slice().reverse()},A);assert.equal(again.shardDigest,snapshot.shardDigest);
const household=(id,size,intent)=>({householdId:id,sourceDigest:'b'.repeat(64),memberCount:size,sourceClosed:true,currentLifecycleVerified:true,noCurrentHousingConflict:true,district:'D-1',settlementClass:'main',cohort:'append',tenureIntent:intent});
const family=[household('p-two',2,'public'),household('r-one',1,'rent'),household('u-one',1,'unknown'),household('b-one',1,'buy'),household('p-one',1,'public')],quota=async()=>({used:0,limit:100});
const plan=await mod.planHousingTenureShard(snapshot,family,quota,A);assert.ok(plan);assert.equal(plan.households,3);assert.equal(plan.people,4);assert.equal(plan.publicProposals,2);assert.equal(plan.rentalProposals+plan.purchaseProposals,1);assert.equal(plan.formalAssignments+plan.formalLeases+plan.formalTitles,0);assert.equal(plan.planned.every(x=>x.actualCharge===null&&x.actualLease===null&&x.actualTitle===null&&x.actualOccupancy===null),true);
assert.equal((await mod.planHousingTenureShard(snapshot,family,quota,A)).proposalDigest,plan.proposalDigest);assert.equal((await mod.planHousingTenureShard(snapshot,family,async()=>({used:1,limit:1}),A)).households,0);
const started=performance.now(),big=await mod.readHousingTenureShard(db,{epochId,epochAt,homes:Array.from({length:1000},(_,i)=>h(i+1000))},A),durationMs=performance.now()-started;assert.equal(big.physicalUnits,1000);
console.log(JSON.stringify({nativeWorkerd:true,classificationCases:expect.length,negativeCases:5,resumableProposal:{households:plan.households,people:plan.people,formalAssignments:0},syntheticReadOnly1000Homes:{durationMs,measuredReadOnlyHomesPerHour:3600000000/durationMs,actualMoveIns:0},productionWrites:0},null,2));
}finally{await mf.dispose()}})().catch(e=>{console.error(e);process.exitCode=1});
