import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {aimZone,relativeAim} from '../site/city2d-aim-gesture.js';
import {fireJoystickIntent,resolveCombatAim,FIRE_JOYSTICK_RADIUS} from '../site/city2d-combat-controls.js';
const src=readFileSync(new URL('../site/city2d-armory-ui.js',import.meta.url),'utf8');
const cut=(from,to)=>src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from)));
const component=cut(' function currentAutoTarget(', ' function aimAngle(')+cut(' function trajectory(', ' function predictShot(')+cut(' function startAuto(', ' const surrender=document');
function make(auto=true){
 let now=0,id=1;
 const timers=new Map(),listeners=new Map(),shots=[];
 const area=name=>({addEventListener:(type,fn)=>listeners.set(name+type,fn),setPointerCapture(){},querySelector:()=>null,toggleAttribute(){},dataset:{}});
 const pos={room:'tile',x:0,y:0};
 const item={model:'sample'};
 const ctx={document:{...area('doc'),getElementById:()=>area('scene')},addEventListener:area('').addEventListener,
  performance:{now:()=>now},setTimeout:(fn,ms)=>{timers.set(++id,{fn,when:now+ms});return id},clearTimeout:t=>timers.delete(t),
  autoTimer:0,holdingFire:false,fireSource:null,nextLocalShot:0,combatInFlight:0,tossing:false,
  combatHeld:()=>item,inventory:()=>({}),canUse:()=>true,isAutoFire:()=>auto,
  isThrowableHeld:()=>false,isMeleeHeld:()=>false,firePointer:null,fireGesture:null,triggerLatched:false,
  manualPinned:false,dragAim:null,aim:null,cursor:null,aimRoom:'',holdingCombat:()=>true,position:()=>pos,
  pad:area('button'),firePad:area('pad'),reloadPad:null,autoTargetPad:null,FIRE_JOYSTICK_RADIUS,
  aimZone,relativeAim,fireJoystickIntent,resolveCombatAim,autoTargetEnabled:true,firstPerson:()=>false,
  facing:()=>0,lockTarget:null,combatTargets:()=>[],combatViewport:()=>null,selectAutoTarget:()=>null,
  weaponReach:()=>200,lockPoint:()=>[pos.x+180,pos.y],models:{sample:{range:200}},solid:()=>false,
  aimPoint:({clientX,clientY})=>[clientY*2+270,-clientX*2+50],
  fire:()=>{if(now>=ctx.nextLocalShot){shots.push([now,ctx.trajectory()]);ctx.nextLocalShot=now+100}}
 };
 runInNewContext(component,ctx);
 const send=(name,x=0,y=0,pointerId=1)=>listeners.get(name)({pointerId,button:0,clientX:x,clientY:y,code:'KeyJ',preventDefault(){},stopImmediatePropagation(){}});
 const tick=t=>{now=t;for(const [k,v] of [...timers])if(timers.has(k)&&v.when<=now){timers.delete(k);v.fn()}};
 const pad=(name,x,y,p)=>send('padpointer'+name,x,y,p);
 return {ctx,pos,item,send,pad,tick,shots,timers}
}
test('thumb trigger has a release margin and a neutral cancel zone',()=>{
 assert.equal(aimZone(25,0,56,'aim'),'aim');
 assert.equal(aimZone(26,0,56,'aim'),'trigger');
 assert.equal(aimZone(24,0,56,'trigger'),'trigger');
 assert.equal(aimZone(19,0,56,'trigger'),'aim');
 assert.equal(aimZone(9,0,56,'trigger'),'idle')
});
test('drag follows player through a rotated and zoomed projection; lock cannot steal aim',()=>{
 const {pad,pos,tick,shots,ctx}=make();
 pad('down',6,0);pad('move',46,0);
 pos.x=100;pos.y=51;tick(101);
 assert.deepEqual(shots.map(([,p])=>[p.dx,p.dy]),[[0,-128],[0,-128]]);
 ctx.aimPoint=({clientX,clientY})=>[clientX,clientY];
 tick(201);assert.equal(shots.at(-1)[1].dx,128);assert.equal(shots.at(-1)[1].dy,0);
 pad('up');tick(402);assert.equal(shots.length,3);assert.equal(ctx.dragAim,null)
});
test('a short tap shoots once, held centre starts auto, no extra release',()=>{
 const {pad,tick,shots,timers}=make();
 pad('down');tick(45);pad('up');tick(430);assert.equal(shots.length,1);
 pad('down');tick(639);assert.equal(shots.length,1);tick(640);tick(740);pad('up');tick(950);
 assert.deepEqual(shots.map(x=>x[0]),[45,640,740]);assert.equal(timers.size,0)
});
test('aim without shooting and return to centre explicitly cancel; single shot ignores edge jitter',()=>{
 for(const auto of [false,true]){
  const {pad,tick,shots}=make(auto);
  pad('down');pad('move',18);tick(600);pad('move',3);pad('up');assert.equal(shots.length,0)
 }
 const {pad,tick,shots}=make(false);
 pad('down');pad('move',30);tick(200);pad('move',24);pad('move',27);pad('up');assert.equal(shots.length,1)
});
test('other fingers and J cannot interrupt the current gesture',()=>{
 const {pad,tick,send,shots}=make();
 pad('down');pad('move',50,0,2);pad('up',0,0,2);send('keydown');send('buttonpointerdown');assert.equal(shots.length,0);
 tick(220);pad('up');tick(800);assert.equal(shots.length,1)
});
test('a changed item, room, blur, hide, cancel or capture loss never fires on release',()=>{
 for(const action of ['item','room','blur','hide','cancel','lost']){
  const {pad,ctx,send,item,pos,shots,tick}=make();
  pad('down');
  if(action==='item')item.model='other';
  if(action==='room')pos.room='indoor';
  if(action==='blur')send('blur');
  if(action==='hide'){ctx.document.hidden=true;send('docvisibilitychange')}
  if(action==='cancel')pad('cancel');
  if(action==='lost')send('padlostpointercapture');
  tick(500);pad('up');tick(900);assert.equal(shots.length,0,action)
 }
});
test('manual mode never re-locks a cursor point',()=>{
 const {ctx}=make(false);
 ctx.autoTargetEnabled=false;ctx.aimRoom='tile';ctx.aim=[0,120];
 assert.equal(ctx.trajectory().dy,120)
});
