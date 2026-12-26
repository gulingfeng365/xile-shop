import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,command} from './xl32-fixture.mjs';
import {expressLines,expressPlan,dwellMs} from '../site/city2d-rail-express.js';
import {expressDeparture,headwayMs} from '../site/city2d-rail-timetable.js';

const rail=(op,fields)=>command(op,{type:'railLife',...fields});
const board=(leg,service,terminal,train)=>rail('board',{
 from:leg.from,to:leg.to,line:leg.line.name,service,terminal,departureId:train.id
});
test('按行车时钟检票，同车各站发车时刻一致，共线区间同向列车无重叠',()=>{
 assert.ok(expressLines.length);
 const slots=new Map();
 for(const {forward,reverse,path} of expressLines){
  for(const [service,stops] of [[forward,path],[reverse,[...path].reverse()]]){
   const plan=expressPlan(stops[0],stops.at(-1),service);
   const train=expressDeparture(service,stops[0],33000000000);
   for(const leg of plan.legs){
    const depart=train.start+leg.depart;
    const at=t=>expressDeparture(service,leg.from,t);
    assert.equal(at(depart-dwellMs-1).boarding,false);
    assert.equal(at(depart-dwellMs).boarding,true);
    assert.equal(at(depart-1).id,train.id);
    assert.equal(at(depart).depart,depart+headwayMs);
    assert.ok(leg.arrive-leg.depart+dwellMs<headwayMs);
    if(leg.line.name==='G102'){
     if(!slots.has(leg.from))slots.set(leg.from,[]);
     slots.get(leg.from).push({t:depart%headwayMs,ms:leg.arrive-leg.depart});
    }
   }
   assert.equal(expressDeparture(service,stops.at(-1),train.start),null);
  }
 }
 assert.equal(slots.size,2);
 for(const times of slots.values()){
  assert.equal(times.length,expressLines.length);
  times.sort((a,b)=>a.t-b.t);
  for(const [i,{t,ms}] of times.entries()){
   const gap=(times[i+1]?.t??times[0].t+headwayMs)-t;
   assert.ok(gap>=ms+dwellMs);
   if(times.length===3)assert.equal(gap,headwayMs/3);
  }
 }
});
test('两位乘客从不同站登上同一班车，过期或伪造车次无法检票',async t=>{
 const {db,req,clock,env,gate}=await fixture();
 t.after(()=>db.close());
 env.XL32_RAIL='timetable-v1';
 const {forward,path}=expressLines[0],terminal=path.at(-1);
 const {legs}=expressPlan(path[0],terminal,forward);
 const train=expressDeparture(forward,path[0],clock.motionMs+headwayMs);
 function advance(ms){
  clock.worldMs+=Math.round((ms-clock.motionMs)*clock.rate);
  clock.motionMs=ms;
 }
 const ticket=()=>board(legs[0],forward,terminal,train);
 gate(path[0]);
 advance(train.opens-1);
 assert.equal((await req({...ticket(),useTimetable:false})).status,409);
 advance(train.opens);
 clock.paused=true;
 assert.notEqual((await req(ticket())).status,200);
 clock.paused=false;
 assert.equal((await req({...ticket(),departureId:'G901@0'})).status,409);
 const first=ticket(),r=await req(first);
 assert.equal(r.status,200,r.error);
 const j=r.me.railJourney;
 assert.equal(j.departMotion,train.depart);
 advance(train.depart);
 gate(path[0],1);
 assert.equal((await req(ticket(),1)).status,409);
 assert.equal((await req(first)).replay,true);
 advance(j.arriveMotion);
 gate(path[1],1);
 const second=await req(board(legs[1],forward,path[2],train),1);
 assert.equal(second.status,200,second.error);
 const through=await req(rail('onward',{journey:j.id,line:j.line}));
 const a=through.me.railJourney,b=second.me.railJourney;
 assert.equal(a.express.departureId,b.express.departureId);
 assert.notEqual(a.express.run,b.express.run);
 assert.equal(a.departMotion,b.departMotion);
 assert.equal(a.arriveMotion,b.arriveMotion);
 assert.equal(a.departMotion,j.arriveMotion+dwellMs);
});

test('站内倒计时仅在检票期返回车次，关窗后停止更新',async t=>{
 const {showExpressGate}=await import('../site/city2d-rail-timetable.js');
 t.mock.timers.enable({apis:['setTimeout']});
 const {forward,path}=expressLines[0],plan=expressPlan(path[0],path.at(-1),forward);
 const train=expressDeparture(forward,path[0],33000000000+headwayMs);
 let now=train.opens-500;
 const dialog={open:true};
 const button={textContent:'乘车',isConnected:true,closest:()=>dialog};
 const read=showExpressGate(button,plan,()=>now);
 assert.equal(read(),null);
 assert.equal(button.disabled,true);
 now=train.opens;t.mock.timers.tick(250);
 assert.equal(read(),train.id);
 assert.equal(button.disabled,false);
 now=train.depart;t.mock.timers.tick(250);
 assert.equal(read(),null);
 assert.equal(button.disabled,true);
 const label=button.textContent;
 dialog.open=false;now+=headwayMs-dwellMs;t.mock.timers.tick(250);
 assert.equal(button.textContent,label);
});

test('换乘建议仅选检票时间充足的班次，错过后顺延一班',async()=>{
 const {timedConnections}=await import('../site/city2d-rail-timetable.js');
 const {forward,path}=expressLines[0];
 const out=expressPlan(path[0],path[2],forward);
 const back=expressPlan(path[2],path[0]);
 const start=33000000000;
 const {legs,elapsed}=timedConnections([out,back],start);
 assert.ok(legs[1].train.opens>=legs[0].arrival);
 assert.ok(legs[1].wait<=headwayMs+dwellMs);
 assert.equal(elapsed,out.duration+back.duration+legs[0].wait+legs[1].wait);
 const next=timedConnections([out,back],legs[0].train.depart);
 assert.equal(next.arrival,legs[1].arrival+headwayMs);
 assert.equal(timedConnections([out,out],start),null);
 assert.equal(timedConnections([out],null),null);
});
