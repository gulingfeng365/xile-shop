import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,command} from './xl32-fixture.mjs';
import {expressPlan,expressStops,expressJourney,confirmedContinuation,dwellMs} from '../site/city2d-rail-express.js';
import {railwayElapsed} from '../site/city2d-rail-resume.js';
const rail=(op,fields)=>command(op,{type:'railLife',...fields});
const ticket=({service,terminal,legs:[{line,from,to}]})=>rail('board',{from,to,line:line.name,service,terminal});
const onward=j=>rail('onward',{journey:j.id});
const alight=j=>rail('arrive',{journey:j.id,line:j.line});

test('all 90 ordered station pairs use physical adjacent segments and symmetric schedules',()=>{
 assert.equal(expressStops.length,10);
 for(const a of expressStops)for(const b of expressStops){
  const plan=expressPlan(a,b);
  if(a===b){assert.equal(plan,null);continue}
  assert.equal(plan.duration,expressPlan(b,a).duration);
  let at=a,end=0;
  for(const leg of plan.legs){
   assert.equal(leg.from,at);assert.ok(leg.line.path.includes(at)&&leg.line.path.includes(leg.to));
   assert.equal(leg.depart,end?end+dwellMs:0);
   end=leg.arrive;at=leg.to;
  }
  assert.equal(at,b);
 }
});
for(const stops of [expressStops,[...expressStops].reverse()])test(stops[0]+' 全程检票、经停、续乘、重复请求及终点下车',async t=>{
 const {db,req,clock,gate,env}=await fixture();t.after(()=>db.close());
 const plan=expressPlan(stops[0],stops.at(-1));
 const first=ticket(plan);
 assert.equal((await req(first)).status,409);
 env.XL32_RAIL='isolated-v1';
 assert.equal((await req(first)).status,409);
 gate(plan.origin);
 assert.equal((await req({...first,to:plan.terminal})).status,409);
 let reply=await req(first);assert.equal(reply.status,200,reply.error);
 const start=clock.motionMs;
 for(const [index,leg] of plan.legs.entries()){
  const j=reply.me.railJourney;
  assert.equal(expressJourney(j,2).index,index);
  assert.equal(j.departMotion,start+leg.depart);
  assert.equal(j.arriveMotion,start+leg.arrive);
  assert.equal(j.line,leg.line.name);
  assert.equal((await req()).me.railJourney.id,j.id);
  clock.motionMs=j.arriveMotion-1;
  assert.equal((await req(onward(j))).status,409);
  assert.equal((await req(alight(j))).status,409);
  clock.motionMs++;
  if(index===plan.legs.length-1){
   assert.equal((await req(onward(j))).status,409);
   const done=await req(alight(j));assert.equal(done.status,200,done.error);
   assert.equal(done.me.railJourney,undefined);assert.equal(done.me.railHistory[0].to,plan.terminal);
   assert.equal(done.me.railHistory.length,9);assert.equal(done.balance,30);break;
  }
  const a=onward(j);
  assert.equal((await req({...a,generation:1})).status,409);
  reply=await req(a);assert.equal(reply.status,200,reply.error);
  assert.ok(confirmedContinuation(j,reply.me));assert.equal((await req(a)).replay,true);
  assert.equal((await req(onward(j))).status,409);
  assert.equal(railwayElapsed(reply.me.railJourney,clock.motionMs),null);
 }
});
test('midline origin and early exit after a long background interval',async t=>{
 const {db,req,clock,gate,env}=await fixture();t.after(()=>db.close());
 env.XL32_RAIL='isolated-v1';
 const plan=expressPlan(expressStops[3],expressStops[8]);
 gate(plan.origin);
 const initial=await req(ticket(plan));assert.equal(initial.status,200,initial.error);
 const j=initial.me.railJourney;
 clock.motionMs+=plan.duration+2000;
 const next=await req(onward(j));assert.ok(confirmedContinuation(j,next.me));
 assert.ok(next.me.railJourney.arriveMotion<clock.motionMs);
 const done=await req(alight(next.me.railJourney));
 assert.equal(done.me.railHistory[0].to,expressStops[5]);
 assert.equal((await req(onward(next.me.railJourney))).status,409);
});
test('stop request survives reload, can be cancelled and blocks continuation',async t=>{
 const {db,req,clock,gate,env}=await fixture();t.after(()=>db.close());
 env.XL32_RAIL='isolated-v1';
 const plan=expressPlan(expressStops[1],expressStops[5]);
 gate(plan.origin);
 const first=await req(ticket(plan));
 const j=first.me.railJourney;
 const stop=value=>rail('requestStop',{journey:j.id,stop:value});
 assert.equal((await req(stop(true))).status,200);
 assert.equal((await req()).me.railJourney.stopRequested,true);
 assert.equal((await req(stop(false))).me.railJourney.stopRequested,false);
 assert.equal((await req(stop(true))).status,200);
 clock.motionMs=j.arriveMotion;
 assert.equal((await req(stop(false))).status,409);
 assert.equal((await req(onward(j))).status,409);
 const done=await req(alight(j));
 assert.equal(done.me.railHistory[0].to,j.to);
});
