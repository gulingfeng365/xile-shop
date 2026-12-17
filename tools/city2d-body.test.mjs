import test from 'node:test';
import assert from 'node:assert/strict';
import {physique,endurance,resolveEffort,contestRating,outdoorRunScale} from '../site/city2d-body.js';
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
 const stop=Math.ceil(a.remaining);
 for(let t=4;t<stop;t+=4)resolveEffort(low,t*50000,true);
 assert.ok(endurance(low,stop*50000).winded);
 assert.ok(contestRating(low,stop*50000)<before);
 resolveEffort(low,stop*50000,false);
 assert.ok(contestRating(low,(stop+29)*50000)<before); // still recovering after full exertion
 assert.equal(contestRating(low,(stop+Math.ceil(a.capacity*5/a.recovery)+12)*50000),before)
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
test('Normal fitness starts near 12 km/h at full reserve, without changing the distance budget',()=>{
 const normal=physique({fitness:50},0);
 const weak=physique({fitness:10},0),strong=physique({fitness:100},0);
 const kmh=normal.run*outdoorRunScale/24*3.6;
 assert.ok(kmh>=11.5 && kmh<=12.5);
 assert.equal(normal.walk,155);
 assert.equal(weak.sprintUnits/24,1000);
 assert.equal(strong.sprintUnits/24,3000);
})
