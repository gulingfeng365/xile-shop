import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {world} from '../fixtures/guests.mjs';
import {edge} from '../fixtures/miniflare.mjs';
import {member,greet} from '../fixtures/connection.mjs';
import {ownerGate} from '../src/world63.mjs';

const until=async fn=>{
 for(let i=0;i<200;i++){if(fn())return;await delay(10)}
 throw Error('missing workerd message');
};
test('same-origin Worker and two distinct private area objects via real WebSocketPair, with original login',
 {skip:process.env.XLRT_REAL!=='1',timeout:35000},async t=>{
 const w=world(),p={room:'hall:1'},a=await w.add(p),b=await w.add(p),d=await w.add({room:'hall:2'});
 const grants=new Map([a,b,d].map((u,i)=>[u.id,member(u.alias,{x:350,y:220,room:i===2?'hall:2':'hall:1',expires:Date.now()+20000})]));
 const gate=ownerGate(({uid})=>grants.get(uid));let reads=0;
 const {mf,hash,bytes}=await edge(async req=>{
  reads++;const result=await gate(req,w.env);
  return typeof result==='number'?new Response(null,{status:result}):Response.json(result);
 });
 const sockets=new Set();
 t.after(async()=>{for(const s of sockets)try{s.close()}catch{}await mf.dispose();w.close()});
 const upgrade=req=>mf.dispatchFetch(req.url,{headers:Object.fromEntries(req.headers)});
 const join=async(u,hello=greet)=>{
  const reply=await upgrade(u.upgrade());
  assert.equal(reply.status,101);
  const frames=[],ws=reply.webSocket;sockets.add(ws);
  ws.accept();ws.addEventListener('message',ev=>frames.push(JSON.parse(ev.data)));
  const send=q=>ws.send(JSON.stringify(q));
  send(hello);await until(()=>frames.length);
  assert.equal(frames[0].type,'full');
  return {frames,ws,send,gen:frames[0].generation};
 };
 assert.equal((await upgrade(a.upgrade({origin:'https://other.invalid'}))).status,403);
 assert.equal(reads,0);
 assert.equal((await upgrade(a.upgrade({cookie:''}))).status,401);
 const initial=w.writes();
 const one=await join(a),two=await join(b),three=await join(d);
 await until(()=>one.frames.length===2);
 assert.deepEqual(one.frames[1].up.map(x=>x.alias),[b.alias]);
 assert.deepEqual(two.frames[0].up.map(x=>x.alias),[a.alias]);
 assert.deepEqual(three.frames[0].up,[]);
 assert.equal(one.frames[0].epoch,two.frames[0].epoch);
 assert.notEqual(two.frames[0].epoch,three.frames[0].epoch);
 const msg={type:'input',generation:one.gen,seq:1,last:2,dx:0,dy:1,run:false};
 one.send(msg);one.send(msg);
 await until(()=>one.frames.at(-1).type==='revoke');
 assert.equal(one.frames.at(-1).reason,'input');
 await until(()=>two.frames.length>1);
 assert.deepEqual(two.frames[1].remove,[a.alias]);
 const again=await join(a,{type:'resume',version:1,last:2});
 assert.notEqual(again.gen,one.gen);assert.deepEqual(again.frames[0].up.map(x=>x.alias),[b.alias]);
 const latest=await join(a);
 await until(()=>again.frames.at(-1).type==='revoke');
 assert.equal(again.frames.at(-1).reason,'replaced');
 latest.send({type:'ping',last:1,generation:latest.gen,nonce:23});
 await until(()=>latest.frames.at(-1).type==='pong');
 assert.equal(latest.frames.at(-1).nonce,23);
 latest.ws.send('字'.repeat(350));await until(()=>latest.frames.at(-1).type==='revoke');
 assert.equal(latest.frames.at(-1).reason,'invalid');
 assert.equal(three.frames.length,1);assert.equal(w.writes(),initial);
 assert.equal(reads,6);
 t.diagnostic(JSON.stringify({worker:hash,bytes,reads,areas:2,writes:w.writes()-initial}));
});
