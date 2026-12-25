import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {wards} from '../../site/city2d-atlas.js';
import {identity} from '../../site/city2d-routine.js';
import {byCity} from '../../site/city2d-employment.js';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';

const pilotId='trial-city2',epoch='synthetic.pop.city2.v1',scope={pilotId,epoch};
const schema=readFileSync(new URL('./world63-occupation-pilot-identity-d1.sql',import.meta.url),'utf8');
function fixture(t,{mark=true}={}){
 const d=new DatabaseSync(':memory:');t.after(()=>d.close());
 d.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL CHECK(mode='isolated-nonplayer-v1'));`);
 if(mark)d.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(pilotId,epoch,'isolated-nonplayer-v1');
 d.exec(schema);
 // Canary for unrelated tables. Adapter has no path to these rows.
 d.exec("CREATE TABLE outside_module_canary(kind TEXT,id TEXT,body TEXT);INSERT INTO outside_module_canary VALUES('people','uid-real','live-canary')");
 let failBatch=false,beforeBatch=null,batches=0;
 function bound(sql,args){
  const bindings=Object.fromEntries(args.map((x,i)=>[String(i+1),x]));
  return {sql,args,async all(){return {success:true,results:d.prepare(sql).all(bindings)}},
   async run(){const r=d.prepare(sql).run(bindings);return {success:true,meta:{changes:Number(r.changes)}}}};
 }
 const db={prepare(sql){return {bind(...args){return bound(sql,args)}}},async batch(stmts){
  if(beforeBatch){const f=beforeBatch;beforeBatch=null;f(d)}
  batches++;d.exec('BEGIN IMMEDIATE');try{
   const res=[];for(const s of stmts){res.push(await s.run());if(failBatch){failBatch=false;throw new Error('simulated receipt failure')}}
   d.exec('COMMIT');return res
  }catch(e){d.exec('ROLLBACK');throw e}
 }};
 const count=table=>d.prepare('SELECT count(*) n FROM '+table).get().n;
 return {d,db,count,setFailBatch:()=>failBatch=true,setBeforeBatch:f=>beforeBatch=f,batches:()=>batches};
}
const city=2,a=wards.find(a=>a.city===city&&a.n===0);
function proof(slot=0,overrides={}){
 const localId='local-'+a.i+'-'+a.j+'-'+slot,home=readLocalResidentEvidence({city,localId});
 assert.equal(home.ok,true,JSON.stringify(home));
 return {source:'synthetic-independent-civil-register',localId,proofId:'civil.synthetic.'+slot,proofRevision:1,
  actorIndex:4000+slot,generation:2,city,districtId:byCity[city][0].id,homePlotId:home.home.plotId,
  originDistrictId:byCity[1][0].id,age:31,education:12,experience:5,minWage:42,certificates:['职业测试证'],
  preferences:[0,9,1,2,3,4,5,6,7,8,9,10],employmentStatus:'unemployed',...overrides};
}
const register=(f,p=proof(),auth=approvedPilotIdentityBootstrap)=>registerApprovedPilotLocalProof(f.db,scope,p,auth);
const args=(p,requestId='req.one',overrides={})=>({...scope,localId:p.localId,proofId:p.proofId,proofRevision:p.proofRevision,expectedRevision:0,requestId,...overrides});
const activate=(f,p,req='req.one',overrides={})=>activatePilotLocalIdentity(f.db,args(p,req,overrides));
const read=(f,p)=>readPilotLocalIdentity(f.db,{...scope,localId:p.localId});
test('exact shared meta, independent approved proof, atomic activation and stable retry through the actual D1 API shape',async t=>{
 const f=fixture(t),p=proof();
 assert.equal((await register(f,p,null)).code,'bootstrap-not-authorized');
 assert.equal((await read(f,p)).code,'identity-unavailable');
 assert.equal((await activate(f,p)).code,'proof-unavailable-or-stale');
 const seeded=await register(f,p);assert.equal(seeded.ok,true);assert.equal(seeded.replay,false);
 assert.equal((await register(f,p)).replay,true);
 assert.equal((await activate(f,p,'req.one',{proofRevision:2})).code,'proof-unavailable-or-stale');
 const r=await activate(f,p);assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.replay,false);
 const q=r.record;assert.equal(q.localId,p.localId);assert.equal(q.id,p.localId);assert.equal(q.actorIndex,p.actorIndex);
 assert.equal(q.cid,'npc-pilot:'+pilotId+':'+epoch+':'+p.localId+':g2');
 assert.equal(q.generation,2);assert.equal(q.identityRevision,1);assert.equal(q.revision,1);
 assert.equal(q.city,city);assert.equal(q.districtId,p.districtId);assert.equal(q.originDistrictId,p.originDistrictId);
 assert.equal(q.homePlotId,p.homePlotId);assert.equal(q.age,31);assert.equal(q.minWage,42);assert.deepEqual(q.certificates,p.certificates);
 assert.deepEqual(q.preferences,p.preferences);assert.equal(q.employmentStatus,'unemployed');
 assert.equal(q.formal,false);assert.equal(q.synthetic,true);assert.equal(q.assignmentVerified,false);
 assert.equal(q.addedPopulation,0);assert.equal(q.dispatchEligible,false);assert.equal(q.worldVersion,undefined);
 assert.deepEqual(await read(f,p),q);assert.deepEqual((await activate(f,p)).record,q);
 assert.equal((await activate(f,p)).replay,true);assert.equal(f.batches(),1);
 assert.equal(f.count('pop_pilot_identity_proofs'),1);assert.equal(f.count('pop_pilot_identity_records'),1);assert.equal(f.count('pop_pilot_identity_receipts'),1);
 const v=f.d.prepare('SELECT * FROM pop_pilot_identity_employable WHERE pilot_id=? AND epoch=? AND local_id=? AND cid=? AND generation=? AND revision=?')
 .get(pilotId,epoch,p.localId,q.cid,2,1);
 assert.equal(v.actor_index,p.actorIndex);assert.equal(v.active,1);assert.equal(v.formal,0);assert.equal(v.home_plot_id,p.homePlotId);
 assert.equal(f.d.prepare('SELECT body FROM outside_module_canary').get().body,'live-canary');
});
test('wrong marker, extra marker, formal epoch and unknown authority cannot create/read any identity or proof',async t=>{
 const f=fixture(t,{mark:false}),p=proof();
 assert.equal((await register(f,p)).ok,false);
 assert.equal(f.count('pop_pilot_identity_proofs'),0);assert.equal((await activate(f,p)).ok,false);
 f.d.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(pilotId,'different','isolated-nonplayer-v1');
 assert.equal((await register(f,p)).ok,false);
 f.d.prepare('UPDATE pop_pilot_meta SET epoch=? WHERE pilot_id=?').run(epoch,pilotId);
 assert.equal((await register(f,p)).ok,true);assert.equal((await activate(f,p)).ok,true);
 f.d.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run('other',epoch,'isolated-nonplayer-v1');
 assert.equal((await read(f,p)).ok,false);assert.equal(f.count('pop_pilot_identity_employable'),0);
 assert.equal((await readPilotLocalIdentity(f.db,{...scope,epoch:'national-initial-world.formal.v2',localId:p.localId})).code,'invalid-scope');
});
test('wrong map home, citizenship-like or student payload, guessed age, unknown district, low index, or malformed qualification rejected at bootstrap',async t=>{
 const f=fixture(t),p=proof();
 for(const override of [{homePlotId:'invented'},{source:'formal-registry'},{age:12},{age:undefined},{education:99},{experience:-1},
 {minWage:-1},{preferences:[0]},{certificates:[{}]},{actorIndex:5},{generation:0},{districtId:byCity[1][0].id},{originDistrictId:'invented'}]){
  assert.equal((await register(f,{...p,...override})).code,'invalid-approved-proof',JSON.stringify(override));
 }
 const s=Array.from({length:185},(_,i)=>i).find(i=>identity('local-'+a.i+'-'+a.j+'-'+i)?.student===true);
 assert.ok(Number.isInteger(s));assert.equal((await register(f,proof(s))).code,'invalid-approved-proof');
 assert.equal(f.count('pop_pilot_identity_proofs'),0);
});
test('separate identity and request uniqueness, no overwrite, independent actor index and replay mismatch',async t=>{
 const f=fixture(t),p=proof(0),q=proof(1);
 assert.equal((await register(f,p)).ok,true);
 assert.equal((await register(f,{...p,generation:3})).code,'proof-conflict-or-marker-unavailable');
 assert.equal((await register(f,{...q,actorIndex:p.actorIndex})).code,'proof-conflict-or-marker-unavailable');
 assert.equal((await register(f,q)).ok,true);
 const one=await activate(f,p);assert.equal(one.ok,true);
 assert.equal((await activate(f,q)).code,'request-conflict');
 assert.equal((await activate(f,p,'req.new')).code,'identity-conflict-or-proof-changed');
 assert.equal((await activate(f,p,'req.one',{expectedRevision:1})).code,'invalid-scope');
 const two=await activate(f,q,'req.two');assert.equal(two.ok,true);assert.notEqual(two.record.cid,one.record.cid);
 assert.equal(f.count('pop_pilot_identity_records'),2);assert.equal(f.count('pop_pilot_identity_receipts'),2);
});
test('transaction rolls back when receipt fails, stale proof cannot pass CAS even after valid initial read',async t=>{
 const f=fixture(t),p=proof();assert.equal((await register(f,p)).ok,true);
 f.setFailBatch();assert.equal((await activate(f,p)).code,'pilot-store-unavailable');
 assert.equal(f.count('pop_pilot_identity_records'),0);assert.equal(f.count('pop_pilot_identity_receipts'),0);
 f.setBeforeBatch(d=>d.prepare('UPDATE pop_pilot_identity_proofs SET proof_revision=2 WHERE local_id=?').run(p.localId));
 assert.equal((await activate(f,p)).code,'identity-conflict-or-proof-changed');
 assert.equal(f.count('pop_pilot_identity_records'),0);assert.equal(f.count('pop_pilot_identity_receipts'),0);
 assert.equal((await activate(f,{...p,proofRevision:2})).ok,true);
});
test('same-revision proof payload tampering and qualification JSON overrides fail closed; unknown and inactive statuses stay separate',async t=>{
 const f=fixture(t),p=proof(0),q=proof(1,{employmentStatus:'retired'});assert.equal((await register(f,p)).ok,true);
 const r=await activate(f,p);assert.equal(r.ok,true);
 f.d.prepare("UPDATE pop_pilot_identity_proofs SET qualification_json=json_set(qualification_json,'$.minWage',99999) WHERE local_id=?").run(p.localId);
 assert.equal((await read(f,p)).ok,false);assert.equal(f.count('pop_pilot_identity_employable'),0);
 assert.equal((await register(f,q)).ok,true);
 const a=await activate(f,q,'req.two');assert.equal(a.ok,true);assert.equal(a.record.employmentStatus,'retired');assert.deepEqual(a.record.blocked,['not-seeking']);
 assert.equal(f.count('pop_pilot_identity_employable'),0);
 f.d.prepare("UPDATE pop_pilot_identity_proofs SET qualification_json=json_set(qualification_json,'$.localId','local-1-2-3') WHERE local_id=?").run(q.localId);
 assert.equal((await read(f,q)).ok,false);
});

test('physical mixed DB denied by every public identity adapter/view and direct pilot-table triggers',async t=>{
 for(const name of ['society_world','society_entities','society_receipts','users','bank_accounts','SeSsIoNs']){
  const f=fixture(t),p=proof();assert.equal((await register(f,p)).ok,true);
  const ready=await activate(f,p);assert.equal(ready.ok,true);
  f.d.exec('CREATE TABLE '+name+'(canary TEXT); INSERT INTO '+name+" VALUES('unchanged')");
  const q=proof(1);
  assert.equal((await register(f,q)).ok,false,name);
  assert.equal((await activate(f,q,'req.two')).ok,false,name);
  assert.equal((await activate(f,p)).ok,false,name);
  assert.equal((await read(f,p)).ok,false,name);
  assert.equal(f.count('pop_pilot_identity_attested'),0,name);
  assert.equal(f.count('pop_pilot_identity_employable'),0,name);
  assert.throws(()=>f.d.prepare('UPDATE pop_pilot_identity_proofs SET proof_revision=2 WHERE local_id=?').run(p.localId),/isolated-identity-store-required/);
  assert.throws(()=>f.d.prepare('DELETE FROM pop_pilot_identity_receipts WHERE local_id=?').run(p.localId),/isolated-identity-store-required/);
  assert.throws(()=>f.d.exec("INSERT INTO pop_pilot_identity_proofs SELECT pilot_id,epoch,'local-1-2-3','fake',proof_revision,9999,generation,city,district_id,home_plot_id,origin_district_id,qualification_json,employment_status,source FROM pop_pilot_identity_proofs"),/isolated-identity-store-required/);
  assert.equal(f.count('pop_pilot_identity_records'),1);assert.equal(f.count('pop_pilot_identity_receipts'),1);
  assert.equal(f.d.prepare('SELECT canary FROM '+name).get().canary,'unchanged');
 }
});
test('mixed database appears after proof preflight: CAS remains fail closed, no identity or receipt created',async t=>{
 const f=fixture(t),p=proof();assert.equal((await register(f,p)).ok,true);
 f.setBeforeBatch(d=>d.exec("CREATE TABLE society_world(canary TEXT); INSERT INTO society_world VALUES('unchanged')"));
 assert.equal((await activate(f,p)).ok,false);
 assert.equal(f.count('pop_pilot_identity_records'),0);assert.equal(f.count('pop_pilot_identity_receipts'),0);
 assert.equal(f.d.prepare('SELECT canary FROM society_world').get().canary,'unchanged');
});
