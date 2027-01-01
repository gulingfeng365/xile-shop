import test from 'node:test';
import assert from 'node:assert/strict';
import {isolated,member,greet,intent} from '../fixtures/connection.mjs';
import {MAX_UP} from '../src/protocol.mjs';

test('only an authenticated same world, same floor, same room can connect',()=>{
 const a=member('a',{room:'hall:2'}),r=isolated(a);
 for(const patch of [{room:'hall:1'},{room:'else:2'},{room:'hall:0'},{room:'hall:37'},{world:'else'},
  {alias:'a b'},{life:0},{expires:999},{allowed:false},{active:false},{x:840},{y:-1},{x:NaN},
  {vehicle:true,canRide:true},{vehicle:true}]){
  assert.throws(()=>r.join({...a,...patch}),/denied/);
 }
 assert.throws(()=>isolated().join(member('q',{vehicle:true})),/denied/);
 const one=r.join(a),two=r.join(member('b',{room:'hall:2',private:'hidden'}));
 r.region.broadcast();r.region.broadcast();
 assert.equal(one.number,2);assert.equal(two.number,1);
 assert.deepEqual(one.wire.frames[1].up,[{alias:'b',x:433,y:222,vehicle:false}]);
 assert.deepEqual(two.wire.frames[0].up.map(p=>p.alias),['a']);
 assert.doesNotMatch(JSON.stringify(one.wire.frames),/lease-|hidden|hall/);
 r.region.revoke(two.actor.handle);r.region.broadcast();
 assert.equal(two.wire.reason,'access');
 assert.deepEqual(one.wire.frames.at(-1).remove,['b']);
});
test('generation fencing, old connection, idempotent cleanup, full resume and snapshot repair',()=>{
 const r=isolated(),a=r.join(member()),b=r.join(member(),{...greet,type:'resume',last:818});
 assert.equal(a.wire.reason,'replaced');
 assert.notEqual(a.generation,b.generation);
 assert.equal(b.wire.frames[0].base,0);
 assert.equal(r.send(a,intent(a,1)),false);
 assert.equal(r.send(b,intent(b,2)),true);
 assert.equal(r.send(b,{type:'resync',generation:b.generation,last:0,nonce:9}),true);
 assert.equal(b.wire.frames[1].type,'full');
 assert.equal(r.send(b,intent(b,2)),false);
 assert.equal(b.wire.reason,'input');r.region.close(b);
 const c=r.join(member());
 assert.equal(r.send(c,intent(b,3,{last:0})),false);
 assert.equal(r.region.members.size,0);
 assert.equal(r.region.stats.inputs,1);
});
test('read-only inputs cannot move a grant or inject coordinates, room or car keys',()=>{
 const r=isolated(),q=member(),c=r.join(q);
 assert.ok(r.send(c,intent(c,123)));r.region.broadcast();
 assert.deepEqual(c.actor,q);assert.equal(c.number,1);
 assert.equal(r.region.confirm(c,{...q,x:901}),false);
 assert.ok(r.region.confirm(c,{...q,version:2,x:501}));
 r.region.broadcast();assert.equal(c.wire.frames.at(-1).self.x,501);
 assert.equal(r.region.confirm(c,{...q,version:3,room:'club:2'}),false);
 assert.equal(c.wire.reason,'access');
 for(const patch of [{x:24},{room:'club:2'},{alias:'b'},{seq:-1},{seq:1.5},{throttle:1},
  {dx:1.01},{dy:null},{type:'__proto__'},{run:1},{last:3},{now:1}]){
  const a=r.join(q);
  assert.equal(r.send(a,intent(a,1,patch)),false);
 }
 const v=r.join(member('car',{vehicle:true,canRide:true}));
 assert.equal(r.send(v,intent(v,1)),false);
});
test('strict byte limit, malformed frames, version and rate close without retaining state',()=>{
 const r=isolated();
 for(const raw of [null,[],{...greet,version:99},{...greet,last:1},{...greet,actor:'a'},
  'bad','1','null',' '.repeat(MAX_UP+1),'字'.repeat(500),new Uint8Array([1])]){
  const c=r.join(member(),null);
  assert.equal(r.region.receive(c,typeof raw==='string'||raw instanceof Uint8Array?raw:JSON.stringify(raw)),false);
  assert.ok(c.closed);
 }
 const c=r.join(member());
 for(let i=1;i<50;i++)r.send(c,intent(c,i));
 assert.equal(c.wire.reason,'rate');assert.equal(r.region.connections.size,0);
});
test('leases and handshake expire on monotonic time even with a paused or reversed wall clock',()=>{
 let active=true;
 const r=isolated(member(),{current:()=>active});
 const c=r.join(member('a')),d=r.join(member('b'),null);
 r.wall(-1000);r.advance(3000);r.region.expire();
 assert.ok(d.closed);assert.ok(!c.closed);
 const ping={type:'ping',last:c.number,generation:c.generation,nonce:2};
 r.send(c,ping);assert.equal(c.wire.frames.at(-1).nonce,2);
 r.advance(12000);r.region.expire();assert.ok(c.closed);
 const e=r.join(member('c',{expires:1000}));
 r.wall(-100);r.advance(1000);r.region.expire();assert.ok(e.closed);
 const f=r.join(member('d'));active=false;
 assert.equal(r.send(f,intent(f,1)),false);
 assert.equal(f.wire.reason,'access');
});
