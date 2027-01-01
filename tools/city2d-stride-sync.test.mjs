import test from 'node:test';
import assert from 'node:assert/strict';
import {createStrideSync} from '../site/city2d-stride-sync.js';
import {createEffortDisplay,endurance} from '../site/city2d-body.js';
const tick=50000,base=1802479753842;
const profile={fitness:50,energy:70,health:100,effort:{reserve:0.5,running:true,tired:false,at:base,strain:0}};
const settle=()=>new Promise(r=>queueMicrotask(()=>queueMicrotask(r)));
function game(){
 let t=0,busy=false,hidden=false,seq=0,alerts=0,queue=[],timers=[];
 const ctl=createStrideSync({
  now:()=>t,uuid:()=>('request-'+(++seq)),ready:()=>!busy,hidden:()=>hidden,
  send:op=>new Promise((answer,fail)=>{queue.push({op,answer,fail})}),
  schedule:(cb,delay)=>timers.push({cb,at:t+delay}),wake:()=>{alerts++;ctl.pump(true)}
 });
 return {ctl,queue,busy:q=>busy=q,hide:q=>hidden=q,wakes:()=>alerts,now:()=>t,
  go(ms){t=ms;const due=timers.filter(q=>q.at<=ms);timers=timers.filter(q=>q.at>ms);due.forEach(q=>q.cb())}
 }
}
test('reproduction: busy snapshot during actual stop previously predicted zero; hold at the last running phase',async()=>{
 const g=game(),ui=createEffortDisplay(),at=base+tick;
 g.ctl.input(true,at,true);
 const initial=ui.sample(profile,at,1000,true).reserve;
 const exact=endurance(profile,base+tick*5).reserve;
 assert.ok(initial>0);assert.equal(exact,0);
 const old=ui.sample(profile,base+tick*5,5000,false,{hold:true});
 assert.equal(old.reserve,0); // old running snapshot was still debited while bar said recovery
 const newDisplay=createEffortDisplay();
 newDisplay.sample(profile,at,1000,true);
 g.go(1000);g.busy(true);
 g.ctl.input(false,at+50,true);g.go(5000);
 assert.equal(g.queue.length,0);assert.ok(g.ctl.stopping());
 assert.equal(newDisplay.sample(profile,g.ctl.project(base+tick*5),5000,false,{hold:true}).reserve,initial);
 g.busy(false);
 assert.equal(g.ctl.pump(true),true);assert.equal(g.queue[0].op.run,false);
 g.queue[0].answer({me:{effort:{running:false}},paused:false});await settle();
 assert.equal(g.ctl.stopping(),false);
 assert.equal(g.ctl.project(base+tick*5),base+tick*5);
});
test('transitory substep false does not submit stop; hiding does, even if replies go missing',async()=>{
 const g=game();g.ctl.input(true,base,false);g.ctl.pump();
 const start=g.queue[0];assert.ok(start.op.run);
 g.go(30);g.ctl.input(false,base+1500,true);assert.equal(g.ctl.stopping(),true);
 g.go(60);g.ctl.input(true,base+3000,true);assert.equal(g.ctl.stopping(),false);
 start.answer({me:{effort:{running:true}},paused:false});await settle();g.go(300);g.ctl.pump();
 assert.equal(g.queue.length,1);
 g.hide(true);g.ctl.input(false,base+15000,true,true);g.ctl.pump(true);
 assert.equal(g.queue.length,2);
 assert.equal(g.queue[1].op.run,false);
 const request=g.queue[1].op.request;
 g.queue[1].fail(Error('transport response lost'));await settle();g.go(701);
 assert.equal(g.queue.length,3);
 assert.equal(g.queue[2].op.request,request);
 g.queue[2].answer({me:{effort:{running:true}},paused:false});await settle();g.go(1102);
 assert.equal(g.queue[3].op.request,request); // no fake acknowledgement of a sprinting snapshot
 g.queue[3].answer({me:{effort:{running:false}},paused:false});await settle();g.go(5000);
 assert.equal(g.queue.length,4);assert.equal(g.ctl.stopping(),false);
});
test('late start accepted after key-up cannot displace the pending stop or start another sprint',async()=>{
 const g=game();g.ctl.input(true,base,false);g.ctl.pump();
 g.go(150);g.ctl.input(false,base+7500,false);g.go(700);
 assert.equal(g.queue.length,1);
 g.queue[0].answer({me:{effort:{running:true}}});await settle();
 assert.equal(g.queue[1].op.run,false);
 assert.notEqual(g.queue[0].op.request,g.queue[1].op.request);
 assert.ok(g.ctl.stopping());assert.ok(g.wakes()>0);
 g.ctl.reset();g.queue[1].answer({me:{effort:{running:false}}});await settle();
 assert.equal(g.ctl.stopping(),false);
});

