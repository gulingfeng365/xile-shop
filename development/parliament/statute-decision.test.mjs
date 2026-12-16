import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {lawAtEvent,reviewStatuteVote} from './statute-decision.mjs';
import {statuteCatalog} from '../society/statutes.mjs';

const actor={personId:'test-person',actorId:'test-actor',kind:'player',active:true};
const state={lawRevision:3,statutes:{redLight:{enabled:false,revision:3,at:5}}};
const bill={id:'motion',level:'city',area:'test-area',stage:'voting',opens:7,closes:9,
  statute:'redLight',enabled:true,revision:3};
const clock={now:7,paused:false};
test('law revision and applicability follow the person across control changes',()=>{
  const npc={...actor,kind:'npc',actorId:'test-npc'};
  for (const key of Object.keys(statuteCatalog))
    assert.deepEqual(lawAtEvent(state,actor,key),lawAtEvent(state,npc,key));
  assert.equal(lawAtEvent(state,npc,'redLight').status,'inactive');
  assert.equal(lawAtEvent(state,npc,'theft').status,'applicable');
  assert.equal(lawAtEvent(state,npc,'__proto__').status,'denied');
  assert.equal(lawAtEvent(state,{...npc,active:false},'theft').status,'denied');
});
for(const kind of ['player','npc']) test(kind+' mandate, current law and decision window',t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  db.exec(readFileSync(new URL('mandates.sql',import.meta.url),'utf8'));
  db.prepare("INSERT INTO parliament_terms VALUES ('term','test-person',?,'test-actor','city','test-area','independent',1,7,NULL)").run(kind);
  const term=db.prepare('SELECT * FROM parliament_terms').get();
  const review=extra=>reviewStatuteVote({state,bill,clock,actor:{...actor,kind},term,
    online:true,revision:3,...extra});
  assert.equal(review().status,'eligible');
  assert.equal(review({online:false}).status,kind==='player'?'waiting':'eligible');
  for(const c of [{paused:true},{paused:undefined},{now:6},{now:9}])
    assert.equal(review({clock:{...clock,...c},online:false}).status,'denied');
  for(const mismatch of [{area:'elsewhere'},{tier:'federal'},{actor_id:'other'},{person_id:'other'},
      {actor_kind:kind==='player'?'npc':'player'},{started_at:8},{ended_at:7}])
    assert.equal(review({term:{...term,...mismatch}}).status,'denied');
  assert.equal(review({revision:2}).reason,'stale-law');
  assert.equal(review({state:{...state,lawRevision:4}}).reason,'stale-law');
  assert.equal(review({bill:{...bill,stage:'passed'}}).reason,'bill');
  assert.equal(state.statutes.redLight.enabled,false);
  assert.equal(db.prepare('SELECT count(*) AS n FROM parliament_terms WHERE ended_at IS NULL').get().n,1);
});
