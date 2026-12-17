import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {advanceContinuity,newContinuity} from './character-continuity.mjs';

const clock=(worldMs,revision=1)=>({worldMs,revision,rate:50,paused:false});
const e=(type,worldMs,order,data)=>({type,worldMs,order,eventId:type+':'+worldMs+':'+order,...data});
const init=(uid,cid,kind,order)=>e('initial',10,order,{uid,cid,kind,profileRef:'p-'+cid,estateRef:'estate-'+uid});
const birth=(cid,ms,n,more={})=>e('birth',ms,n,{cid,profileRef:'p-'+cid,adoptable:true,...more});
const death=(uid,cid,ms,n)=>e('death',ms,n,{uid,cid});
const choose=(uid,cid,fromDeath,n,method='adopt')=>e('choose',40,n,{uid,cid,method,
 fromCid:fromDeath.cid,deathEventId:fromDeath.eventId,profileRef:'custom-'+cid});
const frame=(state,throughMs,events,frameId='frame-'+throughMs)=>
 ({frameId,throughMs,expectedVersion:state.version,events});
const run=(base,ms,events,opts={})=>advanceContinuity(base,frame(base,ms,events),{clock:clock(ms),...opts});
const seeded=()=>run(newContinuity(),10,[init('npc-a','c-a','npc',0),init('npc-b','c-b','npc',1),
 init('human','c-h','human',2),init('other','c-o','human',3)]).state;
const humanDead=death('human','c-h',20,1), otherDead=death('other','c-o',20,2);
const vacant=birth('vacant',19,0);

test('earliest subsequently born CID is chosen, with chronological queue in same complete frame',()=>{
 const s=seeded();
 const before=birth('already-born',12,0), a=death('npc-a','c-a',12,1), b=death('npc-b','c-b',12,2);
 const first=birth('first',12,3),second=birth('second',15,0,{adoptable:false,naturalUid:'unused',estateRef:'never-issued'}),third=birth('third',16,0);
 const r=run(s,16,[third,b,second,before,first,a]);
 assert.equal(r.ok,true);
 assert.equal(r.state.actors['npc-a'].cid,'first');
 assert.equal(r.state.actors['npc-b'].cid,'second');
 assert.equal(r.state.actors['npc-a'].estateRef,'estate-npc-a');
 assert.equal(r.state.actors['npc-a'].generation,2);
 assert.equal(r.state.actors.unused,undefined);
 assert.equal(r.state.characters['already-born'].controllerUid,null);
 assert.equal(r.state.characters.third.controllerUid,null);
 assert.equal(r.state.characters['c-a'].status,'dead');
 assert.deepEqual(r.state.npcWaiting,[]);
 assert.deepEqual(r.records.filter(x=>x.type==='life.succeeded').map(x=>x.cid),['first','second']);
 assert.equal(s.characters['c-a'].status,'living');
});

test('waiting persists over quiet frames and forbids retroactive replacement',()=>{
 const start=seeded();
 const s=run(start,20,[death('npc-a','c-a',13,1)]).state;
 assert.deepEqual(s.npcWaiting,['npc-a']);
 const quiet=run(s,25,[]).state;
 const r=run(quiet,30,[birth('later',30,2),birth('next',29,3)]);
 assert.equal(r.ok,true);
 assert.equal(r.state.actors['npc-a'].cid,'next');
 const late=run(r.state,33,[birth('late-old',27,3)]);
 assert.equal(late.reason,'late-event');
 assert.equal(late.state,r.state);
});

test('human class never enters queue, confirmed UID chooses an unused eligible character',()=>{
 const a=run(seeded(),21,[humanDead,otherDead,vacant,birth('not-eligible',18,0,{adoptable:false})]).state;
 const state=run(a,28,[birth('child',28,0,{adoptable:false,naturalUid:'npc-new',estateRef:'green-estate'})]).state;
 assert.equal(state.actors.human.cid,'c-h');
 assert.equal(state.actors.human.pending.cid,'c-h');
 assert.equal(state.actors['npc-new'].cid,'child');
 assert.equal(run(state,40,[choose('human','vacant',humanDead,1)]).reason,'account-confirmation-required');
 for(const cid of ['child','c-a','not-eligible','c-h']){
  const denied=run(state,40,[choose('human',cid,humanDead,1)],{confirmedUids:['human']});
  assert.equal(denied.reason,'character-not-available');
  assert.equal(denied.state,state);
 }
 const staleVacancy=run(state,40,[choose('human','vacant',humanDead,1)],{confirmedUids:['human']});
 assert.equal(staleVacancy.reason,'character-not-available');
 const confirmed=run(state,40,[choose('human','vacant',humanDead,1)],{confirmedUids:['human'],vacantCids:['vacant']});
 assert.equal(confirmed.ok,true);
 assert.equal(confirmed.state.actors.human.estateRef,'estate-human');
 assert.equal(confirmed.state.characters.vacant.controllerUid,'human');
 assert.equal(confirmed.state.characters.vacant.adoptable,false);
 assert.equal(confirmed.state.actors.other.pending.cid,'c-o');
});

