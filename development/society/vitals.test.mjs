import assert from 'node:assert/strict';
import test from 'node:test';
import {actorVitals,applyVitalEvent,applyVitalProtection,recoverVitals,resetVitalLife} from './vitals.mjs';

test('legacy actor records get matching, nonmutating health and shield projections',()=>{
 const npc={fitness:20,health:61}, person={fitness:80};
 assert.equal(actorVitals(npc).health,61);assert.equal(actorVitals(npc).injury,'light');
 assert.equal(actorVitals(npc).shield,24);
 assert.equal(actorVitals(person).shield,36);assert.equal(actorVitals(person).health,100);
 assert.deepEqual(person,{fitness:80});assert.deepEqual(npc,{fitness:20,health:61});
});
test('shield and gear durability drain first; the same gear cannot reset durability',()=>{
 const p={};
 applyVitalProtection(p,{key:'fixture-gear',durability:15,max:15});
 const r=applyVitalEvent(p,{kind:'contact',points:20,strength:50});
 assert.equal(r.before.shield,45);assert.equal(r.shieldLost,21);assert.equal(r.healthLost,0);
 assert.equal(r.after.protection.durability,0);
 assert.equal(applyVitalProtection(p,{key:'fixture-gear',durability:15,max:15}).vitals.shield,24);
 assert.equal(applyVitalProtection(p,null).previous.durability,0);
});
test('contact scales gently with the strength statistic and simulates progressive injury',()=>{
 const a={},b={};
 assert.ok(applyVitalEvent(a,{kind:'contact',points:14,strength:90}).shieldLost>
  applyVitalEvent(b,{kind:'contact',points:14,strength:15}).shieldLost);
 const p={};
 const first=applyVitalEvent(p,{kind:'criticalScene',points:24});
 assert.equal(first.after.shield,0);assert.equal(first.transition,'light');
 assert.equal(applyVitalEvent(p,{kind:'environment',points:53}).transition,'severe');
 assert.equal(applyVitalEvent(p,{kind:'environment',points:40}).transition,'dead');
 assert.equal(applyVitalEvent(p,{kind:'environment',points:40}).transition,null);
 assert.equal(recoverVitals(p,{health:100,shield:100}).health,0);
 assert.equal(resetVitalLife(p).health,100);
});
test('water hazards and care have their own queues; health restores without repairing gear',()=>{
 const p={};applyVitalProtection(p,{key:'fixture-gear',max:12,durability:5});
 const water=applyVitalEvent(p,{kind:'submersion',points:35});
 assert.equal(water.shieldLost,0);assert.equal(water.healthLost,35);
 const fix=recoverVitals(p,{health:18,shield:7});
 assert.equal(fix.health,83);assert.equal(fix.protection.durability,5);
 const safety=applyVitalEvent(p,{kind:'environment',points:100,healthFloor:10});
 assert.equal(safety.after.health,18);
});
