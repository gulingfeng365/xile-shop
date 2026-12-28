import test from 'node:test';
import assert from 'node:assert/strict';
import {isolated,member,intent} from '../fixtures/connection.mjs';
import {MAX_DOWN} from '../src/protocol.mjs';

const ack=(r,c)=>r.send(c,{type:'pong',nonce:0,generation:c.generation,last:c.number});
test('silent connection stores one repair token, other recipients and receipts continue, latest position only',()=>{
 const r=isolated(member(),{lagLimit:4}),a=r.join(member('a')),b=r.join(member('b')),viewer=r.join(member('v'));
 for(let i=1;i<=42;i++){
  r.advance(40);b.actor.x+=2;r.region.broadcast();
  if(i%2===0){ack(r,b);ack(r,viewer)}
 }
 assert.equal(a.number,4);assert.equal(r.region.deferred.size,1);
 assert.equal(r.region.stats.coalesced,39);
 assert.equal(viewer.number,43);assert.equal(viewer.views.get('b').x,b.actor.x);
 assert.ok(r.region.send(a,{type:'ack',result:'pending',id:'op1'}));
 assert.equal(a.wire.frames.at(-1).id,'op1');
 assert.ok(ack(r,a));r.region.pump();
 const full=a.wire.frames.at(-1);
 assert.equal(full.type,'full');
 assert.equal(full.up.find(q=>q.alias==='b').x,b.actor.x);
 assert.equal(r.region.deferred.size,0);
 assert.equal(r.region.stats.repaired,1);
});
test('buffer and byte limits cannot starve controls or leak a deferred item after timeout',()=>{
 const r=isolated(),c=r.join(member());
 c.wire.bufferedAmount=MAX_DOWN;
 for(let i=0;i<100;i++){r.advance(10);r.region.snapshot(c)}
 assert.equal(r.region.deferred.size,1);
 assert.equal(c.wire.frames.length,1);
 assert.ok(r.send(c,intent(c,1)));assert.equal(r.region.stats.inputs,1);
 r.advance(3000);r.region.expire();
 assert.equal(c.wire.reason,'overload');assert.equal(r.region.deferred.size,0);
 const d=r.join(member());d.wire.bufferedAmount=MAX_DOWN*3;r.region.broadcast();
 assert.equal(d.wire.reason,'overload');
});
test('area frame bucket recovers on refill while a different room is unaffected',()=>{
 const hot=isolated(),cold=isolated();
 const c=hot.join(member()),d=cold.join(member());
 hot.region.delivery.tokens=0;c.actor.x++;
 d.actor.x++;hot.region.broadcast();cold.region.broadcast();
 assert.equal(c.number,1);assert.equal(d.number,2);
 assert.ok(hot.region.send(c,{type:'ack',id:'verified'}));
 hot.advance(10);hot.region.pump();
 assert.equal(c.wire.frames.at(-1).type,'full');assert.equal(c.number,2);
 assert.equal(cold.region.stats.coalesced,0);
});
test('malformed bursts affect only their own connection and do not create extra members',()=>{
 const r=isolated(),c=r.join(member()),d=r.join(member('other'));
 for(let i=1;i<=200;i++)r.send(c,intent(c,i));
 assert.equal(c.wire.reason,'rate');assert.equal(r.region.members.size,1);
 assert.ok(r.send(d,intent(d,1)));assert.equal(r.region.deferred.size,0);
});
