import test from 'node:test';
import assert from 'node:assert/strict';
import {registeredParkedLocations} from '../site/city2d-depot-title.js';
test('selecting another titled vehicle does not summon an already parked car and scopes cannot inherit',()=>{
 const p=registeredParkedLocations(),one='1'.repeat(64),two='2'.repeat(64);
 p.put(one,'a',{x:30000,y:38000,heading:0});p.put(one,'b',{x:800,y:900,heading:1});
 assert.deepEqual(p.get(one,'b'),{x:800,y:900,heading:1});
 assert.deepEqual(p.get(one,'a'),{x:30000,y:38000,heading:0});
 assert.equal(p.get(null,'a'),null);assert.equal(p.get(two,'a'),null);
 assert.equal(p.get(one,'a'),null);
});
