import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {applyNpcGarageProof as apply} from './world63-npc-private-garage.mjs';

const schema=readFileSync(new URL('./world63-npc-private-garage.candidate.sql',import.meta.url),'utf8');
const ctx=(proofId,worldNow=100,npcId='npc-fic-1')=>({epoch:'sandbox-1995',npcId,proofId,worldNow});
function initialize(db){
 db.exec(schema);
 db.exec(`
 INSERT INTO npc_garage_world VALUES ('sandbox-1995','art-rev-1');
 INSERT INTO npc_garage_identity_proof VALUES
  ('sandbox-1995','npc-fic-1','test-registry:1',1),('sandbox-1995','npc-fic-2','test-registry:2',1);
 INSERT INTO npc_garage_title_proof VALUES
  ('sandbox-1995','car-fic-1','npc-fic-1','test-title:1',2,0,1),
  ('sandbox-1995','car-fic-2','npc-fic-1','test-title:2',2,0,1),
  ('sandbox-1995','car-fic-3','npc-fic-1','test-title:3',2,1,1);
 INSERT INTO npc_garage_bay_proof VALUES
  ('sandbox-1995','bay-fic-1','npc-fic-1','art-rev-1','test-survey:1','physical-fic-1',2,0,1),
  ('sandbox-1995','bay-fic-2','npc-fic-1','art-rev-1','test-survey:2','physical-fic-2',2,0,1);
 `);
}
function fixture(t,path=':memory:'){
 const db=new DatabaseSync(path), api={prepare(sql){const s=db.prepare(sql);return {bind(...args){
  return {run:()=>s.run(...args),first:()=>s.get(...args)};
 }}}};
 t.after(()=>db.close());
 return {db,api};
}
function proof(db,id,action='bind',rev=0,trip=null,{
 vehicle='car-fic-1',bay='bay-fic-1',npc='npc-fic-1',map='art-rev-1',from=100,until=110
}={}){
 db.prepare(`INSERT INTO npc_garage_motion_proof VALUES
 ('sandbox-1995',?,?,?, ?,?,?, ?,?,?,?)`).run(id,npc,vehicle,bay,map,action,trip,rev,from,until);
}
const state=db=>db.prepare('SELECT status,trip_id,revision FROM npc_garage_assignment').all().map(x=>({...x}));
const audit=db=>db.prepare('SELECT COUNT(*) AS n FROM npc_garage_receipt').get().n;

