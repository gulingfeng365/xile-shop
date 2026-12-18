import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {schema,motionCheckpointTrial} from './npc-motion-checkpoint-trial.mjs';

function setup(){
 const db = new DatabaseSync(':memory:');
 db.exec(schema);
 db.exec('CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT)');
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)')
  .run('npcs','269',42,JSON.stringify({pid:269,job:'教务员'}));
 const readLegacy=()=>db.prepare('SELECT * FROM society_entities').all();
 const legacy=readLegacy();
 const who={actorKey:'civic-269',cid:'fixture-cid-269',generation:3,epochId:'fixture',epochAt:1736000000000};
 let authority={...who,paused:false,retired:false,worldVersion:42,clockRevision:3,terrainRevision:5,motionMs:300001};
 const base={...who,worldVersion:42,clockRevision:3,terrainRevision:5,layer:'street',routeId:'fixture-route',
  x:123.25,y:456.5,expectedCheckpointVersion:0,motionMs:300000};
 const observed=new Map();
 const adapter=motionCheckpointTrial(db,{readAuthority:(snapshot,id)=>{
   assert.equal(snapshot,db);
   return id===authority.actorKey?authority:null;
 },readServerObservation:(snapshot,id)=>{assert.equal(snapshot,db); return observed.get(id)}});
 return {db,adapter,legacy,readLegacy,
   observe:(eventId,override={})=>observed.set(eventId,{...base,eventId,...override}),
   count:()=>db.prepare('SELECT count(*) n FROM npc_motion_checkpoint_trial').get().n,
   change:value=>{authority={...authority,...value}}};
}

test('absent source, lookalike identity, pause, stale revisions and nonstreet reports write nothing',t=>{
 const f=setup();t.after(()=>f.db.close());
 assert.deepEqual(motionCheckpointTrial(f.db).record('missing'),{ok:false,reason:'source-unavailable'});
 assert.deepEqual(f.adapter.record('unobserved'),{ok:false,reason:'observation-unavailable'});
 for(const [id,patch] of Object.entries({id:{actorKey:'civic-270'},cid:{cid:'unverified'},generation:{generation:2},
  epoch:{epochAt:5},world:{worldVersion:41},clock:{clockRevision:2},land:{terrainRevision:4},
  room:{layer:'school'},coordinate:{x:Infinity},future:{motionMs:300002}})){
  f.observe(id,patch);assert.equal(f.adapter.record(id).ok,false,id);
 }
 f.observe('paused');f.change({paused:true});assert.equal(f.adapter.record('paused').ok,false);
 f.change({paused:false,retired:true});assert.equal(f.adapter.record('paused').ok,false);
 assert.equal(f.count(),0);assert.deepEqual(f.readLegacy(),f.legacy);
});
test('same server street observation persists once, with no plan/roster mutation; races and late writes fail',t=>{
 const f=setup();t.after(()=>f.db.close());
 f.observe('first');
 assert.deepEqual(f.adapter.record('first'),{ok:true,changed:true,version:1});
 assert.deepEqual(f.adapter.record('first'),{ok:true,changed:false,version:1});
 f.observe('first',{x:999});
 assert.equal(f.adapter.record('first').reason,'event-conflict');
 f.observe('race',{motionMs:300001});
 assert.equal(f.adapter.record('race').reason,'checkpoint-conflict');
 f.observe('late',{expectedCheckpointVersion:1,motionMs:299999});
 assert.equal(f.adapter.record('late').reason,'stale-observation');
 f.observe('next',{expectedCheckpointVersion:1,motionMs:300001,x:124.25});
 assert.deepEqual(f.adapter.record('next'),{ok:true,changed:true,version:2});
 const row=f.db.prepare('SELECT observation FROM npc_motion_checkpoint_trial').get();
 assert.deepEqual(JSON.parse(row.observation),{routeId:'fixture-route',layer:'street',x:124.25,y:456.5,motionMs:300001,
  worldVersion:42,clockRevision:3,terrainRevision:5});
 f.change({generation:4});
 assert.equal(f.adapter.record('next').ok,false);
 assert.equal(f.count(),1);assert.deepEqual(f.readLegacy(),f.legacy);
});
test('failed transaction retains previous checkpoint bytes',t=>{
 const f=setup();t.after(()=>f.db.close());
 f.observe('first');f.adapter.record('first');
 const query=f.db.prepare('SELECT * FROM npc_motion_checkpoint_trial');
 const before=query.get();
 f.db.exec(`CREATE TRIGGER reject_update BEFORE UPDATE ON npc_motion_checkpoint_trial BEGIN SELECT RAISE(ABORT,'fixture IO fail'); END`);
 f.observe('next',{expectedCheckpointVersion:1,motionMs:300001,x:130.25});
 assert.throws(()=>f.adapter.record('next'),/fixture IO fail/);
 assert.deepEqual(query.get(),before);
 assert.deepEqual(f.readLegacy(),f.legacy);
});
