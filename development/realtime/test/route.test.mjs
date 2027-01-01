import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Channel} from '../src/channel.mjs';
import {Route} from '../src/route.mjs';
import {Region} from '../src/region.mjs';
import {Handoff} from '../src/handoff.mjs';
import {regionKey} from '../src/access.mjs';
import {testMap as bounds,member,intent,wire,greet} from '../fixtures/connection.mjs';
import {temporaryFence} from '../fixtures/fence.mjs';

function link(){
 const p=member('traveller'),next={...p,x:p.x+bounds.cell,version:2,owner:2};
 const fence=temporaryFence(p),wireOut=wire();
 let t=1;
 const region=q=>new Region({key:regionKey(q,bounds),bounds,current:fence.current,now:()=>t,wall:()=>1});
 const a=region(p),b=region(next),route=new Route(a,p,wireOut),c=route.c;
 const switchGrant=()=>fence.replace({...fence.peek(),actor:next,area:b.key});
 return {a,b,route,c,fence,next,wireOut,switchGrant,advance:n=>t+=n};
}
const resume=JSON.stringify({...greet,type:'resume',last:1});
test('issued transfer retains the transport, waits for the new full, discards old inputs and old outbound data',async()=>{
 const {a,b,route,c,fence,next,wireOut}=link();
 const frames=wireOut.frames,queue=[],reset=[];
 let opens=0;
 const socket={send:data=>queue.push(data),close(){}};
 const ch=new Channel({open:()=>{opens++;return socket},authorized:()=>true,retain:true,mode:'display',
  timer:()=>1,clear:()=>{},onReset:k=>reset.push(k)});
 ch.start(true);socket.onopen();
 assert.ok(route.receive(queue.shift()));
 const pump=()=>{while(frames.length)socket.onmessage({data:JSON.stringify(frames.shift())})};
 pump();assert.equal(ch.state,'live');
 assert.equal(ch.send({dx:1,dy:0,run:false}),1);
 const handoff=new Handoff({owner:fence,check:()=>true,drain:()=>fence.peek().mark,
  stage:({intent,mark})=>({token:intent.token,area:intent.target,mark}),
  resume:(p,q)=>route.move(p,b,q.actor)});
 assert.equal(await handoff.move(a,c,next),'transferred');
 assert.equal(a.connections.size,0);assert.equal(b.connections.size,1);
 assert.equal(b.members.size,0);assert.ok(c.closed);assert.equal(wireOut.reason,undefined);
 assert.throws(()=>c.wire.send('{}'),/retired/);
 pump();assert.equal(ch.state,'shadow');assert.equal(ch.send({dx:1,dy:0,run:false}),false);
 assert.equal(ch.views.size,0);assert.equal(opens,1);
 assert.equal(route.receive(queue.shift()),false);assert.equal(route.discarded,1);
 assert.equal(b.stats.inputs,0);assert.ok(route.receive(queue.shift()));
 pump();assert.equal(ch.state,'live');assert.deepEqual(reset,['transfer']);
 assert.notEqual(ch.handle,c.generation);assert.equal(ch.self.x,next.x);
 assert.equal(ch.send({dx:1,dy:0,run:false}),1);
 assert.ok(route.receive(queue.shift()));assert.equal(b.stats.inputs,1);
 assert.equal(route.receive(JSON.stringify(intent(c,3))),false);
 assert.equal(b.stats.inputs,1);assert.ok(route.c.closed);assert.equal(b.connections.size,0);
});
test('no redirect until fencing, no switched account, fabricated hop, old region or arbitrary target',()=>{
 const {a,b,c,next,route,switchGrant}=link();
 assert.ok(route.receive(JSON.stringify(greet)));
 assert.equal(route.move(c,b,next),false);
 switchGrant();
 for(const patch of [{alias:'other'},{life:2},{handle:'new'},{owner:3},{version:1},{room:'flat:1'},{allowed:false}])
  assert.equal(route.move(c,b,{...next,...patch}),false);
 assert.equal(route.move(c,a,next),false);
 assert.ok(route.move(c,b,next));assert.equal(route.move(c,b,next),false);
 assert.equal(route.receive(JSON.stringify({...greet,type:'resume',target:a.key})),false);
 assert.equal(b.members.size,0);assert.equal(b.connections.size,0);
});
test('missing acknowledgement releases the destination, invalid and abusive pre-resume frames fail closed',()=>{
 for(const kind of ['deadline','ahead','hello','burst','lost']){
  const {b,c,next,route,switchGrant,advance}=link();
  assert.ok(route.receive(JSON.stringify(greet)));
  switchGrant();assert.ok(route.move(c,b,next));
  if(kind==='deadline'){advance(3001);b.expire()}
  if(kind==='lost')route.close();
  if(kind==='ahead')route.receive(JSON.stringify({...greet,type:'resume',last:2}));
  if(kind==='hello')route.receive(JSON.stringify(greet));
  if(kind==='burst')for(let i=0;i<60;i++)route.receive(JSON.stringify(intent(c,i+1)));
  assert.equal(route.receive(resume),false);assert.ok(route.c.closed);
  assert.equal(b.connections.size,0);assert.equal(b.members.size,0);
 }
});