test('customization takes prior validated profile and retains UID and estate pointer',()=>{
 const base=run(seeded(),25,[humanDead]).state;
 const f=frame(base,40,[choose('human','custom-cid',humanDead,1,'new')]);
 const context={clock:clock(40),confirmedUids:['human']};
 const r=advanceContinuity(base,f,context);
 assert.equal(r.ok,true);
 assert.deepEqual(r.state.actors.human,{uid:'human',kind:'human',cid:'custom-cid',
   generation:2,estateRef:'estate-human',pending:null});
 assert.equal(r.state.characters['custom-cid'].profileRef,'custom-custom-cid');
 assert.equal(r.state.characters['c-h'].status,'dead');
 const replay=advanceContinuity(r.state,f,context);
 assert.equal(replay.replay,true);
 assert.deepEqual(replay.records,[]);
 assert.equal(replay.state,r.state);
 const conflict=advanceContinuity(r.state,{...f,events:[choose('human','forged-cid',humanDead,1,'new')]},context);
 assert.equal(conflict.reason,'conflicting-replay');
});

test('two claimants cannot take one empty character and rejection does not partly change the state',()=>{
 const state=run(seeded(),25,[humanDead,otherDead,vacant]).state;
 const before=structuredClone(state);
 const r=run(state,40,[choose('other','vacant',otherDead,2),choose('human','vacant',humanDead,1)],
  {confirmedUids:['human','other'],vacantCids:['vacant']});
 assert.equal(r.reason,'character-not-available');
 assert.equal(r.state,state);
 assert.deepEqual(state,before);
 const first=run(state,40,[choose('human','vacant',humanDead,1)],{confirmedUids:['human'],vacantCids:['vacant']});
 const stale=advanceContinuity(first.state,frame(state,40,[choose('other','vacant',otherDead,1)],'other-retry'),
  {clock:clock(40),confirmedUids:['other']});
 assert.equal(stale.reason,'version-conflict');
});

test('pause, clock rewind, forged UID, stale death and coincident ordering fail closed',()=>{
 const s=seeded();
 assert.equal(run(s,20,[humanDead],{clock:{...clock(20),paused:true,rate:0}}).reason,'authoritative-clock-required');
 assert.equal(run(s,20,[humanDead],{clock:clock(20,0)}).reason,'stale-clock');
 assert.equal(run(s,20,[humanDead],{clock:clock(19)}).reason,'invalid-frame');
 assert.equal(run(s,20,[death('human','c-a',20,1)]).reason,'stale-death');
 assert.equal(run(s,20,[humanDead,birth('same',20,1)]).reason,'ambiguous-event-order');
 const dead=run(s,21,[humanDead]).state;
 const forged=run(dead,40,[choose('human','fake',humanDead,1,'new')],{confirmedUids:['other']});
 assert.equal(forged.reason,'account-confirmation-required');
 const nonDead=e('choose',40,1,{uid:'other',method:'new',cid:'not-dead',profileRef:'profile'});
 assert.equal(run(dead,40,[nonDead],{confirmedUids:['other']}).reason,'stale-human-choice');
 assert.equal(run(s,20,[birth('has-estate',19,0,{naturalUid:'npc-owner'})]).reason,'owned-character-not-adoptable');
});

test('isolated SQLite adapter example rolls back on receipt failure without touching the UID-owned balance',t=>{
 const a=run(seeded(),25,[humanDead,vacant]).state;
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(`CREATE TABLE world(id INTEGER PRIMARY KEY,version INTEGER,state TEXT);
 CREATE TABLE receipts(id TEXT PRIMARY KEY);
 CREATE TABLE belongings(uid TEXT PRIMARY KEY,amount INTEGER);
 INSERT INTO belongings VALUES ('human',1250),('other',888);`);
 db.prepare('INSERT INTO world VALUES(1,?,?)').run(a.version,JSON.stringify(a));
 const f=frame(a,40,[choose('human','vacant',humanDead,1)]);
 const r=advanceContinuity(a,f,{clock:clock(40),confirmedUids:['human'],vacantCids:['vacant']});
 assert.equal(r.ok,true);
 const commit=()=>{
  db.exec('BEGIN IMMEDIATE');
  try{
   const u=db.prepare('UPDATE world SET version=?,state=? WHERE id=1 AND version=?')
     .run(r.state.version,JSON.stringify(r.state),a.version);
   assert.equal(u.changes,1);
   db.prepare('INSERT INTO receipts VALUES (?)').run(f.frameId);
   db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e}
 };
 db.exec("CREATE TEMP TRIGGER force_failure BEFORE INSERT ON receipts BEGIN SELECT RAISE(ABORT,'failed-fixture'); END;");
 assert.throws(commit,/failed-fixture/);
 assert.equal(db.prepare('SELECT state FROM world').get().state,JSON.stringify(a));
 assert.equal(db.prepare('SELECT COUNT(*) n FROM receipts').get().n,0);
 db.exec('DROP TRIGGER force_failure');commit();
 assert.throws(commit);
 assert.equal(JSON.parse(db.prepare('SELECT state FROM world').get().state).actors.human.cid,'vacant');
 assert.equal(db.prepare('SELECT COUNT(*) n FROM receipts').get().n,1);
 assert.deepEqual(db.prepare('SELECT amount FROM belongings ORDER BY uid').all().map(x=>x.amount),[1250,888]);
});
