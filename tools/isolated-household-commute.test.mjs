import test from 'node:test';
import assert from 'node:assert/strict';
import {isolatedHouseholdCommute} from './isolated-household-commute.mjs';
import {identity,routinePhase} from '../site/city2d-routine.js';
import {activeDepotTitle} from '../site/city2d-depot-title.js';
import {national} from '../site/city2d-grid.js';

(national?test:test.skip)('one job shift, a certified bus without a car, and optional private travel only with the current title and parked instance',()=>{
 const schedule=identity('civic-51');
 const worldMs=Array.from({length:24*60},(_,i)=>i*60000).find(ms=>routinePhase(schedule,ms).index===0);
 assert.ok(Number.isSafeInteger(worldMs));
 const choose=isolatedHouseholdCommute(),start={worldMs,roadPhase:0,rate:1.5,wantsCar:true};
 const bus=choose(start);
 assert.equal(bus.state,'bus-and-walk',JSON.stringify(bus));
 assert.equal(bus.home,'road-966626542');
 assert.equal(bus.work,'district-0-10');
 assert.equal(bus.route,'xuelin-civic:03');
 assert.deepEqual([bus.from,bus.to],['学林路站','市政厅东站']);
 assert.ok(bus.walkToUnits>500&&bus.walkAfterUnits>5000);
 assert.ok(bus.boards>=bus.waitAt&&bus.alights>bus.boards&&bus.shiftAt>=bus.arrival);
 assert.equal(bus.shiftAt,worldMs+routinePhase(schedule,worldMs).remainingMs);
 // Read-only existing vehicle fixtures, not registration commands or grants.
 const person={actor:'isolated-existing-driver',scope:'a'.repeat(64),cid:'isolated-cid'};
 const existing={city:0,model:0,purchased:1,insuredUntil:worldMs+60000,plate:'杏·00001',vehicleInstanceId:'isolated-existing-instance'};
 const snapshot={me:{cid:person.cid,caravan:existing},now:worldMs};
 const {key}=activeDepotTitle(snapshot,()=>true);
 const parked={actor:person.actor,scope:person.scope,title_key:JSON.stringify([key,existing.vehicleInstanceId,person.cid]),
  bay_key:'depot:0:freight-apron',occupied:1,x:7895433,y:8349728,heading:0};
 const ready={...start,person,snapshot,parked};
 const raw=JSON.stringify(ready);
 assert.deepEqual(choose(ready),{state:'car-available',pickup:{bay:parked.bay_key},shiftAt:bus.shiftAt});
 assert.equal(JSON.stringify(ready),raw);
 assert.deepEqual(choose({...ready,wantsCar:false}),bus);
 assert.deepEqual(choose({...ready,parked:null}),bus);
 assert.deepEqual(choose({...ready,parked:{...parked,occupied:0}}),bus);
 assert.deepEqual(choose({...ready,parked:{...parked,actor:'someone-else'}}),bus);
 assert.deepEqual(choose({...ready,parked:{...parked,x:parked.x+1}}),bus);
 assert.deepEqual(choose({...ready,person:{...person,cid:'other-life'}}),bus);
 assert.deepEqual(choose({...ready,snapshot:{...snapshot,me:{...snapshot.me,caravan:{...existing,rentedUntil:worldMs}}}}),bus);
 assert.equal(choose({...start,worldMs:bus.shiftAt}).state,'not-commuting');
 assert.equal(choose({...start,worldMs:bus.shiftAt-1}).state,'too-late-for-shift');
});
