import assert from 'node:assert/strict';
import test from 'node:test';
import {fleetPlate,parseFleetPlate} from '../../site/city2d-fleet.js';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const sql=readFileSync(process.env.SOCIETY_MIGRATION??new URL('../../database/migrations/city2d-society.sql',import.meta.url),'utf8');
function setup(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INT,frozen INT);'+sql);
 for(const id of ['one','two','three'])db.prepare('INSERT INTO users VALUES(?)').run(id);
 db.exec(`INSERT INTO society_world VALUES(1,7,'{"format":2}');
 INSERT INTO bank_accounts VALUES('one',100,0),('two',100,0),('three',100,0)`);
 return db
}
const player=(db,id,title)=>db.prepare("INSERT INTO society_entities VALUES('people',?,7,?)").run(id,JSON.stringify({caravan:title}));
function verify(db){
 assert.equal(db.prepare("SELECT json_extract(body,'$.format') f FROM society_world WHERE singleton=1").get()?.f,2);
 const details=db.prepare("SELECT json_extract(body,'$.caravan.plate') AS plate,json_extract(body,'$.caravan.city') AS city FROM society_entities WHERE kind='people' AND json_type(body,'$.caravan')='object'").all();
 const plates=new Set();let held=0,verified=0;
 for(const {plate,city} of details){
  // Preflight only: exact formal registered shapes; does not reassign owners.
  if(typeof plate==='string'&&plate.trim()){
   assert.ok(!plates.has(plate),'duplicate existing plate; reconcile outside migration');
   plates.add(plate);
  }
  const parsed=parseFleetPlate(plate);
  if(!parsed||parsed.city!==city){held++;continue}
  verified++;
 }
 return {verified,review:held}
}
function stageFixtureMigration(db,{fail=false}={}){
 db.exec('BEGIN IMMEDIATE');
 try{
  // Harness only. Real Worker migration remains unshipped; independent
  // logical vehicle IDs and trusted completion proof are still required.
  db.exec('CREATE TABLE proposed_vehicle_links(vehicle_id TEXT PRIMARY KEY,plate TEXT UNIQUE); CREATE TABLE proposed_parking_claims(epoch TEXT,bay TEXT,vehicle TEXT,UNIQUE(epoch,bay),UNIQUE(epoch,vehicle));');
  const result=verify(db);
  if(fail)throw Error('injected interruption');
  db.exec('COMMIT');return result
 }catch(e){db.exec('ROLLBACK');throw e}
}
const claimsExist=db=>db.prepare("SELECT COUNT(*) AS n FROM sqlite_schema WHERE type='table' AND name LIKE 'proposed_%'").get().n;
test('distinct old database PKs can carry a repeated plate; refuse, roll back, preserve original rows',t=>{
 const db=setup(t);player(db,'one',{plate:fleetPlate(0,1),city:0});player(db,'two',{plate:fleetPlate(0,1),city:0,rentedUntil:2});
 const before=db.prepare('SELECT * FROM society_entities ORDER BY entity_id').all();
 assert.throws(()=>stageFixtureMigration(db),/duplicate existing plate/);
 assert.equal(claimsExist(db),0);
 assert.deepEqual(db.prepare('SELECT * FROM society_entities ORDER BY entity_id').all(),before);
 assert.deepEqual(db.prepare('SELECT deposit FROM bank_accounts ORDER BY user_id').all().map(r=>r.deposit),[100,100,100]);
});
test('an unverified old presence or title never seeds a claim or silently inherits an opaque vehicle',t=>{
 const db=setup(t);player(db,'one',{plate:fleetPlate(0,1),city:0});player(db,'two',{plate:'undefined·00001'});player(db,'three',{});
 db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run('one','anon','street',250,160,1,1);
 assert.throws(()=>stageFixtureMigration(db,{fail:true}),/injected interruption/);
 assert.equal(claimsExist(db),0);
 assert.deepEqual(stageFixtureMigration(db),{verified:1,review:2});
 assert.equal(db.prepare('SELECT count(*) n FROM proposed_parking_claims').get().n,0);
 assert.equal(db.prepare('SELECT count(*) n FROM proposed_vehicle_links').get().n,0);
 assert.equal(db.prepare('SELECT count(*) n FROM society_presence').get().n,1)
});
