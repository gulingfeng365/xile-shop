import test from 'node:test';
import assert from 'node:assert/strict';
import {projectRelationship} from './relationship.mjs';
const event={eventId:'first',from:'npc-a',to:'human-b',worldMs:10,kind:'conversation'};
test('conversation does not merely rename legacy trust',()=>{
 const a=projectRelationship(null,event);
 assert.equal(a.visibility,'private');
 assert.deepEqual(a.dimensions,{familiarity:1,affinity:0,trust:0,respect:0,reliability:0});
 assert.equal(projectRelationship(a,event),a);
 assert.throws(()=>projectRelationship(a,{...event,kind:'keptCommitment'}),/event-conflict/);
});
test('direction and chronology are enforced; meanings evolve on separate axes',()=>{
 const a=projectRelationship(null,event);
 assert.throws(()=>projectRelationship(a,{...event,from:event.to,to:event.from}),/direction-mismatch/);
 assert.throws(()=>projectRelationship(a,{...event,eventId:'stale',worldMs:8}),/stale-event/);
 const b=projectRelationship(a,{...event,eventId:'kept',worldMs:11,kind:'keptCommitment'});
 assert.deepEqual(b.dimensions,{familiarity:1,affinity:0,trust:1,respect:1,reliability:3});
 assert.equal(a.dimensions.trust,0);
});
