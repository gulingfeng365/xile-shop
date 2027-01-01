import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {sandbox} from './preview.mjs';
import {localFamily,testMembers} from './world63-family-mobility-fixture.mjs';
import {drivingScene,start,world} from './world63-family-mobility-driving-fixture.mjs';
import {readFamily} from './world63-family-mobility-roster.mjs';
import {familyDriveAuthority,recordFamilyMotion} from './world63-family-mobility-driving.mjs';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {licensedAssignment,familyRightsSchema,recordFamilyRight,readFamilyLicence,readFamilyParking,verifiedVacancy,
 familyParkingOffice as parking,familyLicenceOffice as driver,familyTitleOffice as title} from './world63-family-mobility-rights.mjs';

function fixture(t){
 const e=sandbox();t.after(()=>e.db.close());
 for(const sql of familyRightsSchema)e.db.exec(sql);
 return e;
}
function issue(m,q,extra={}){
 return {ordinal:m.ordinal,cid:m.cid,generation:m.generation,evidence:crypto.randomUUID(),
  prior:null,verified:true,op:'issue',until:q.worldMs+7200000,...extra};
}
const park={pose:start,city:0,model:1,monthlyCost:40};
const bay=legalRegisteredPark(world,park,start).key;
async function checks(db,q){
 const [a,b]=(await readFamily(db,q)).members;
 const assignment=licensedAssignment(async()=>({verified:true,driverOrdinal:a.ordinal,manifestId:q.manifestId,
  licence:{valid:true,until:Infinity}}));
 const selected=async()=>(await assignment({XILE_DB:db},q)).licence;
 assert.equal(await selected(),null);
 const permit=issue(a,q,park);
 assert.equal(await readFamilyLicence(db,q,a),null);
 await assert.rejects(recordFamilyRight(db,q,permit));
 await assert.rejects(recordFamilyRight(db,q,{...permit,city:2},parking));
 await assert.rejects(recordFamilyRight(db,q,{...permit,pose:{x:0,y:0,angle:0}},parking));
 const grant=issue(a,q);
 const results=await Promise.all([0,1].map(()=>recordFamilyRight(db,q,grant,driver)));
 assert.equal(results.filter(r=>!r.replayed).length,1);
 assert.equal((await selected()).evidence,grant.evidence);
 assert.equal(await readFamilyLicence(db,q,b),null);
 await assert.rejects(recordFamilyRight(db,q,issue(b,q,{evidence:grant.evidence}),driver));
 const race=await Promise.allSettled([permit,issue(b,q,park)].map(r=>recordFamilyRight(db,q,r,parking)));
 assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
 const right=await readFamilyParking(db,q,bay,1);
 const member=right.ref===permit.evidence?a:b;
 assert.equal(right.monthlyCost,40);
 assert.equal(await readFamilyParking(db,{...q,city:2},bay,1),null);
 assert.equal(await readFamilyParking(db,{...q,householdId:'wrong'},bay,1),null);
 await assert.rejects(recordFamilyRight(db,q,issue(member===a?b:a,q,{...park,prior:right.ref}),parking));
 await recordFamilyRight(db,q,issue(member,q,{op:'revoke',prior:right.ref}),parking);
 assert.equal(await readFamilyParking(db,q,bay,1),null);
 const revoke=issue(a,q,{op:'revoke',prior:grant.evidence});
 await recordFamilyRight(db,q,revoke,driver);
 assert.equal(await readFamilyLicence(db,q,a),null);
 await assert.rejects(recordFamilyRight(db,q,issue(a,q,{prior:grant.evidence}),driver));
 await recordFamilyRight(db,q,issue(a,q,{prior:revoke.evidence}),driver);
 assert.ok(await readFamilyLicence(db,q,a));
 await assert.rejects(async()=>db.prepare('DELETE FROM world63_family_vehicle_rights_v1').run());
}
test('issuing authorities, exclusive marked space, expiry, renewal, replay and revocation',async t=>{
 const e=fixture(t),s=await localFamily(e);
 await checks(e.XILE_DB,{...s.head(),map:world,city:0});
 const q=s.head(),[a]=(await readFamily(e.XILE_DB,q)).members;
 e.db.prepare("UPDATE society_world SET body=json_set(body,'$.now',?)").run(q.worldMs+7200000);
 assert.equal(await readFamilyLicence(e.XILE_DB,{...q,worldMs:q.worldMs+7200000},a),null);
});
test('no licence for a minor, stale civil read or another generation. Absence requires an exact holder revision',async t=>{
 const e=fixture(t),db=e.XILE_DB,s=await localFamily(e,{members:[testMembers[0],{...testMembers[1],age:16}]});
 const q=s.head(),[a,b]=(await readFamily(db,q)).members;
 await assert.rejects(recordFamilyRight(db,q,issue(b,q),driver));
 await assert.rejects(recordFamilyRight(db,q,issue(a,q,{generation:2}),driver));
 await recordFamilyRight(db,q,issue(a,q),driver);
 const current=e.db.prepare("SELECT revision FROM society_entities WHERE kind='people' AND entity_id=?").get(s.ids[0]);
 const vacancy=issue(a,q,{holderRevision:current.revision});
 await assert.rejects(recordFamilyRight(db,q,vacancy,title));
 e.db.prepare("UPDATE society_entities SET body=json_remove(body,'$.caravan') WHERE kind='people' AND entity_id=?").run(s.ids[0]);
 await recordFamilyRight(db,q,vacancy,title);
 assert.equal(await verifiedVacancy(db,q,a,current.revision),vacancy.evidence);
 assert.equal(await verifiedVacancy(db,q,a,3),null);
 await s.event(a,'household',{householdId:'new'});
 assert.equal(await readFamilyLicence(db,q,a),null);
 assert.equal(await verifiedVacancy(db,{...q,householdId:'new'},a,2),null);
});
test('same-head revocation between authorisation and posting stops a real shared pickup and motion CAS',async t=>{
 const e=fixture(t),db=e.XILE_DB,s=await drivingScene(e);
 const m=(await readFamily(db,s.head())).members[1];
 const first=issue(m,s.head());
 await recordFamilyRight(db,s.head(),first,driver);
 const overrides=async()=>({licence:await readFamilyLicence(db,s.head(),m)});
 const revoked=issue(m,s.head(),{prior:first.evidence,op:'revoke'});
 const other={XILE_DB:{prepare:sql=>db.prepare(sql),async batch(rows){
  await recordFamilyRight(db,s.head(),revoked,driver);return db.batch(rows);
 }}};
 await assert.rejects(s.command('grant',1,undefined,other,await overrides()));
 assert.equal(e.db.prepare('SELECT count(*) n FROM world63_family_vehicle_keys_v1').get().n,0);
 const next=issue(m,s.head(),{prior:revoked.evidence});
 await recordFamilyRight(db,s.head(),next,driver);
 const post=async op=>s.command(op,1,undefined,e,await overrides());
 await post('grant');
 await s.anchor(1);await post('preparePickup');
 await s.drive(start);await post('depart');
 await s.drive(start);
 const frame={...s.frame(),...await overrides()};
 await recordFamilyRight(db,s.head(),issue(m,s.head(),{op:'revoke',prior:next.evidence}),driver);
 await assert.rejects(recordFamilyMotion(db,frame,0,familyDriveAuthority));
 assert.equal(e.db.prepare('SELECT seq FROM world63_family_vehicle_live_v1').get().seq,0);
});
if(process.env.MINIFLARE_MODULE)test('Workerd D1 runs original membership, rights and conflicting issuances',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE).href);
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',
  d1Persist:false,d1Databases:{DB:'rights-test'}});
 t.after(()=>mf.dispose());
 const e=fixture(t),s=await localFamily(e),db=await mf.getD1Database('DB');
 await initializeFamilyD1(db,e);
 const q=s.head();
 await checks(db,{...q,map:world,city:0});
 const [a]=(await readFamily(db,q)).members;
 const row=await db.prepare("UPDATE society_entities SET body=json_remove(body,'$.caravan') WHERE kind='people' AND entity_id=? RETURNING revision").bind(a.sourceKey).first();
 const decision=issue(a,q,{holderRevision:row.revision});
 await recordFamilyRight(db,q,decision,title);
 assert.equal(await verifiedVacancy(db,q,a,row.revision),decision.evidence);
});
