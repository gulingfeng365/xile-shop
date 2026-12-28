// Run from repository root: node development/society/residential-registration/evidence/owner-bridge-clock-retry-workerd.test.cjs
// Real Miniflare/Workerd D1 statements; synthetic identities and strict clock reader.
// This exercises the exact packed helper, not the production C38 origin service.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{Miniflare}=require('miniflare');
const patch=JSON.parse(fs.readFileSync(path.join(__dirname,'owner-bridge-clock-retry-exact.json'),'utf8'));
const helper=patch.splices[0].replacement.slice(0,-patch.splices[0].anchor.length);
const create=new Function(helper+';return createInitialHousingClockResilientBridge')();
const schema=[
"CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)",
"CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)",
"CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT,epoch_id TEXT,epoch_at INTEGER,range_plan_hash TEXT)",
"CREATE TABLE society_pop_generated_policy(epoch_id TEXT,epoch_at INTEGER,plan_hash TEXT,approval_id TEXT,world_version INTEGER)",
"CREATE TABLE society_pop_append_tranche_activations(epoch_id TEXT,epoch_at INTEGER,world_version INTEGER,activation_id TEXT,tranche_id TEXT,approval_id TEXT)",
"CREATE TABLE society_pop_append_tranche_scope(tranche_id TEXT,old_range_plan_hash TEXT)",
"CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT)",
"CREATE TABLE society_pop_append_tranche_revocations(approval_id TEXT)",
"CREATE TABLE fixture_household(ordinal INTEGER PRIMARY KEY,revision INTEGER,home TEXT,household TEXT)",
"INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,11)",
"INSERT INTO society_world VALUES(1,100,'{\"format\":2,\"now\":1000}')",
"INSERT INTO world63_c38_allocation_manifest VALUES('manifest','national-initial-world.formal.v2',11,'oldplan')",
"INSERT INTO society_pop_generated_policy VALUES('national-initial-world.formal.v2',11,'oldplan','firstapproval',2)",
"INSERT INTO society_pop_append_tranche_activations VALUES('national-initial-world.formal.v2',11,10,'act','tranche','appendapproval')",
"INSERT INTO society_pop_append_tranche_scope VALUES('tranche','oldplan')",
"INSERT INTO fixture_household VALUES(101,3,NULL,'already-established-fixture')"
];
(async()=>{const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("ok")}}',d1Databases:['DB']});
try{const db=await mf.getD1Database('DB');await db.batch(schema.map(s=>db.prepare(s)));const scope={manifestId:'manifest',epochId:'national-initial-world.formal.v2',epochAt:11},auth=Symbol('exact-bridge-owner');
const cases=[['baseline-materialized',101,false,'normal',1,true],['baseline-unmaterialized',102,false,'normal',1,true],['old-reader-race',101,false,'tick',1,false],['new-reader-materialized',101,true,'tick',2,true],['new-reader-unmaterialized',102,true,'tick',2,true],['same-world-denial',101,true,'deny',1,false],['revoked-append',101,true,'revoke',1,false],['revoked-manifest',101,true,'manifest-revoke',1,false],['changed-approval',101,true,'scope',1,false],['persistent-race',101,true,'always-tick',2,false],['wrong-authority',101,true,'wrong-auth',1,false]];
const output=[];for(const [label,ordinal,patched,mode,expectedCalls,expected] of cases){
await db.batch([db.prepare("UPDATE society_world SET version=100 WHERE singleton=1"),db.prepare("DELETE FROM world63_c38_allocation_revocations"),db.prepare("DELETE FROM society_pop_append_tranche_revocations"),db.prepare("UPDATE society_pop_append_tranche_activations SET approval_id='appendapproval'")]);
let calls=0;const q=Object.freeze({formalOrdinal:ordinal});
const bridge={async lookup(query,authority){assert.equal(query,q);calls++;if(authority!==auth||mode==='wrong-auth')return null;
const before=await db.prepare("SELECT version FROM society_world WHERE singleton=1").first();
if(mode==='deny')return null;
if((calls===1&&['tick','revoke','manifest-revoke','scope'].includes(mode))||mode==='always-tick')await db.prepare("UPDATE society_world SET version=version+1 WHERE singleton=1").run();
if(calls===1&&mode==='revoke')await db.prepare("INSERT INTO society_pop_append_tranche_revocations VALUES('appendapproval')").run();
if(calls===1&&mode==='manifest-revoke')await db.prepare("INSERT INTO world63_c38_allocation_revocations VALUES('manifest')").run();
if(calls===1&&mode==='scope')await db.prepare("UPDATE society_pop_append_tranche_activations SET approval_id='newapproval'").run();
const after=await db.prepare("SELECT version FROM society_world WHERE singleton=1").first();if(before.version!==after.version)return null;
const row=await db.prepare("SELECT revision,household,home FROM fixture_household WHERE ordinal=?").bind(query.formalOrdinal).first();return {admitted:true,materialized:!!row,revision:row?.revision??null,household:row?.household??null,home:row?.home??null}}};
const result=await (patched?create(db,bridge,scope):bridge).lookup(q,mode==='wrong-auth'?Symbol():auth);
assert.equal(calls,expectedCalls,label);assert.equal(!!result,expected,label);if(result){assert.equal(result.materialized,ordinal===101);assert.equal(result.revision,ordinal===101?3:null);assert.equal(result.home,null)}output.push({label,calls,ok:!!result,materialized:result?.materialized??null});
}
// Existing transaction still needs the current world CAS. A stale write does not take place.
const before=await db.prepare("SELECT version FROM society_world WHERE singleton=1").first();await db.prepare("UPDATE society_world SET version=version+1 WHERE singleton=1").run();
const stale=await db.prepare("UPDATE fixture_household SET home='never' WHERE ordinal=101 AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)").bind(before.version).run();assert.equal(stale.meta.changes,0);
assert.deepEqual(await db.prepare("SELECT revision,household,home FROM fixture_household WHERE ordinal=101").first(),{revision:3,household:'already-established-fixture',home:null});
console.log(JSON.stringify({nativeWorkerd:true,tests:output,staleCASRejected:true,productionWrites:0},null,2));
}finally{await mf.dispose()}})().catch(e=>{console.error(e);process.exitCode=1});
