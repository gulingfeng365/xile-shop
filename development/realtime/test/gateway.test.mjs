import test from 'node:test';
import assert from 'node:assert/strict';
import {origin,world} from '../fixtures/guests.mjs';
import {ownerGate,bounds} from '../src/world63.mjs';
import {realtimeRoute} from '../src/gateway.mjs';
import {isolated,member,intent} from '../fixtures/connection.mjs';

test('three R849 guest sessions through original authorizer and world checks, two rooms, zero shadow writes',async t=>{
 const fixture=world(),{add,db,env}=fixture;t.after(fixture.close);
 const a=await add({room:'hall:2'}),b=await add({room:'hall:2',x:372}),d=await add({room:'hall:3'});
 const actors=new Map(),rooms=new Map(),links=[];
 for(const [i,q] of [a,b,d].entries()){
  const row=db.prepare('SELECT alias,x,y,room FROM society_presence WHERE actor=?').get(q.id);
  assert.equal(row.alias,q.alias);
  actors.set(q.id,member(row.alias,{...row,handle:'grant-'+i,expires:Date.now()+60000}));
 }
 const count=fixture.writes();
 const authorize=ownerGate(({uid})=>actors.get(uid));
 const dispatch=(_,key,p)=>{
  if(!rooms.has(key))rooms.set(key,isolated(p));
  const r=rooms.get(key),c=r.join(p);
  links.push(c);r.region.broadcast();
  return new Response(null,{status:204});
 };
 const off=realtimeRoute({bounds,origin,authorize,dispatch});
 const route=realtimeRoute({bounds,origin,authorize,dispatch,enabled:()=>true});
 const status=async req=>(await route(req,env)).status;
 assert.equal((await off(a.upgrade(),env)).status,404);
 assert.equal(await status(a.upgrade({origin:'https://other.invalid'})),403);
 assert.equal(await status(a.upgrade({Upgrade:''})),426);
 assert.equal(await status(a.upgrade({},'?room=hall:3')),403);
 assert.equal(await status(a.upgrade({cookie:''})),401);
 for(const u of [a,b,d])assert.equal(await status(u.upgrade()),204);
 const [one,two,three]=links;
 assert.equal(rooms.size,2);
 assert.deepEqual([...one.views.keys()],[b.alias]);
 assert.deepEqual([...two.views.keys()],[a.alias]);
 assert.equal(three.views.size,0);
 const r=rooms.get('world63@trial|hall:2');
 for(let i=1;i<=300;i++){
  r.advance(120);
  for(const c of [one,two])assert.ok(r.send(c,intent(c,i)));
  r.region.broadcast();
 }
 assert.equal(fixture.writes(),count);assert.equal(r.region.stats.inputs,600);
 assert.equal(r.region.stats.delta,1);
 actors.get(b.id).allowed=false;
 assert.equal(await status(b.upgrade()),403);
 db.prepare("UPDATE sessions SET expires_at='2000-01-01' WHERE user_id=?").run(a.id);
 assert.equal(await status(a.upgrade()),401);
 for(const r of rooms.values())r.region.stop();
 assert.ok(links.every(c=>c.closed&&c.wire.reason==='disabled'));
 t.diagnostic('3 authenticated guest sessions, 2 exact scopes, 600 intents, 0 extra SQL writes');
});
