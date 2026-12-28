import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {roadMotion} from '../site/city2d-highway.js';

test('launch, coasting, low speed stop and brake override across frame rates',()=>{
 for(const fps of [8,15,25,30,60,120]){
  for(const [v,gas,brake,seconds] of [[0,true,false,3],[320,false,false,5],[660,true,true,3],[135,false,false,2]]){
   const full=roadMotion(v,seconds,gas,brake,660,410);
   let speed=v,distance=0;
   for(let k=0;k<fps*seconds;k++){
    const r=roadMotion(speed,1/fps,gas,brake,660,410);
    speed=r.speed;distance+=r.distance
   }
   assert.ok(Math.abs(full.distance-distance)<1e-6&&Math.abs(full.speed-speed)<1e-6);
   if(!gas||brake)assert.equal(speed,0)
  }
 }
 assert.ok(roadMotion(0,.5,true,false,660,410).speed>88);
 assert.ok(roadMotion(660,3,true,true,660,410).distance<650)
});

// Run the actual input handlers against a virtual clock and isolated controls.
// No account, inventory writes, or network access.
const src=readFileSync(new URL('../site/city2d-armory-ui.js',import.meta.url),'utf8');
function input(auto=true){
 const events=new Map(),shots=[];
 const area=name=>({addEventListener:(type,fn)=>events.set(name+type,fn),setPointerCapture(){},querySelector:()=>null,toggleAttribute(){},dataset:{}});
 const send=(type,e={})=>events.get(type)({pointerId:3,button:0,code:'KeyJ',preventDefault(){},stopImmediatePropagation(){},...e});
 let now=0,timer;
 const ctx={document:{...area('doc'),getElementById:()=>area('canvas')},addEventListener:area('').addEventListener,
  performance:{now:()=>now},setTimeout:(fn,ms)=>{timer={fn,ms}},clearTimeout:()=>{timer=null},
  autoTimer:0,holdingFire:false,fireSource:null,nextLocalShot:0,combatInFlight:0,tossing:false,
  combatHeld:()=>({model:'sample'}),inventory:()=>({}),canUse:()=>true,isAutoFire:()=>auto,
  isThrowableHeld:()=>false,isMeleeHeld:()=>false,firePointer:null,fireGesture:null,triggerLatched:false,
  manualPinned:false,dragAim:null,aim:null,cursor:null,aimRoom:'',holdingCombat:()=>true,position:()=>({room:'test'}),
  pad:area('pad'),firePad:area('stick'),reloadPad:null,autoTargetPad:null,
  fire:()=>{if(now>=ctx.nextLocalShot){shots.push(now);ctx.nextLocalShot=now+100}}};
 runInNewContext(src.slice(src.indexOf(' function startAuto('),src.indexOf(' const surrender=document')),ctx);
 return {ctx,send,shots,tick:t=>{now=t;timer?.fn()}}
}
test('held J reschedules an early tick and never catches up with a burst',()=>{
 const {send,shots,tick,ctx}=input();
 send('keydown');tick(99);tick(116);tick(487);assert.deepEqual(shots,[0,116,487]);
 ctx.combatInFlight=2;tick(600);ctx.combatInFlight=0;
 send('keyup');tick(800);assert.equal(shots.length,3)
});
test('single tap, focus loss, lost capture and mouse aim',()=>{
 const single=input(false);
 single.send('keydown');single.tick(200);assert.deepEqual(single.shots,[0]);
 const {send,shots,tick,ctx}=input();
 send('stickpointerdown');send('sticklostpointercapture');assert.equal(shots.length,0);
 send('stickpointerdown');send('stickpointerup');assert.equal(shots.length,1);
 tick(200);send('keydown');send('blur');tick(400);assert.equal(shots.length,2);
 send('padpointerdown');send('padpointercancel');tick(600);assert.equal(shots.length,3);
 ctx.manualPinned=true;send('canvaspointermove',{pointerType:'mouse',clientX:30,clientY:60,movementX:2});
 assert.equal(ctx.manualPinned,false);assert.equal(ctx.cursor.clientY,60);
 send('keydown');ctx.document.hidden=true;send('docvisibilitychange');tick(900);assert.equal(shots.length,4)
})
