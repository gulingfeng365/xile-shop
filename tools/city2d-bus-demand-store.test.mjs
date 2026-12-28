import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {installDemandStore,recordDemand,isolatedBusDemandScope} from '../development/society/world63-bus-demand-store.mjs';

const silver='silver-bus:01',federal='federal-avenue-bus:01';
function fixture(routeKey=silver,serviceId='bus1',worldEpoch='x'){
 const worldMs=5000,operatorId='transit',currency='federal-coins',amount=2,approvalDigest='e'.repeat(64);
 const point={serviceId,worldEpoch,worldMs,routeKey};
 const scope={serviceId,routeKey,worldEpoch,operatorId,vehicleId:'coach',from:'A',to:'B',
  topologyVersion:'v1',arrivalPhase:15000,decisionWorldMs:worldMs};
 const service={...scope,status:'operating',doors:true,openedWorldMs:4100,departWorldMs:6000};
 const route={route:routeKey,routeRevision:'v1',worldEpoch,worldMs,
  source:routeKey===silver?'silver-reviewed-timetable-v1':'federal-reviewed-timetable-v1'};
 const operator={source:'approved-world63-transit-operator-v1',operatorId,worldEpoch,
  revenueLedgerId:'account',operatorAuthorizationId:'authority',authorizationDigest:'a'.repeat(64)};
 const decision={...operator,source:'verified-world63-fare-decision-v1',route:routeKey,routeRevision:'v1',
  decisionId:'review',operatorAuthorizationDigest:operator.authorizationDigest,approvalDigest,
  tariffId:'A',tariffRevision:'rev',effectiveMs:4000,endsMs:8000,amount,currency};
 const rates=[{worldEpoch,routeKey,operatorId,amount,currency,approvalDigest,tariffId:'A',state:'approved',
  fareVersion:'rev',approvalId:'review',receivableRef:'account',validFromWorldMs:4000,validUntilWorldMs:8000}];
 const receivable={state:'active',kind:'operator-receivable',ref:'account',currency,operatorId,worldEpoch};
 const rows=['npc-ride-coach-15000','n2'].map(actorId=>({intentKey:actorId,actorId,waitMs:500,
  expectedFare:1,expectedWaitMs:1000,repeatLimit:2,organiseAfterMs:3000,maxFare:1,
  maxWaitMs:2000,willComplain:true,willOrganise:true}));
 const cohort={scope,asOfWorldMs:4000,cohortVersion:'v',rows};
 const conditions={...scope,extraWaitMs:0,missedRuns:2,incidentId:'cancel',unresolvedSinceWorldMs:1000,assemblyMinimum:2};
 return {point,service,route,operator,decision,rates,receivable,cohort,conditions,revision:'s1'};
}
function setup(t,path=':memory:'){
 const db=new DatabaseSync(path);
 t.after(()=>db.close());
 installDemandStore(db,isolatedBusDemandScope);
 db.exec("CREATE TABLE version(rev TEXT); INSERT INTO version VALUES('s1')");
 return db;
}
const current=db=>db.prepare('SELECT rev FROM version').get().rev;
const save=(db,s=fixture())=>recordDemand(db,s.point,()=>s,current,isolatedBusDemandScope);
const counts=db=>['runs','complaints','gatherings'].map(table=>db.prepare('SELECT COUNT(*) n FROM bus_demand_'+table).get().n);
test('one complaint per incident and actor; independent routes, worlds and later services',async t=>{
 const db=setup(t);
 const first=await save(db);
 assert.equal(first.ok,true);assert.equal(first.visual.decision,'leave');
 assert.equal(first.newComplaints,2);assert.equal(first.newGatherings,1);
 assert.equal((await save(db)).replay,true);
 assert.equal((await save(db,fixture(silver,'bus2'))).newComplaints,0);
 assert.equal((await save(db,fixture(federal))).newComplaints,2);
 assert.equal((await save(db,fixture(silver,'bus1','other'))).newComplaints,2);
 assert.deepEqual(counts(db),[4,6,3]);
 const changed=fixture();changed.cohort.rows[0].maxFare=10;
 assert.equal((await save(db,changed)).code,'conflicting-run');
 assert.deepEqual(counts(db),[4,6,3]);
});
test('no default fare, unsupported lines, spoofed or expired approvals, wrong payee and cross-line leaks',async t=>{
 const db=setup(t);
 for(const mutate of [s=>s.rates=[],s=>s.rates.push(s.rates[0]),s=>s.rates[0].amount=25,
  s=>s.receivable.state='frozen',s=>s.decision.route=federal,s=>s.decision.endsMs=5000,
  s=>s.decision.operatorAuthorizationDigest='d'.repeat(64),s=>s.rates[0].approvalDigest='c'.repeat(64),
  s=>s.route.routeRevision='new',s=>s.operator.worldEpoch='y',s=>s.route.source='federal-reviewed-timetable-v1',
  s=>s.rates[0].routeKey=federal,s=>s.service.doors=false,s=>s.point.routeKey='retired-four-stops']){
  const q=fixture();mutate(q);assert.equal((await save(db,q)).ok,false,mutate.toString());
 }
 assert.deepEqual(counts(db),[0,0,0]);
});
test('failure after complaints and stale snapshot both roll back; retry is idempotent',async t=>{
 const db=setup(t);
 db.exec("CREATE TRIGGER reject BEFORE INSERT ON bus_demand_gatherings BEGIN SELECT RAISE(ABORT,'test'); END");
 assert.equal((await save(db)).code,'demand-write-failed');assert.deepEqual(counts(db),[0,0,0]);
 db.exec("DROP TRIGGER reject;UPDATE version SET rev='s2'");
 assert.equal((await save(db)).code,'snapshot-changed');assert.deepEqual(counts(db),[0,0,0]);
 const valid=fixture();valid.revision='s2';
 assert.equal((await save(db,valid)).newComplaints,2);
 assert.equal((await save(db,valid)).replay,true);assert.deepEqual(counts(db),[1,2,1]);
});
test('two persistent connections, writer contention, restart and lost response retries',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'demand-')),path=join(dir,'state.db');
 const a=new DatabaseSync(path);a.exec('PRAGMA journal_mode=WAL');a.close();
 const b=new DatabaseSync(path),c=new DatabaseSync(path);
 installDemandStore(b,isolatedBusDemandScope);
 b.exec("CREATE TABLE version(rev TEXT); INSERT INTO version VALUES('s1')");
 t.after(()=>{b.close();c.close();rmSync(dir,{recursive:true,force:true})});
 b.exec('BEGIN IMMEDIATE');
 try{assert.equal((await save(c)).code,'store-busy')}finally{b.exec('ROLLBACK')}
 const results=await Promise.all(Array.from({length:12},(_,i)=>save(i%2?b:c)));
 assert.equal(results.filter(r=>r.replay===false).length,1);
 assert.equal(results.filter(r=>r.replay===true).length,11);
 const reopened=new DatabaseSync(path);
 try{assert.equal((await save(reopened)).replay,true);assert.deepEqual(counts(reopened),[1,2,1])}
 finally{reopened.close()}
});

