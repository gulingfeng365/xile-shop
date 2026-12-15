import assert from 'node:assert/strict';
import {test} from 'node:test';
import w,{snapshot} from './worker.mjs';
const base=Date.UTC(2026,11,14);
const clock=(h,m=0)=>({ok:true,scope:'transit-npc',revision:1,rate:0,paused:true,offsetMinutes:480,worldMs:base+(h-8)*3600000+m*60000});
test('150 actual directory UIDs, frozen time is stable, projected rest and known weekday shift',()=>{
 const night=snapshot(clock(2)),shift=snapshot(clock(9));
 assert.equal(night.residents.length,150);
 assert.equal(night.residents[0].activity,'rest');
 assert.equal(shift.residents[147].activity,'duty');
 assert.equal(shift.residents[147].current.place,'shop');
 assert.equal(shift.residents[148].current.place,'bank');
 assert.deepEqual(shift,snapshot(clock(9)));
 assert.equal(night.residents[0].tomorrow,false);
 assert.equal(snapshot(clock(23,59)).residents[147].tomorrow,true);
});
test('duty is not invented for ordinary residents or claimed for weekend visits',()=>{
 const sat={...clock(9),worldMs:clock(9).worldMs+5*86400000};
 assert.equal(snapshot(clock(9)).residents[0].nextDuty,null);
 assert.equal(snapshot(sat).residents[147].nextDuty.day,2);
 assert.notEqual(snapshot(sat).residents[147].activity,'duty');
});
test('game API uses only authoritative clock, unknown options fail, unavailable does not guess',async()=>{
 const get=new Request('https://xn--fjqs1p.shop/api/world/neighbors-schedule');
 const env={WORLD_CLOCK:{fetch:async r=>{
  assert.equal(new URL(r.url).pathname,'/api/world/clock');assert.equal(r.method,'GET');assert.equal(r.headers.get('cookie'),null);
  return Response.json(clock(9));}}};
 const reply=await w.fetch(get,env);assert.equal(reply.status,200);assert.equal((await reply.json()).residents[147].activity,'duty');
 assert.equal((await w.fetch(get,{})).status,503);
 assert.equal((await w.fetch(new Request(get.url+'?now=9'),env)).status,400);
 assert.equal((await w.fetch(new Request(get.url,{method:'POST'}),env)).status,405);
 assert.throws(()=>snapshot({...clock(8),paused:false}));
});
