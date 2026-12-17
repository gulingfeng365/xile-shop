import test from 'node:test';
import assert from 'node:assert/strict';
import {physique,endurance,resolveEffort,contestRating} from '../site/city2d-body.js';
import {create,advance,act} from '../development/society/model.mjs';
test('Fitness controls speed, duration and recovery. Wounds and exertion lower contest scores.',()=>{
 const low={fitness:30},high={fitness:90},hurt={...high,health:45};
 const a=endurance(low,0),b=endurance(high,0);
 assert.ok(a.speed<b.speed&&a.remaining<b.remaining&&a.recovery<b.recovery);
 assert.ok(physique(hurt).run<b.run);
 assert.ok(contestRating(low,0)<contestRating(high,0));
 assert.ok(contestRating(hurt,0)<contestRating(high,0));
 const before=contestRating(low,0);
 resolveEffort(low,0,true);
 resolveEffort(low,5*50000,true);
 resolveEffort(low,10*50000,true);
 assert.ok(endurance(low,11*50000).winded);
 assert.ok(contestRating(low,11*50000)<before);
 resolveEffort(low,11*50000,false);
 assert.ok(contestRating(low,40*50000)<before); // a prolonged effort does not recover in 29 seconds
 assert.equal(contestRating(low,160*50000),before)
});
test('Effort charges only server time, cannot duplicate, without treating a disconnected runner as resting',()=>{
 const s=create(0),run=()=>act(s,'a',{type:'stride',run:true,reserve:999,seconds:100000});
 run();run();
 const p=s.people.a;
 assert.equal(p.runSeconds,0);
 advance(s,3000000);run();
 assert.equal(p.runSeconds,6);
 assert.ok(endurance(p,s.now).ratio<1);
 assert.throws(()=>act(s,'a',{type:'stride',run:'yes'}));
 advance(s,s.now+100000);
 act(s,'a',{type:'stride',run:false});
 assert.equal(p.runSeconds,8);
 assert.ok(!p.effort.running)
})
