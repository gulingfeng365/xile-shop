import test from 'node:test';
import assert from 'node:assert/strict';
import {Channel} from '../src/channel.mjs';

const me={alias:'me',x:1,y:1,vehicle:false},other={...me,alias:'peer'};
const base={generation:'abc',epoch:'area',type:'full',number:1,at:1,base:0,version:1,ack:0,self:me,up:[other],remove:[]};
function mock(mode='display'){
 const sent=[],display=[],sockets=[],timers=new Map();let at=0,ok=true;
 const c=new Channel({mode,authorized:()=>ok,display:x=>display.push(x),rand:()=>.5,
  now:()=>at,open(){
   const s={send:data=>sent.push(JSON.parse(data)),close(){this.closed=true},
    put:q=>s.onmessage?.({data:JSON.stringify(q)})};
   sockets.push(s);return s;
  },timer:(f,dt)=>{timers.set(f,at+dt);return f},clear:f=>timers.delete(f)});
 function advance(dt){
  at+=dt;
  for(const [f,d] of [...timers.entries()])if(d<=at){timers.delete(f);f()}
 }
 return {c,sent,timers,display,sockets,advance,deny:()=>ok=false};
}
test('off makes no socket, shadow leaves legacy display, stop disposes listeners and timers',()=>{
 const {c,sent,timers,sockets,display}=mock('shadow');
 assert.equal(c.start(),false);assert.equal(sockets.length,0);
 assert.ok(c.start(true));assert.equal(c.start(true),false);
 const [s]=sockets;s.onopen();s.put(base);assert.equal(c.views.size,1);
 assert.equal(sent.length,1);assert.deepEqual(display,[]);
 c.stop();c.stop();assert.equal(timers.size,0);
 assert.equal(s.onmessage,null);assert.ok(s.closed);assert.deepEqual(display,[]);
});
test('full gates display, gap asks once, no partial update, late stale frame ignored, revoked login stops',()=>{
 const {c,sockets,sent,display,timers}=mock();
 c.start(true);const [s]=sockets;s.onopen();
 assert.deepEqual(display,[]);assert.equal(c.send({}),false);
 s.put(base);assert.deepEqual(display,['realtime']);
 const hole={...base,type:'delta',base:2,number:3,up:[],remove:['peer']};
 s.put(hole);s.put(hole);
 assert.equal(sent.filter(q=>q.type==='resync').length,1);
 assert.equal(c.views.size,1);assert.equal(c.send({}),false);
 s.put({...base,number:4,up:[]});s.put(hole);s.put({...base,generation:'old',number:8});
 assert.equal(c.number,4);assert.equal(c.views.size,0);
 assert.equal(c.send({seq:2,dx:0,dy:1,run:false}),1);
 assert.equal(sent.at(-1).seq,1);
 s.put({...base,type:'delta',base:4,number:5,ack:1});
 assert.equal(c.views.size,1);
 s.put({type:'revoke',generation:'abc',reason:'access'});
 assert.equal(timers.size,0);assert.equal(c.views.size,0);assert.deepEqual(display,['realtime','legacy']);
});
test('detect half-open, resume from the last number, old socket cannot repaint, no reconnect after logout',()=>{
 const {c,sockets,sent,advance,display,timers,deny}=mock();
 c.start(true);const [s]=sockets;s.onopen();s.put(base);
 const old=s.onmessage;
 advance(2500);advance(80);s.put({type:'pong',generation:'abc',nonce:1,at:2530});assert.equal(c.round,80);
 advance(8000);assert.equal(c.state,'retry');
 advance(299);assert.equal(sockets.length,1);
 advance(1);const next=sockets[1];next.onopen();
 assert.deepEqual(sent.at(-1),{type:'resume',version:1,last:1});
 next.put({...base,generation:'next'});old({data:JSON.stringify({...base,number:2})});
 assert.equal(c.handle,'next');
 deny();advance(500);assert.equal(c.state,'off');assert.equal(timers.size,0);
 assert.deepEqual(display,['realtime','legacy','realtime','legacy']);
});
test('broken data, stale ack, duplicate ID, slow transport and unfilled gap have bounded cleanup',()=>{
 for(const fault of ['slow','malformed','ack','identity','gap']){
  const {c,sockets,advance,timers}=mock();
  c.start(true);const [s]=sockets;s.onopen();s.put(base);
  if(fault==='slow'){s.bufferedAmount=70000;assert.equal(c.send({}),false)}
  else if(fault==='malformed')s.put({...base,number:2,up:[other,other]});
  else if(fault==='ack')s.put({...base,number:2,ack:100});
  else if(fault==='identity')s.put({...base,number:2,self:other,up:[]});
  else{s.put({...base,type:'delta',number:3});advance(3500)}
  assert.ok(s.closed);c.stop();assert.equal(timers.size,0);
 }
});

test('re-authorize a paused driver, but never reconnect a rejected passenger',()=>{
 for(const reason of ['unavailable','denied']){
  const {c,sockets,advance,sent}=mock();
  c.start(true);const [s]=sockets;
  s.onopen();s.put({...base,self:{...me,vehicle:true}});
  c.send({steer:0,throttle:1,brake:false});
  s.put({type:'revoke',generation:'abc',reason});
  assert.equal(c.state,reason==='unavailable'?'retry':'off');
  advance(301);
  assert.equal(sockets.length,reason==='unavailable'?2:1);
  if(reason==='unavailable'){
   sockets[1].onopen();sockets[1].put({...base,generation:'next',self:{...me,vehicle:true}});
   assert.equal(c.state,'live');assert.equal(c.sequence,0);
   assert.equal(sent.filter(q=>q.type==='input').length,1);
  }
  c.stop();
 }
});
