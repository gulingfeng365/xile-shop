import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceSprint,createEffortDisplay,effectiveFitness,endurance,resolveEffort} from '../site/city2d-body.js';
import {footGait} from '../site/city2d-journey-guide.js';
const start=1_800_000_000_000,sec=50_000,year=365*86_400_000;
const p=(fitness,age,other={})=>({fitness,health:100,energy:70,avatar:{age,since:start},...other});
const run=actor=>{
 resolveEffort(actor,start,true);
 let metres=0,step=0,stamp=start,stride=endurance(actor,start);
 while(stride.canRun&&step++<120_000){
  const dt=.02;stamp+=sec*dt;
  const manual=footGait({wantsRun:true,moving:true,stride,seconds:dt});
  assert.equal(manual.pathPace,manual.pace);
  assert.ok(manual.sprint);
  metres+=manual.pace*dt/24;
  if(step%120===0)resolveEffort(actor,stamp,true);
  stride=endurance(actor,stamp);
 }
 assert.equal(stride.winded,true);
 return metres;
};
test('actual outdoor gait runs a full 1–3 km without a sprint-distance timer or speed boost',()=>{
 const weakest=run(p(10,100)),older=run(p(85,85)),young=run(p(85,29)),peak=run(p(100,29));
 assert.ok(Math.abs(weakest-1000)<1e-5,weakest);
 assert.ok(young>older&&older>weakest&&young<peak,{weakest,older,young,peak});
 assert.ok(Math.abs(peak-3000)<1e-5,peak);
 assert.equal(endurance(p(100,29,{health:29}),start).canRun,false);
 assert.equal(endurance(p(100,29,{energy:4}),start).canRun,false);
});
test('age curve uses the recorded avatar once and conserves state without a fabricated birth year',()=>{
 const child=p(82,8); const at=y=>start+y*year;
 const rank=[0,8,20,25,44,64,82].map(y=>effectiveFitness(child,at(y)));
 assert.ok(rank[0]<rank[1]&&rank[1]<rank[2]&&rank[2]===rank[3]&&rank[3]>rank[4]&&rank[4]>rank[5]&&rank[5]>rank[6],rank);
 assert.equal(effectiveFitness({fitness:66},at(60)),66);
 assert.equal(effectiveFitness({fitness:66,avatar:{age:80}},at(60)),66);
 assert.equal(effectiveFitness({fitness:66,avatar:{age:80,since:at(61)}},at(60)),66);
 assert.ok(effectiveFitness({fitness:66,avatar:{age:55,since:at(20)}},at(60))<66);
 const stored=structuredClone(child);
 endurance(child,at(64));assert.deepEqual(child,stored);
});
test('confirmed rest refills continuously; hidden stale-running snapshots cannot refill or destroy already projected reserve',()=>{
 const actor=p(82,78),display=createEffortDisplay();
 resolveEffort(actor,start,true);const old=structuredClone(actor);
 for(let t=2;t<=40;t+=2)resolveEffort(actor,start+t*sec,true);
 resolveEffort(actor,start+40*sec,false);const stopped=actor.effort.reserve;
 let prev=stopped;
 for(let t=40;t<=180;t++){
  const b=display.sample(actor,start+t*sec,t*1000,false);
  assert.ok(b.reserve>=prev);prev=b.reserve;
 }
 assert.ok(prev>stopped);
 display.resetTiming();
 const noNew=display.sample(old,start+181*sec,181_000,false,{hold:true});
 assert.ok(noNew.reserve>0);
 assert.ok(advanceSprint(endurance(actor,start+181*sec),0,0).distance===0);
});
