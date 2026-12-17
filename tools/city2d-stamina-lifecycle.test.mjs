import assert from 'node:assert/strict';
import test from 'node:test';
import {createEffortDisplay,endurance,resolveEffort} from '../site/city2d-body.js';

const start=1802479753842,sec=50000,profile=()=>({fitness:50,energy:70,health:100});
test('actual sprint starts depleting without waiting for the first sync, even with stale data',()=>{
 const p=profile(),display=createEffortDisplay();
 const first=display.sample(p,start,0,true);
 for(let i=1;i<=20;i++)display.sample(p,start+sec*i/20,i*50,true);
 const second=display.sample(p,start+sec,1000,true);
 assert.ok(second.ratio<first.ratio-.001&&second.ratio>first.ratio-.005);
 assert.equal(p.effort,undefined); // preview never writes storage
 resolveEffort(p,start,true);
 assert.ok(Math.abs(endurance(p,start+sec).reserve-second.reserve)<1e-9);
});
test('background gaps no longer grant recovery while a server sprint is open',()=>{
 const p=profile(),display=createEffortDisplay();
 resolveEffort(p,start,true);
 display.sample(p,start,0,true);
 const before=display.sample(p,start+6*sec,6000,true);
 display.resetTiming();
 const resumed=display.sample(p,start+70*sec,70000,true);
 assert.equal(resumed.reserve,before.reserve);
 assert.equal(endurance(p,start+6*sec).reserve,endurance(p,start+70*sec).reserve);
 assert.ok(resumed.reserve>0);
 resolveEffort(p,start+70*sec,false);
 assert.equal(endurance(p,start+70*sec).reserve,resumed.reserve);
});
test('ordinary walking does not debit and long sprint recovery takes longer',()=>{
 const p=profile(),q=profile(),display=createEffortDisplay();
 for(let i=0;i<100;i++)assert.equal(display.sample(p,start+i*sec,i*1000,false).ratio,1);
 assert.equal(p.effort,undefined);
 resolveEffort(p,start,true);
 for(const t of [4,8,12,16,20,24])resolveEffort(p,start+t*sec,true);
 resolveEffort(p,start+28*sec,false);
 resolveEffort(q,start,true);resolveEffort(q,start+2*sec,false);
 const long=endurance(p,start+28*sec),short=endurance(q,start+2*sec);
 assert.equal(endurance(p,start+33*sec).reserve,long.reserve);
 assert.ok(endurance(q,start+7*sec).reserve>short.reserve);
 assert.ok(endurance(p,start+53*sec).ratio>long.ratio);
 assert.ok(endurance(p,start+150*sec).ratio>.97);
});
test('a hidden event before the start acknowledgement preserves already displayed depletion',()=>{
 const p=profile(),display=createEffortDisplay();
 display.sample(p,start,0,true);
 for(let i=1;i<=20;i++)display.sample(p,start+i*sec/20,i*50,true);
 const before=display.sample(p,start+sec,1000,true);
 display.resetTiming();
 assert.equal(display.sample(p,start+sec,1001,false,{hold:true}).reserve,before.reserve);
 assert.equal(display.sample(p,start+10*sec,10000,true,{hold:true}).reserve,before.reserve);
 assert.ok(before.ratio<1);
});

test('ordinary continuous sprint obeys the new kilometre budget without a delayed first drop',()=>{
 const p=profile();
 resolveEffort(p,start,true);
 for(const t of [2,4,6,8])resolveEffort(p,start+t*sec,true);
 const tenth=endurance(p,start+10*sec);
 assert.ok(tenth.ratio>.97&&tenth.ratio<.99);
 assert.ok(tenth.canRun);
 for(const t of [10,14,18,22,26,30])resolveEffort(p,start+t*sec,true);
 assert.ok(endurance(p,start+31*sec).canRun);
});
