// Source-only compatibility regression: a staged optional table must never
// suppress independently valid formal walking/household aggregates.
import test from 'node:test';
import assert from 'node:assert/strict';
import {statisticsFixture,statisticsWebFixture} from './world63-statistics-fixture.mjs';
import {readStatisticsCohort} from './world63-statistics-cohort.mjs';
import {readStatisticsEvents,readStatisticsEventGroups} from './world63-statistics-events.mjs';
import {transportDDL,transportAuthority,appendVerifiedTransport} from './world63-statistics-transport-owner.mjs';
import {readStatisticsEconomy} from './world63-statistics-economy.mjs';
import {copyFixture} from './world63-statistics-d1-fixture.mjs';

const badTransport='CREATE TABLE world63_npc_transport_steps_v1(epoch_id TEXT, epoch_at INTEGER, ordinal INTEGER)';
async function fixture(t){
 const f=await statisticsFixture();t.after(()=>f.sqlite.close());
 const {scope}=await readStatisticsCohort(f.db);
 return {...f,scope};
}
const privacy=report=>assert.doesNotMatch(JSON.stringify(report),/npc-cid-|npc-economy|road-|fixture-|house-|motion-|person-|station-/);
const count=sqlite=>sqlite.prepare('SELECT total_changes() n').get().n;
test('malformed optional transport does not hide verified formal walks, both time windows, or bakery commute',async t=>{
 const {sqlite,db,scope}=await fixture(t);
 const before=await readStatisticsEvents(db,scope);
 assert.deepEqual([before.travelled,before.moving,before.commuted,before.commuting],[2,1,1,1]);
 const day=await readStatisticsEventGroups(db,scope,'day',{offline:true,both:true});
 sqlite.exec(badTransport);sqlite.exec('PRAGMA query_only=ON');const changes=count(sqlite);
 assert.deepEqual(await readStatisticsEvents(db,scope),before);
 assert.deepEqual(await readStatisticsEventGroups(db,scope,'day',{offline:true,both:true}),day);
 assert.equal(count(sqlite),changes);privacy(before);
});
test('malformed optional bakery commute does not hide actual passenger evidence or walking',async t=>{
 const {sqlite,db,scope,get}=await fixture(t);
 sqlite.exec(transportDDL.join(';'));
 const {epochId,epochAt,worldVersion,worldMs}=scope;
 const r={source:'formal-npc-transport-v1',committed:true,receipt:'fixture-verified-passenger',mode:'bus',purpose:'personal',subject:'generated-npc',ordinal:5,
  cid:get(5).cid,generation:1,epochId,epochAt,worldVersion,worldMs,startMs:worldMs-1000,
  passengerProof:'person-fixture',motionProof:'motion-fixture',passengerVerified:true,pathVerified:true,moving:true,origin:'station-a',destination:'station-b'};
 assert.equal((await appendVerifiedTransport(db,r.receipt,{resolveCommittedLeg:async()=>r},transportAuthority)).ok,true);
 const before=await readStatisticsEvents(db,scope);
 assert.equal(before.bus,1);assert.equal(before.walked,2);assert.equal(before.travelled,3);
 sqlite.exec('ALTER TABLE world63_npc_bakery_commute_intents RENAME TO wrong_commute_fixture; CREATE TABLE world63_npc_bakery_commute_intents(epoch_id TEXT)');
 sqlite.exec('PRAGMA query_only=ON');const changes=count(sqlite);
 const after=await readStatisticsEvents(db,scope);
 assert.equal(after.bus,1);assert.equal(after.walked,2);assert.equal(after.travelled,3);assert.equal(after.moving,before.moving);
 assert.equal(count(sqlite),changes);privacy(after);
});
test('malformed optional housing survey keeps registration separate and physical vacancy unknown',async t=>{
 const f=await statisticsWebFixture();t.after(()=>f.sqlite.close());const scope={...f.scope,tick:12};
 const before=await readStatisticsEconomy(f.db,scope);assert.equal(before.ok,true,before.reason);
 assert.equal(before.observed.survey.value,null);
 f.sqlite.exec('CREATE TABLE world63_statistics_housing_survey_v1(epoch_id TEXT,home_id TEXT)');
 f.sqlite.exec('PRAGMA query_only=ON');const changes=count(f.sqlite);
 const after=await readStatisticsEconomy(f.db,scope);assert.equal(after.ok,true,after.reason);
 assert.deepEqual(after.observed.residence,before.observed.residence);
 assert.equal(after.observed.survey.value,null);assert.equal(after.observed.survey.surveyed,null);
 assert.equal(after.observed.survey.vacant,null);assert.equal(count(f.sqlite),changes);privacy(after.observed);
});
test('native Workerd/D1 rejects incomplete optional transport while preserving canonical counts',async t=>{
 const f=await fixture(t);const before=await readStatisticsEvents(f.db,f.scope);f.sqlite.exec(badTransport);
 const {Miniflare,convertV4MiniflareOptions}=await import(process.env.MINIFLARE_PACKAGE??'miniflare');
 const options={host:'127.0.0.1',port:0,telemetry:{enabled:false},modules:true,compatibilityDate:'2025-04-01',
  script:'export default {fetch(){return new Response(null)}}',d1Databases:{DB:crypto.randomUUID()},d1Persist:false};
 const mf=new Miniflare(convertV4MiniflareOptions?.(options)??options);t.after(()=>mf.dispose());
 const d1=await mf.getD1Database('DB');await copyFixture(f.sqlite,d1);
 const after=await readStatisticsEvents(d1,f.scope);
 assert.deepEqual(after,before);privacy(after);
});
