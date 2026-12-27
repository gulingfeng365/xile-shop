// Actual packed owner route, ordinary tick and changed geometry/rights
// at the exact final native D1 read transaction. Fixture mutations only.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {join} from 'node:path';import {pathToFileURL} from 'node:url';
import {byDoor} from '../../../site/city2d-development.js';import {wards} from '../../../site/city2d-atlas.js';import {blockKey} from '../../../site/city2d-grid.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const {createOfficialOwnerRuralRightsRuntime}=await import(pathToFileURL(process.env.RURAL_RIGHTS_EXACT_MODULE).href);
const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE).href),mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("ok")}}',d1Databases:['DB']});
const url='https://xn--fjqs1p.shop/api/world/world63/owner-rural-housing/rights',mode='owner-approved-rural-rights-read-v1';
try{
 const db=await mf.getD1Database('DB'),statements=['CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT)','CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,current_json TEXT)','CREATE TABLE world63_residential_unit_registration_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT)','CREATE TABLE world63_residential_family_assignment_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT,household_id TEXT,member_count INTEGER)',"INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,11)","INSERT INTO society_world VALUES(1,100,'{\"format\":2,\"tick\":500,\"now\":500}')"];await db.batch(statements.map(x=>db.prepare(x)));
 const rows=JSON.parse(readFileSync(join(process.env.RURAL_TENURE_SHARD_DIR,'rural-tenure-shard-000.json'),'utf8')),first=rows.find(x=>x.wholeHouseFloors.length===2)??rows[0],second=rows.find(x=>x.doorId!==first.doorId);
 const addTitle=async (id,row)=>db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').bind('people',id,99,JSON.stringify({homeTitle:{home:row.doorId+'#201'}})).run();
 await addTitle('fixture-existing-title',first);
 const updateWorld=async(v,extra={})=>db.prepare('UPDATE society_world SET version=?,body=? WHERE singleton=1').bind(v,JSON.stringify({format:2,tick:v+400,now:v+400,...extra})).run();
 let beforeBatch=async()=>{},batched=0;
 const facade={prepare:(...a)=>db.prepare(...a),batch:async statements=>{assert.equal(statements.length,2,'geometry and exact legal rights must share one D1 batch');batched++;await beforeBatch();return db.batch(statements)}};
 const handler=createOfficialOwnerRuralRightsRuntime({authorize:async()=> 'fixture-owner'}),env={XILE_DB:facade,XILE_OWNER_UID:'fixture-owner',WORLD63_RURAL_RIGHTS_MODE:mode};
 const inspect=async()=>{let r=await handler(new Request(url,{headers:{'X-Xile-Rural-Shard':'0'}}),env);return {status:r.status,result:await r.json()}};
 // A clock update and a new legal title land just before the same final
 // transaction. The latest rights must be seen, not the stale prior counts.
 beforeBatch=async()=>{await updateWorld(101);await addTitle('fixture-concurrent-title',second)};
 let x=await inspect();assert.equal(x.status,200,JSON.stringify(x.result));assert.equal(x.result.geometryVerified,1000);assert.equal(x.result.rightsSnapshotVersion,101);assert.equal(x.result.tenure['preserve-existing-title'].homes,2);assert.equal(x.result.publicCandidatesNeedingSpecificLegalApproval,998);assert.equal(x.result.actualNewAssignment+x.result.actualNewLease+x.result.actualNewTitle,0);
 // Actual designed construction site change, not a fabricated digest.
 const site=byDoor.keys().next().value;assert.ok(site);beforeBatch=async()=>updateWorld(102,{development:{[site]:{phase:'building',kind:0,until:100000,builder:'fixture'}}});x=await inspect();assert.equal(x.status,409);assert.equal(x.result.code,'current-map-changed');
 await updateWorld(103);
 // Existing real coordinate street junction changed through original works.
 const {i,j}=wards[0],key=blockKey(i,j);beforeBatch=async()=>updateWorld(104,{works:{fixture:{i,j,key,slot:4,kind:'walk',phase:'done'}}});x=await inspect();assert.equal(x.status,409);assert.equal(x.result.code,'current-map-changed');
 await updateWorld(105);
 // A stale D1 world head and a changed epoch each fail closed, even if
 // the raw physical geometry would otherwise look identical.
 beforeBatch=async()=>updateWorld(104);x=await inspect();assert.equal(x.status,409);assert.equal(x.result.code,'current-map-unverified');
 await updateWorld(106);beforeBatch=async()=>db.prepare("UPDATE society_receipts SET world_ms=12 WHERE request_id='national-initial-world.formal.v2'").run();x=await inspect();assert.equal(x.status,409);assert.equal(x.result.code,'current-map-unverified');
 assert.equal(batched,5);assert.equal((await db.prepare('SELECT count(*) n FROM society_entities').first()).n,2);assert.equal((await db.prepare('SELECT count(*) n FROM world63_residential_family_assignment_v1').first()).n,0);assert.equal((await db.prepare('SELECT count(*) n FROM world63_residential_unit_registration_v1').first()).n,0);
 console.log(JSON.stringify({actualPackedNativeD1:true,checkedRealMapAddresses:1000,ordinaryClockAdvanceAccepted:true,latestConcurrentExistingTitleProtected:2,eligibilityAfterTitle:998,actualDevelopmentChangeRejected:true,actualRoadWorkChangeRejected:true,staleHeadRejected:true,epochChangeRejected:true,atomicReadBatches:5,actualNewRightsByHandler:0,productionWrites:0}));
}finally{await mf.dispose()}
