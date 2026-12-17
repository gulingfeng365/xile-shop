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