// #533, retained with the current transport contract.
function steps(){
 let time=0,busy=false;
 const ops=[],alarms=[];
 const sync=createStrideSync({
  now:()=>time,ready:()=>!busy,uuid:()=>String(ops.length),hidden:()=>false,
  send:op=>new Promise(done=>ops.push({op,done})),
  schedule:(call,delay)=>alarms.push({call,at:time+delay})
 });
 return {ops,sync,alarms,busy:value=>busy=value,at:t=>{
  time=t;
  for(const alarm of alarms.splice(0))if(alarm.at<=time)alarm.call();else alarms.push(alarm)
 }}
}
test('共享读取占用时按下又松开，未提交的跑步不会多发停止或冻结耐力',()=>{
 const {sync,busy,at,ops}=steps();busy(true);
 sync.input(true,500,false);assert.equal(sync.pump(),false);
 sync.input(false,510,false);assert.equal(sync.holding(),false);
 busy(false);at(500);assert.equal(sync.pump(),false);assert.equal(ops.length,0);
 sync.input(false,520,true);assert.ok(sync.stopping());at(620);
 assert.equal(ops[0].op.run,false);
});
test('转弯一帧丢步不闪停止状态，不忘记超时起跑的原请求编号',async()=>{
 for(const late of [false,true]){
  const {sync,at,ops}=steps();
  sync.input(true,100,false);sync.pump();
  if(!late){ops[0].done(null);await Promise.resolve()}
  at(50);sync.input(false,110,false);assert.ok(sync.stopping());assert.equal(sync.confirming(),false);
  if(late){ops[0].done(null);await Promise.resolve()}
  at(70);sync.input(true,120,false);at(2400);assert.ok(sync.pump());
  assert.equal(ops.length,2);assert.equal(ops[1].op,ops[0].op);
  ops[1].done({me:{effort:{running:true}}});await Promise.resolve();
  sync.input(false,200,true);at(2520);assert.ok(sync.confirming());
  assert.equal(ops[2].op.run,false);assert.notEqual(ops[2].op.request,ops[0].op.request);
  ops[2].done({me:{effort:{running:'true'}}});await Promise.resolve();
  assert.ok(sync.stopping());at(2920);assert.equal(ops[3].op,ops[2].op);
  ops[3].done({me:{effort:{running:false}}});await Promise.resolve();
  assert.equal(sync.confirming(),false);assert.equal(sync.acknowledged(),1);
 }
});

test('提前触发的停止重试定时器在没有动画帧时仍按原编号补发',async()=>{
 const {sync,at,ops,alarms}=steps();
 sync.input(false,10,true,true);assert.ok(sync.pump(true));
 ops[0].done(null);await Promise.resolve();
 const retry=alarms.pop();assert.equal(retry.at,400);
 at(399.7);retry.call();assert.equal(ops.length,1);
 at(401);assert.equal(ops.length,2);assert.equal(ops[1].op,ops[0].op);
 ops[1].done({me:{effort:{running:false}}});await Promise.resolve();
 assert.equal(sync.stopping(),false);assert.equal(sync.acknowledged(),1);
});

test('a stale timer cannot stop a new role and persistent failures back off',async()=>{
 const {sync,at,ops,alarms}=steps();
 sync.input(false,0,true,true);sync.pump(true);
 const stale=alarms[0];
 sync.reset();ops[0].done(null);await Promise.resolve();
 sync.input(true,100,false);sync.pump();stale.call();
 assert.equal(ops.length,2);
 assert.equal(ops[1].op.run,true);
 ops[1].done({me:{effort:{running:true}}});await Promise.resolve();
 sync.input(false,110,true,true);sync.pump(true);
 const stop=ops[2].op;
 for(const time of [400,800,1600]){
  ops.at(-1).done(null);await Promise.resolve();
  const count=ops.length;
  at(time-1);assert.equal(ops.length,count);
  at(time);assert.equal(ops.length,count+1);
  assert.equal(ops.at(-1).op,stop);
 }
});

test('a timely direction press survives one delayed moving frame while the start is in flight',async()=>{
 const {sync,ops,at}=steps();
 sync.input(true,100,false);sync.pump();
 at(50);sync.input(false,110,false);
 at(210);assert.equal(sync.confirming(),true);
 sync.input(true,130,false,false,100);
 assert.equal(sync.stopping(),false);
 ops[0].done({me:{effort:{running:true}}});await settle();
 assert.equal(sync.pump(true),false);assert.equal(ops.length,1);
 sync.input(false,140,true);at(331);
 assert.equal(ops.length,2);assert.equal(ops[1].op.run,false);
});

test('late, stale, hidden, non-moving and already submitted stops survive direction changes',async()=>{
 for(const [pressed,time,force,run] of [
  [49,180,false,true],[170,180,false,true],[100,351,false,true],[100,180,true,true],[100,180,false,false]
 ]){
  const {sync,ops,at}=steps();
  sync.input(true,100,false);sync.pump();
  at(50);sync.input(false,110,false);
  at(time);if(force)sync.input(false,112,false,true);
  sync.input(run,130,false,false,pressed);
  assert.equal(sync.stopping(),true);
  ops[0].done({me:{effort:{running:true}}});await settle();sync.pump(true);
  assert.equal(ops[1].op.run,false);
  sync.input(true,140,true,false,100);
  assert.equal(sync.stopping(),true);
 }
});

test('a hidden page cannot reclaim the outstanding start using a prior key time',()=>{
 const g=game();
 g.ctl.input(true,100,false);g.ctl.pump();
 g.go(50);g.ctl.input(false,110,false);
 g.hide(true);g.go(190);g.ctl.input(true,120,false,false,90);
 assert.equal(g.ctl.stopping(),true);
 assert.equal(g.ctl.confirming(),true);
});
