import assert from 'node:assert/strict';
import test from 'node:test';
import {appendWorldEvent,readParticipantEvents,readRecentLineage,recordSocietyReceipt} from '../../development/freedom/shark/world-events.mjs';

// This fixture exercises the original legacy relay reducer and read surfaces.
// No World63 router, real account, death action, NPC spawn or storage write.
const viewer='isolated-reader',other='isolated-other-reader';
const relayView=()=>({people:{[viewer]:{generation:2}}});
test('original continuation history is a participant receipt, not a born character or birth cursor',async()=>{
 const state=relayView();
 const legacy=recordSocietyReceipt(state,{actor:viewer,command:{type:'continueLife',number:7,heir:'new',
  request:'isolated-existing-legacy-receipt'},delta:0,worldMs:1000,
  previousLife:{stage:'dead',number:7,generation:1}});
 assert.equal(legacy.kind,'life.succeeded');
 assert.deepEqual(legacy.data,{fromGeneration:1,generation:2,method:'new'});
 appendWorldEvent(state,{kind:'neighbor.mealShared',actor:other,receipt:'isolated-distinct-actor',worldMs:1001,data:{resident:2}});
 appendWorldEvent(state,{kind:'neighbor.mealShared',actor:viewer,receipt:'isolated-ordinary-event',worldMs:1002,data:{resident:3}});
 assert.deepEqual(readParticipantEvents(state,viewer).map(r=>r.sequence),[1,3]);
 const rows=await readRecentLineage({prepare(){throw Error('do not read database')}},state,viewer);
 assert.deepEqual(rows,[{fromGeneration:1,generation:2,method:'new',worldMs:1000}]);
 assert.deepEqual(await readRecentLineage(null,state,other),[]);
 for(const field of ['cid','birthCursor','epochId','complete','worldVersion'])assert.equal(rows[0][field],undefined);
});

test('the current internal relay does not accept even a syntactically shaped NPC birth',()=>{
 const state=relayView(),before=structuredClone(state);
 assert.throws(()=>appendWorldEvent(state,{
  kind:'npc.birth.occurred',actor:viewer,receipt:'isolated-not-registered-as-birth',worldMs:1100,
  data:{cid:'isolated-shape-only',actorKind:'npc',custody:'unassigned'}
 }),/world event payload invalid/);
 assert.deepEqual(state,before);
});
