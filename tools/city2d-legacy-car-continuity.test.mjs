import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleNpcStreetMobility,npcCarOverlaps,NPC_CAR_CYCLE_MS} from '../site/city2d-npc-street-mobility.js';

const tile=(key='continuous-legacy')=>({key,x:0,y:0,dy:0,boxes:[],trees:[]});
function atPhase(tile,phase){
 let n=2166136261;
 for(const ch of String(tile.key))n=Math.imul(n^ch.charCodeAt(0),16777619);
 return (phase-(n>>>0)%NPC_CAR_CYCLE_MS+NPC_CAR_CYCLE_MS)%NPC_CAR_CYCLE_MS
}
const block={x:420,y:360,heading:0,halfLength:1000,halfWidth:1000,route:'moving-blocker'};
const pose=c=>[c.x,c.y,c.id];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

test('an already visible legacy car remains parked in contact rather than changing bay or disappearing',()=>{
 const t=tile(),scope={},ms=atPhase(t,1000);
 const sample=(time,occupied=[],tiles=[t])=>sampleNpcStreetMobility({tiles,continuityScope:scope,ms:time,occupied});
 const a=sample(ms).cars[0];assert.ok(a?.selfParked);
 const one={x:a.x,y:a.y,heading:a.heading,halfLength:a.halfLength,halfWidth:a.halfWidth,route:'other'};
 const b=sample(ms+16,[one]).cars[0];
 assert.ok(b,'visible vehicle cannot disappear when its bay is occupied next frame');
 assert.deepEqual(pose(b),pose(a),'visible car must not jump to a replacement bay');assert.equal(b.yielding,true);
 const c=sample(ms+32,[block]).cars[0];assert.ok(c);assert.deepEqual(pose(c),pose(a));
 const d=sample(ms+48).cars[0];assert.ok(d);assert.deepEqual(pose(d),pose(a));
});
test('blocked moving legacy car remains visible and yields from last position; resumes bounded travel',()=>{
 const t=tile('continuous-moving'),scope={},ms=atPhase(t,9000);
 const f=(time,occupied=[])=>sampleNpcStreetMobility({tiles:[t],continuityScope:scope,ms:time,occupied});
 const a=f(ms).cars[0];assert.ok(a&&!a.selfParked);assert.equal(a.driverInside,true);
 const b=f(ms+100,[block]).cars[0];assert.ok(b);assert.deepEqual(pose(b),pose(a));
 assert.equal(b.driverInside,true);assert.equal(b.yielding,true);
 const c=f(ms+200).cars[0];assert.ok(c);assert.equal(c.id,a.id);
 assert.ok(distance(b,c)<=14.00001,'resume must not jump the blocked time');
 const d=f(ms+300).cars[0];assert.ok(d);assert.ok(distance(c,d)<=14.00001);
});
test('same legacy geometry remounted at seam retains same pose; rebuilt tile is not populated with an old car',()=>{
 const t=tile('seam-remount'),scope={},ms=atPhase(t,1000);
 const f=(sampleTile,time,occupied=[])=>sampleNpcStreetMobility({tiles:[sampleTile],continuityScope:scope,ms:time,occupied});
 const a=f(t,ms).cars[0];assert.ok(a);
 const b=f({...t},ms+16,[block]).cars[0];assert.ok(b);assert.deepEqual(pose(b),pose(a));
 const newTile={...t,rebuild:true};assert.equal(f(newTile,ms+32).cars.length,0);
 const separate=f({...t,x:840},ms+48).cars[0];assert.ok(separate);
 assert.ok(separate.x>=840,'changed geometry must not inherit stale legacy pose');
});
test('one visible driver replaces their original base pedestrian, not a duplicate; identity survives transient crowd reorder',()=>{
 const t=tile('driver-projection'),scope={},ms=atPhase(t,1000);
 const first={id:'resident-1',x:420,y:280,name:'test driver'};
 const second={id:'resident-2',x:420,y:280,name:'another resident'};
 const f=(time,crowd)=>sampleNpcStreetMobility({tiles:[t],continuityScope:scope,ms:time,crowd});
 const a=f(ms,[first,second]); assert.equal(a.cars[0].driverId,first.id);
 assert.ok(a.hidden.has(first.id),'base resident must be hidden when replaced by the mobility projection');
 assert.equal(a.people.filter(p=>p.id===first.id).length,1);
 const b=f(ms+16,[second,first]);
 assert.equal(b.cars[0].driverId,first.id);assert.ok(b.hidden.has(first.id));
 assert.equal(b.people.filter(p=>p.id===first.id).length,1);
});
test('no new car is admitted into an already occupied bay; no new overlap is fabricated',()=>{
 const t=tile('never-admitted'),scope={},ms=atPhase(t,1000);
 const result=sampleNpcStreetMobility({tiles:[t],continuityScope:scope,ms,occupied:[block]});
 assert.equal(result.cars.length,0);
});
test('v921 observed legacy id and both 132-unit-separated positions: preserve first visible position under transient occupation',()=>{
 // Site readback: npc-car-240802644 at (7899958,8323566), then
 // (7900090,8323566) only 156 ms apart, disappears twice in 6 seconds.
 // This fixture reconstructs the observed local IDs and legacy fallback
 // coordinates, not a claim about the real tile's precise road category.
 const t={...tile(240802644),x:7899360,y:8323200,fourLane:true},scope={},ms=atPhase(t,1000);
 const sample=(time,occupied=[])=>sampleNpcStreetMobility({tiles:[t],continuityScope:scope,ms:time,occupied});
 const a=sample(ms).cars[0];
 assert.deepEqual(pose(a),[7899958,8323566,'npc-car-240802644']);
 const blocker={x:a.x,y:a.y,heading:a.heading,halfLength:32,halfWidth:12,route:'local-traffic'};
 const b=sample(ms+156,[blocker]).cars[0];
 assert.ok(b);assert.deepEqual(pose(b),pose(a));
 const other={...blocker,x:7900090};
 const c=sample(ms+1475,[blocker,other]).cars[0];
 assert.ok(c);assert.deepEqual(pose(c),pose(a));
 const d=sample(ms+3554).cars[0];
 assert.ok(d);assert.equal(d.id,a.id);assert.ok(distance(c,d)<=70.0001);
 const e=sample(ms+5589,[blocker,other]).cars[0];assert.ok(e);assert.equal(e.id,a.id);
});
