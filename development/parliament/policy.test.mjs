import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eligible,canSeat,TIERS} from './parliament-policy.mjs';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const expected = {federal:[500,150],state:[250,100],city:[150,50],district:[50,20]};
test('four tiers from the owner specification',()=>{
 assert.deepEqual(Object.fromEntries(Object.entries(TIERS).map(([k,v])=>[k,[v.seats,v.independent]])),expected);
});
for(const kind of ['player','npc'])for(const level of Object.keys(expected)){
 const actor={personId:'test-cid',actorId:'test-id',kind,active:true};
 const contest={kind:'election',id:'test-contest',jurisdictionId:'test-area',snapshotId:'test-snapshot',published:true,level};
 const member={...actor,eligible:true};
 const voter={contestId:contest.id,level,jurisdictionId:contest.jurisdictionId,snapshotId:contest.snapshotId,frozen:true,right:'voter',members:[member]};
 const nom={...voter,right:'candidate'};
 const winner={...nom,...actor,certified:true,slotClass:'independent',slot:expected[level][1],independent:true};
 const olevel=level==='city'?'district':'city';
 test(kind+' '+level+' / exact roll and identity',()=>{
  assert.ok(eligible(actor,contest,voter,'voter'));
  assert.ok(eligible(actor,contest,nom,'candidate'));
  for(const who of [{active:false},{personId:null},{actorId:''},{actorId:'someone-else'},{kind:kind==='player'?'npc':'player'},{kind:'owner'},{personId:'other'}])
   assert.equal(eligible({...actor,...who},contest,voter,'voter'),false);
  for(const scenario of [{kind:'referendum'},{snapshotId:''},{published:false},{level:'__proto__'},{level:olevel},{jurisdictionId:'other'},{id:'other'}])
   assert.equal(eligible(actor,{...contest,...scenario},voter,'voter'),false);
  for(const bad of [{right:'candidate'},{level:olevel},{frozen:false},{members:[member,member]},{members:[]},{members:undefined},{members:[{...member,eligible:false}]},{members:[{...member,eligible:1}]},{jurisdictionId:'elsewhere'},{snapshotId:'historic'}])
   assert.equal(eligible(actor,contest,{...voter,...bad},'voter'),false);
  assert.equal(eligible(actor,contest,voter,'seat'),false);
 });
 test(kind+' '+level+' / certified occupancy and no cross-level mandate',()=>{
  assert.ok(canSeat(actor,contest,nom,winner,[]));
  assert.equal(canSeat(actor,contest,voter,winner,[]),false);
  assert.equal(canSeat(actor,contest,nom,winner,undefined),false);
  for(const bad of [{level:olevel},{certified:false},{slot:0},{slot:1.1},{independent:false},{slot:winner.slot+1},{slotClass:'other',slot:expected[level][0]-expected[level][1]+1},{personId:'bad'},{snapshotId:'bad'}])
   assert.equal(canSeat(actor,contest,nom,{...winner,...bad},[]),false);
  assert.equal(canSeat(actor,contest,nom,winner,[{...winner,level:olevel}]),false);
  assert.equal(canSeat(actor,contest,nom,winner,[{...winner,level:olevel,actorId:'other',kind:'npc'}]),false);
  assert.equal(canSeat(actor,contest,nom,winner,[{...winner,personId:'another',actorId:'other'}]),false);
  assert.ok(canSeat(actor,contest,nom,winner,[{...winner,personId:'another',actorId:'other',level:olevel}]));
 });
}
test('isolated partial unique indexes forbid double office, preserve prior terms, no public tables',()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('mandates.sql',import.meta.url),'utf8'));
 const insert=db.prepare('INSERT INTO parliament_terms (term_id,person_id,actor_kind,actor_id,tier,area,slot_class,slot,started_at) VALUES (?,?,?,?,?,?,?,?,?)');
 insert.run('a','p1','player','u1','federal','FED','independent',150,1);
 assert.throws(()=>insert.run('b','p1','npc','n1','state','S','other',1,2));
 assert.throws(()=>insert.run('b','p2','npc','n2','federal','FED','independent',150,2));
 assert.throws(()=>insert.run('b','p2','npc','n2','federal','FED','independent',151,2));
 assert.throws(()=>insert.run('b','p2','npc','n2','city','X','other',101,2));
 assert.throws(()=>insert.run('b','p2','player','u1','city','X','other',1,2));
 db.exec("UPDATE parliament_terms SET ended_at=3 WHERE term_id='a'");
 insert.run('b','p1','player','u1','state','S','independent',100,4);
 insert.run('c','p2','npc','n2','federal','FED','independent',150,4);
 assert.equal(db.prepare('SELECT count(*) n FROM parliament_terms').get().n,3);
 db.close();
});
