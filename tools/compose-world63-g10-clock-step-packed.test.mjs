import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {anchors,composePoliceClockStep,restorePoliceClockStep} from './compose-world63-g10-clock-step-packed.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
// A synthetic scalar clock observer. All unrelated in-game behavior is stubbed;
// no network, official roles, or actual simulation coordinates are accessed.
const fixture=`function observe(e,events,V=1000,C6=1){
 const j5=()=>0,Td=()=>({x:0,y:0});
 for(const r of e.people){
  const i=r.case;if(!i)continue;
  ${anchors[0].old}
  events.push('mutated');i.target={x:0,y:0};
  ${anchors[1].old} u=0;
  events.push([d,${anchors[2].old}]);
 }
 return events;
}`;
test('three exact ordered anchors and inverse preserve unrelated bytes',()=>{
 const p=composePoliceClockStep(fixture,hash(fixture));
 assert.equal(p.anchors,3);assert.equal(p.addedBindings,0);assert.equal(p.restoredExact,true);
 assert.equal(restorePoliceClockStep(p.main,p.candidateSha,p.priorSha),fixture);
 assert.throws(()=>restorePoliceClockStep(p.main+'x',p.candidateSha,p.priorSha),/SHA/);
});
test('mismatched prior, missing, duplicate, or reordered anchors fail closed',()=>{
 assert.throws(()=>composePoliceClockStep(fixture,'0'.repeat(64)),/SHA/);
 for(const bad of [fixture.replace(anchors[1].old,''),fixture+anchors[2].old,anchors[2].old+fixture])assert.throws(()=>composePoliceClockStep(bad,hash(bad)),/clock anchor/);
});
test('early, equal, paused, regressed and invalid samples cause no state mutation; positive time resumes only once',()=>{
 const p=composePoliceClockStep(fixture,hash(fixture));
 const observe=Function(p.main+';return observe')();
 const e={now:1000,people:[{case:{arrival:1100}}]},events=[];
 for(const time of [1000,1000,1099,1100,NaN]){
  e.now=time;const before=structuredClone(e);observe(e,events);assert.deepEqual(e,before);assert.deepEqual(events,[]);
 }
 e.now=1200;observe(e,events);assert.equal(e.people[0].case.policeAt,1200);assert.deepEqual(events,['mutated',[.1,.1]]);
 for(const time of [1200,1199,1200]){
  e.now=time;const before=structuredClone(e);observe(e,events);assert.deepEqual(e,before);assert.equal(events.length,2);
 }
 e.now=1201;observe(e,events);assert.equal(e.people[0].case.policeAt,1201);assert.deepEqual(events.slice(2),['mutated',[.001,.001]]);
 const absent={now:1000,people:[{case:{arrival:null}}]};observe(absent,events);assert.equal(events.length,4);
});
