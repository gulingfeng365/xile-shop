import assert from 'node:assert/strict';
import test from 'node:test';
import {campusFederalBus,campusFederalFinderStatus} from '../site/city2d-campus-federal-bus.js';

test('exact surveyed Campus 2 stops never imply an operating service',()=>{
 const [a,b]=campusFederalBus.stops.map(p=>p.name);
 const query=(name,services)=>campusFederalFinderStatus(name,()=>services);
 for(const name of [a,b]){
  assert.equal(query(name,[]),'campus-unconfirmed');
  assert.equal(query(name,[{line:{mode:'公交',route:'other'},from:a,to:b}]),'campus-unconfirmed');
  assert.equal(query(name,[{line:{mode:'公交',route:campusFederalBus.key},from:a,to:'未登记站'}]),'campus-unconfirmed');
  assert.equal(query(name,[{line:{mode:'公交',route:campusFederalBus.key},from:a,to:b}]),null);
 }
 assert.equal(campusFederalFinderStatus('总统府',()=>{throw Error('must not look up unrelated service')}),null);
});