test('existing title + assigned physical bay: bind, dispatch, return; replays never repeat side effects',async t=>{
 const {db,api}=fixture(t);initialize(db);
 proof(db,'p-bind');proof(db,'p-out','depart',1,'trip-fic-1');proof(db,'p-in','return',2,'trip-fic-1');
 assert.deepEqual({...await apply(api,ctx('p-bind'))},{action:'bind',revision:1,occurredAt:100});
 assert.deepEqual(state(db),[{status:'parked',trip_id:null,revision:1}]);
 assert.deepEqual({...await apply(api,ctx('p-out',103))},{action:'depart',revision:2,occurredAt:103});
 assert.deepEqual(state(db),[{status:'out',trip_id:'trip-fic-1',revision:2}]);
 assert.deepEqual({...await apply(api,ctx('p-out',150))},{action:'depart',revision:2,occurredAt:103});
 assert.deepEqual({...await apply(api,ctx('p-in',105))},{action:'return',revision:3,occurredAt:105});
 assert.deepEqual(state(db),[{status:'parked',trip_id:null,revision:3}]);
 assert.equal(audit(db),3);
});
test('no owner, title, bay, forged coordinates or another NPC: no receipts or state',async t=>{
 const {db,api}=fixture(t);initialize(db);proof(db,'valid');
 assert.throws(()=>proof(db,'not-title','bind',0,null,{vehicle:'not-issued'}),/FOREIGN KEY/);
 assert.throws(()=>proof(db,'not-bay','bind',0,null,{bay:'not-verified'}),/FOREIGN KEY/);
 assert.throws(()=>proof(db,'wrong-identity','bind',0,null,{npc:'npc-fic-2'}),/FOREIGN KEY/);
 assert.throws(()=>proof(db,'wrong-map','bind',0,null,{map:'art-old'}),/FOREIGN KEY/);
 await assert.rejects(apply(api,{...ctx('valid'),x:1,y:2}),/Invalid internal/);
 assert.equal(await apply(api,ctx('valid',100,'npc-fic-2')),null);
 assert.equal(await apply(api,ctx('invented')),null);
 assert.equal(await apply(api,{...ctx('valid'),epoch:'different-epoch'}),null);
 assert.equal(audit(db),0);assert.deepEqual(state(db),[]);
});
test('expired or revoked evidence, wrong fit, early returns and stale proofs fail closed',async t=>{
 const {db,api}=fixture(t);initialize(db);
 proof(db,'p-bind');
 await assert.rejects(apply(api,ctx('p-bind',99)),/inactive authority/);
 await assert.rejects(apply(api,ctx('p-bind',110)),/inactive authority/);
 proof(db,'p-misfit','bind',0,null,{vehicle:'car-fic-3'});
 await assert.rejects(apply(api,ctx('p-misfit')),/inactive authority/);
 await apply(api,ctx('p-bind'));
 proof(db,'p-out','depart',1,'trip-A');
 proof(db,'p-stale','depart',1,'trip-B');
 proof(db,'p-premature','return',1,'trip-A');
 proof(db,'p-wrong-trip','return',2,'trip-B');
 proof(db,'p-right-trip','return',2,'trip-A');
 await assert.rejects(apply(api,ctx('p-premature')),/stale vehicle or wrong trip/);
 await apply(api,ctx('p-out',104));
 await assert.rejects(apply(api,ctx('p-stale',105)),/stale vehicle or wrong trip/);
 await assert.rejects(apply(api,ctx('p-wrong-trip',105)),/stale vehicle or wrong trip/);
 await assert.rejects(apply(api,ctx('p-right-trip',103)),/stale vehicle or wrong trip/);
 db.exec("UPDATE npc_garage_title_proof SET active=0 WHERE vehicle_id='car-fic-1'");
 await assert.rejects(apply(api,ctx('p-right-trip',105)),/inactive authority/);
 assert.equal(audit(db),2);
 assert.deepEqual(state(db),[{status:'out',trip_id:'trip-A',revision:2}]);
});
test('two SQLite connections: rollback leaves no receipts; one bay and one vehicle cannot bind twice',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'npc-garage-test-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const {db,api}=fixture(t,join(dir,'test.sqlite'));initialize(db);
 const other=fixture(t,join(dir,'test.sqlite'));
 proof(db,'p-bind');proof(db,'p-two','bind',0,null,{vehicle:'car-fic-2'});
 proof(db,'p-other-bay','bind',0,null,{bay:'bay-fic-2'});
 db.exec('BEGIN IMMEDIATE');
 await apply(api,ctx('p-bind'));
 assert.equal(audit(other.db),0);
 await assert.rejects(apply(other.api,ctx('p-two')),/locked/);
 db.exec('ROLLBACK');
 assert.equal(audit(db),0);assert.deepEqual(state(db),[]);
 await apply(other.api,ctx('p-bind'));
 proof(db,'p-out','depart',1,'trip-A');
 await apply(api,ctx('p-out'));
 await assert.rejects(apply(other.api,ctx('p-two')),/UNIQUE/);
 await assert.rejects(apply(other.api,ctx('p-other-bay')),/UNIQUE/);
 assert.deepEqual(state(other.db),[{status:'out',trip_id:'trip-A',revision:2}]);
 assert.equal(audit(other.db),2);
});
test('aliases cannot reserve one geometric slot twice; custody rows cannot be reassigned by changing proof owner',async t=>{
 const {db,api}=fixture(t);initialize(db);proof(db,'p-bind');await apply(api,ctx('p-bind'));
 assert.throws(()=>db.exec(`INSERT INTO npc_garage_bay_proof VALUES
 ('sandbox-1995','fake-alias','npc-fic-2','art-rev-1','other-proof','physical-fic-1',2,0,1)`),/UNIQUE/);
 assert.throws(()=>db.exec("UPDATE npc_garage_title_proof SET npc_id='npc-fic-2' WHERE vehicle_id='car-fic-1'"),/FOREIGN KEY/);
 assert.equal(await apply(api,ctx('p-bind',105,'npc-fic-2')),null);
});