test('no caller capability or mixed formal tables can install or write demand',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 assert.throws(()=>installDemandStore(db),/isolated/);
 db.exec('CREATE TABLE SOCIETY_WORLD(v INTEGER)');
 assert.throws(()=>installDemandStore(db,isolatedBusDemandScope),/isolated/);
 assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name LIKE 'bus_demand_%'").get().n,0);
 const clean=setup(t);
 const s=fixture();
 assert.equal((await recordDemand(clean,s.point,()=>s,current)).code,'isolated-store-required');
 clean.exec('CREATE TABLE BANK_ACCOUNTS(x INTEGER)');
 assert.equal((await save(clean)).code,'isolated-store-required');assert.deepEqual(counts(clean),[0,0,0]);
});
test('a formally shaped DB injected after snapshot rejects before writes',async t=>{
 const db=setup(t),s=fixture();
 const r=await recordDemand(db,s.point,()=>{db.exec('CREATE TABLE society_receipts(x INTEGER)');return s},current,isolatedBusDemandScope);
 assert.equal(r.code,'snapshot-changed');assert.deepEqual(counts(db),[0,0,0]);
});

test('malformed or async database binding cannot be treated as isolated SQLite',async()=>{assert.equal((await recordDemand({prepare(){throw Error('wrong binding')}},fixture().point,()=>fixture(),()=> 's1',isolatedBusDemandScope)).code,'isolated-store-required')});
