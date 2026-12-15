import {test} from 'node:test';
import assert from 'node:assert/strict';
import {create,act,view} from './model.mjs';

test('All 36 shared cabinets preserve ownership, reject stale returns and track trust',()=>{
 for(let firm=0;firm<36;firm++){
  const s=create(1);
  const run=(id,choice,ticket)=>act(s,id,{type:'counter',firm,choice,ticket});
  for(const id of ['a','b','c','d'])run(id,id==='a'?'take':'borrow');
  assert.equal(view(s,'b').firms[firm].onShelf,0);
  assert.throws(()=>run('e','take'));
  assert.throws(()=>run('a','return',2));
  assert.throws(()=>run('a','return',null));
  assert.equal(s.people.a.counterTrust,-3);
  run('a','register',1);
  assert.throws(()=>run('a','register',1));
  run('a','return',1);
  assert.throws(()=>run('a','return',1));
  assert.equal(s.firms[firm].onShelf,1);
  run('a','tidy');
  assert.throws(()=>run('a','tidy'));
  run('a','borrow');assert.throws(()=>run('a','return',1));
  assert.equal(s.people.a.counterTrust,0);
  assert.equal(s.firms[firm].stock,8)
 }
});

test('Lost objects require proximity, can only be collected once, and return after a day',async()=>{
 const {advance}=await import('./model.mjs');
 const s=create(1),spot={room:'street',x:50,y:60};
 act(s,'a',{type:'counter',firm:4,choice:'take'});
 act(s,'a',{type:'setDown',firm:4,ticket:1},null,spot);
 const pick={type:'pickUp',number:1};
 for(const v of [null,{...spot,room:'shop:1'},{...spot,x:300}])
  assert.throws(()=>act(s,'b',pick,null,v));
 act(s,'b',pick,null,spot);
 assert.throws(()=>act(s,'c',pick,null,spot));
 assert.equal(s.people.a.counterTrust,-3);
 assert.ok(s.people.b.carried.found&&!s.people.b.carried.missing);
 act(s,'b',{type:'setDown',firm:4,ticket:1},null,spot);
 advance(s,86400000);
 assert.equal(s.firms[4].onShelf,4);
 assert.deepEqual(s.lostObjects,[])
});
