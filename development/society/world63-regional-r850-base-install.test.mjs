import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {regionalBaseReview,regionalFamilyPrerequisites,prepareRegionalBaseInstall,verifyRegionalBaseInstallation} from './world63-regional-r850-base-install.mjs';
const fx=JSON.parse(readFileSync(new URL('./fixtures/world63-regional-r850-native-schema.json',import.meta.url),'utf8')),core=readFileSync(new URL('./world63-regional-collision-coordinator-candidate.sql',import.meta.url),'utf8'),parked=readFileSync(new URL('./world63-regional-parked-fence-candidate.sql',import.meta.url),'utf8');
const epoch='national-initial-world.formal.v1',at=1000,uid='fixture-regional-player',cid='fixture-regional-cid',topology='a'.repeat(64),nextTopo='b'.repeat(64),h='c'.repeat(64);
const person={cid,generation:1,caravan:{model:1,vehicleInstanceId:'fixture-car',vehicleParking:{status:'parked',pose:{x:1000,y:1000}}}};
function setup(){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 for(const type of ['table','index','trigger'])for(const row of fx.rows.filter(x=>x.type===type))db.exec(row.sql);
 db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(uid,uid,'fixture-salt','fixture-hash',0,'2000-01-01');
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch,'initial-national-world',0,1,at);
 db.prepare('INSERT INTO society_world VALUES(?,?,?)').run(1,1,JSON.stringify({format:2,now:at,tick:0}));
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,1,JSON.stringify(person));
 db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run(uid,'fixture-alias','street',1000,1000,0,1000);
 db.prepare('INSERT INTO society_outfits VALUES(?,?)').run(uid,JSON.stringify({registeredMotion:{pose:{x:1000,y:1000}}}));
 db.prepare('INSERT INTO world63_formal_motion_static_revision_v1 VALUES(?,?,?,?,?,?,?,?,?,?)').run(epoch,at,1,'d'.repeat(64),topology,nextTopo,'e'.repeat(64),null,null,'[]');
 const receipt=({request='fixture-anchor',seq=-1,kind='approved-test-anchor',world=at,real=1000,x0=1000,y0=1000,x=x0,y=y0,source='fixture-approved-anchor',top=topology,personCid=cid,generation=1}={})=>db.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epoch,at,'player',uid,personCid,generation,request,seq,kind,1,world,real,top,x0,y0,x,y,source,h);
 receipt();
 const d1={prepare(q){return {all:async()=>({results:db.prepare(q).all()}),bind(...a){return {all:async()=>({results:db.prepare(q).all(...a)})}}}}};
 function apply(plan){db.exec('BEGIN IMMEDIATE');try{for(const [q,...a]of plan.statements)db.prepare(q).run(...a);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}
 const regionNames=()=>db.prepare("SELECT name FROM sqlite_schema WHERE name GLOB 'world63_region_*' ORDER BY name").all().map(x=>x.name);
 const old=()=>JSON.stringify({schema:db.prepare("SELECT type,name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT GLOB 'world63_region_*' ORDER BY name").all(),
  rows:Object.fromEntries(['users','society_world','society_receipts','society_entities','society_presence','society_outfits','world63_formal_motion_receipts','world63_formal_motion_heads','world63_formal_motion_static_revision_v1','world63_formal_motion_static_reanchor_intent_v1','bank_accounts'].map(t=>[t,db.prepare('SELECT * FROM '+t).all()]))});
 const water=(category,cell='100')=>db.prepare('INSERT INTO world63_region_source_watermark_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epoch,at,cell,category,'fixture-owner',1,'fixture-source-'+category,h,1,0,2000,0,2000,0,topology,1,at,1,1000,2000,1000,2000);
 return {db,d1,receipt,apply,regionNames,old,water};
}
const plan=async w=>prepareRegionalBaseInstall(w.d1,core,parked,regionalBaseReview);
test('exact existing R850 guard/rows unchanged by dormant original 43 objects; family ten names present',async()=>{
 const w=setup();try{
 const before=w.old(),p=await plan(w);assert.equal(p.ok,true);assert.equal(p.expected.objects,43);assert.equal(p.activeCoverage,false);assert.equal(p.activationAuthorized,false);assert.deepEqual(p.missingTransit,['world63_bus_motion','world63_bus_vehicle_frames']);assert.equal(p.writes,0);assert.equal(w.old(),before);assert.equal(w.regionNames().length,0);
 w.apply(p);assert.equal(w.old(),before);const names=w.regionNames();assert.equal(names.length,43);assert.ok(regionalFamilyPrerequisites.every(n=>names.includes(n)));assert.equal(await verifyRegionalBaseInstallation(w.d1,core,parked,p.expected,regionalBaseReview),true);assert.equal((await plan(w)).code,'regional-already-present');
 for(const t of ['world63_region_frame_event_v1','world63_region_lease_v1','world63_region_source_watermark_v1'])assert.equal(w.db.prepare('SELECT count(*) n FROM '+t).get().n,0);
 }finally{w.db.close()}
});
test('dormant region DDL preserves actual current player direction-intent hold/walk and static stale/old CID denial',async()=>{
 const w=setup();try{
 const p=await plan(w);w.apply(p);
 const source='direction-intent-v1:east:1000:2000:800:50';
 w.receipt({request:'direction-atomic-hold:fixture',seq:0,kind:'hold',world:2000,real:2000,source});
 w.receipt({request:'fixture-direction-walk',seq:1,kind:'walk',world:2000,real:2000,x:1040,source});
 let hd=w.db.prepare('SELECT seq,x,y,last_request FROM world63_formal_motion_heads WHERE subject_key=?').get(uid);
 assert.equal(hd.seq,2);assert.equal(hd.x,1040);assert.equal(hd.last_request,'fixture-direction-walk');
 assert.throws(()=>w.receipt({request:'fixture-stale-static',seq:2,kind:'hold',world:2100,real:2100,x0:1040,top:nextTopo}),/static motion topology stale/);
 assert.throws(()=>w.receipt({request:'fixture-wrong-cid',seq:2,kind:'hold',world:2100,real:2100,x0:1040,personCid:'other-fixture-cid'}),/stale formal motion authority/);
 assert.throws(()=>w.db.prepare("UPDATE world63_formal_motion_heads SET x=x+1 WHERE subject_key=?").run(uid),/motion head update without receipt/);
 assert.equal(w.db.prepare("SELECT count(*) n FROM world63_formal_motion_receipts").get().n,3);
 assert.equal(await verifyRegionalBaseInstallation(w.d1,core,parked,p.expected,regionalBaseReview),true);
 }finally{w.db.close()}
});
test('changed original guard or concurrent partial schema aborts atomic plan; no old rows erased',async()=>{
 for(const mode of ['changed-guard','partial']){
 const w=setup();try{const p=await plan(w);if(mode==='changed-guard'){const r=fx.rows.find(x=>x.name==='world63_formal_motion_guard');w.db.exec('DROP TRIGGER '+r.name);w.db.exec(r.sql.replace('stale formal motion authority','fixture changed guard'))}else w.db.exec('CREATE TABLE world63_region_partial_fixture(id INTEGER)');
 const before=w.old(),names=w.regionNames();assert.throws(()=>w.apply(p),/CHECK constraint failed/);assert.deepEqual(w.regionNames(),names);assert.equal(w.old(),before);
 assert.equal((await plan(w)).code,mode==='changed-guard'?'original-motion-version':'regional-already-present');
 }finally{w.db.close()}}
});
test('existing motion and parked title mutations invalidate only prospective source proofs; no source coverage forged',async()=>{
 const w=setup();try{const p=await plan(w);w.apply(p);
 w.water('formal-motion');w.water('registered-parked');
 w.receipt({request:'fixture-new-motion',seq:0,kind:'hold',world:2000,real:1500});
 assert.equal(w.db.prepare("SELECT valid FROM world63_region_source_watermark_v1 WHERE category='formal-motion'").get().valid,0);
 assert.equal(w.db.prepare("SELECT valid FROM world63_region_source_watermark_v1 WHERE category='registered-parked'").get().valid,1);
 w.db.prepare("UPDATE society_entities SET body=json_set(body,'$.caravan.vehicleParking.pose.x',?) WHERE kind='people' AND entity_id=?").run(1001,uid);
 assert.equal(w.db.prepare("SELECT valid FROM world63_region_source_watermark_v1 WHERE category='registered-parked'").get().valid,0);
 assert.equal(w.db.prepare('SELECT count(*) n FROM world63_region_frame_event_v1').get().n,0);assert.equal(w.db.prepare('SELECT count(*) n FROM world63_region_lease_v1').get().n,0);
 assert.equal(await prepareRegionalBaseInstall(w.d1,core+' ',parked,regionalBaseReview).then(r=>r.code),'source-version');
 }finally{w.db.close()}
});
