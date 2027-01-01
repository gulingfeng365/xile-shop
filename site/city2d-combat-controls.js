// Playable combat controls: tap-to-aim, fire/throw, full-auto hold, reload,
// and physique-scaled throwable range/accuracy. Pure helpers stay testable.
import {catalogItem,weaponClassOf,ammoTypeOf,reserveAmmo} from './city2d-gear-catalog.js';
import {models} from './city2d-armory.js';

const autoClasses=new Set(['rifle','smg','lmg']);
const combatKinds=new Set(['firearm','throwable','melee']);

export function heldCombatItem(armory){
 const model=armory?.selected;
 if(!model)return null;
 const item=armory.items?.[model];
 if(!item||typeof item!=='object')return null;
 return item.model==null&&combatSpec(model)?{...item,model}:item;
}
export function combatSpec(model){
 return catalogItem(model)||models[model]||null;
}
export function isVehicleItem(model){
 const spec=combatSpec(model);
 return spec?.kind==='vehicle';
}
export function isCombatHeld(armory){
 const item=heldCombatItem(armory);
 if(!item)return false;
 if(isVehicleItem(item.model))return false;
 const spec=combatSpec(item.model);
 const kind=spec?.kind||(models[item.model]?'firearm':null);
 return combatKinds.has(kind)||!!models[item.model];
}
export function isThrowableHeld(armory){
 const item=heldCombatItem(armory);
 return catalogItem(item?.model)?.kind==='throwable';
}
export function isMeleeHeld(armory){
 const item=heldCombatItem(armory);
 return catalogItem(item?.model)?.kind==='melee';
}
export function weaponFireDelayMs(model){
 const delay=catalogItem(model)?.delay??models[model]?.delay??.68;
 return Math.max(90,Math.round(delay*1000));
}
export function isAutoFire(model){
 const cls=weaponClassOf(model)||catalogItem(model)?.class;
 return autoClasses.has(cls);
}
export function mapTapIntent(armory){
 return isCombatHeld(armory)?'aim':'walk';
}
export function magazineSize(model){
 if(model==='mgl')return 6;
 if(['m79','at4','rpg7'].includes(model))return 1;
 const cls=weaponClassOf(model);
 if(cls==='lmg')return 60;
 if(cls==='shotgun')return 8;
 if(cls==='sniper'||cls==='launcher'||cls==='tank')return 5;
 if(cls==='pistol'||cls==='airgun')return 15;
 if(cls==='smg')return 30;
 return 30;
}
export function ammoLabel(model){
 const spec=catalogItem(model);
 if(spec?.kind==='throwable')return spec.name;
 if(spec?.ammo)return spec.ammo;
 return ammoTypeOf(model)||(models[model]?'子弹':null);
}

// Higher physique: longer max throw and tighter landing. Lower physique:
// shorter reach (falls short toward max range) and wider scatter.
export function throwRangeByPhysique(fitness=50){
 const n=Math.max(0,Math.min(100,Number.isFinite(fitness)?fitness:50));
 return 42+n*1.28;
}
export function throwScatterByPhysique(fitness=50){
 const n=Math.max(0,Math.min(100,Number.isFinite(fitness)?fitness:50));
 return Math.max(2.2,20.4-n*0.168);
}
function hash01(seed){
 let h=2166136261;
 const text=String(seed??'throw');
 for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);
 return (h>>>0)/0x100000000;
}
export function resolveThrowLanding({from,crosshair,fitness=50,seed='throw'}={}){
 const origin=from||{x:0,y:0},aim=crosshair||origin;
 let dx=aim.x-origin.x,dy=aim.y-origin.y;
 const dist=Math.hypot(dx,dy),max=throwRangeByPhysique(fitness);
 const reach=Math.min(dist,max);
 const ratio=dist>0?reach/dist:0;
 const base={x:origin.x+dx*ratio,y:origin.y+dy*ratio};
 const scatter=throwScatterByPhysique(fitness);
 const angle=hash01(seed)*Math.PI*2,radius=hash01(seed+':r')*scatter;
 return {
  x:base.x+Math.cos(angle)*radius,
  y:base.y+Math.sin(angle)*radius,
  maxRange:max,scatter,fellShort:dist>max+0.001,reach,aim:{x:aim.x,y:aim.y}
 };
}
export function throwPreview(from,crosshair,fitness=50){
 const landing=resolveThrowLanding({from,crosshair,fitness,seed:'preview'});
 return {landing,ring:landing.scatter,maxRange:landing.maxRange,fellShort:landing.fellShort};
}
export function faceToward(from,aim){
 if(!from||!aim)return 0;
 return aim.x>=from.x?1:-1;
}
export function fireButtonState(armory){
 const item=heldCombatItem(armory);
 if(!item||!isCombatHeld(armory))return {visible:false};
 const throwable=isThrowableHeld(armory);
 const melee=isMeleeHeld(armory);
 const rounds=Number.isSafeInteger(item.rounds)&&item.rounds>=0?item.rounds:0;
 const reserve=throwable||melee?0:reserveAmmo(armory,ammoLabel(item.model));
 return {
  visible:true,
  label:throwable?'投掷':melee?'挥击':'射击',
  rounds:throwable?(armory?.gear?.owned?.[item.model]??1):melee?1:rounds,
  reserve:throwable||melee?0:reserve,
  ammo:ammoLabel(item.model),
  auto:!throwable&&!melee&&isAutoFire(item.model),
  reload:!throwable&&!melee
 };
}

export const AUTO_TARGET_DEFAULT=true;
export const FIRE_DRAG_DEADZONE=14;
export const FIRE_DRAG_CANCEL=10;
export const FIRE_JOYSTICK_RADIUS=56;
export const FIRE_TRIGGER_RATIO=0.45;

const protectedJob=/医生|医师|护士|药师/;

// Auto-lock is limited to hostile characters. Peaceful civilians, children,
// nurses and other protected bystanders never receive an automatic lock.
export function isHostileCombatTarget(target){
 if(!target||typeof target!=='object')return false;
 if(target.child||target.nurse||target.attendant)return false;
 if(protectedJob.test(target.job||''))return false;
 if(target.peaceful===true||target.neutral===true)return false;
 if(target.hostile===true||target.relation==='hostile'||target.kind==='hostile')return true;
 if(target.sidearm)return true;
 if(target.wanted===true||target.criminal===true)return true;
 return false;
}

export function inCombatViewport(target,viewport){
 if(!viewport)return true;
 const x=target?.x,y=target?.y;
 if(!Number.isFinite(x)||!Number.isFinite(y))return false;
 if(Number.isFinite(viewport.left)&&x<viewport.left)return false;
 if(Number.isFinite(viewport.right)&&x>viewport.right)return false;
 if(Number.isFinite(viewport.top)&&y<viewport.top)return false;
 if(Number.isFinite(viewport.bottom)&&y>viewport.bottom)return false;
 return true;
}

export function selectAutoTarget({from,targets,range=200,viewport}={}){
 if(!from||!Array.isArray(targets))return null;
 const max=Number.isFinite(range)&&range>0?range:200;
 let best=null,bestDist=Infinity;
 for(const target of targets){
  if(!isHostileCombatTarget(target)||!inCombatViewport(target,viewport))continue;
  const dist=Math.hypot((target.x??0)-from.x,(target.y??0)-from.y);
  if(dist<2||dist>max||dist>=bestDist)continue;
  best=target;bestDist=dist;
 }
 return best?{...best,distance:bestDist,lock:true}:null;
}

export function dragAimPoint(from,dragDx,dragDy,range=200){
 const origin=from||{x:0,y:0};
 const length=Math.hypot(dragDx||0,dragDy||0);
 if(length<1)return {x:origin.x,y:origin.y};
 const reach=Math.min(Number.isFinite(range)&&range>0?range:200,Math.max(48,length*3.2));
 return {x:origin.x+dragDx/length*reach,y:origin.y+dragDy/length*reach};
}

export function firePadGesture({start,current,deadzone=FIRE_DRAG_DEADZONE,cancelRadius=FIRE_DRAG_CANCEL,dragged=false}={}){
 const dx=(current?.x??0)-(start?.x??0),dy=(current?.y??0)-(start?.y??0);
 const dist=Math.hypot(dx,dy);
 if(dragged&&dist<=cancelRadius)return {mode:'cancel',dx,dy,dist,dragged:true};
 if(dist>deadzone)return {mode:'drag',dx,dy,dist,dragged:true};
 return {mode:dragged?'drag':'hold',dx,dy,dist,dragged};
}

export function fireJoystickZone({
 dx=0,dy=0,radius=FIRE_JOYSTICK_RADIUS,deadzone=FIRE_DRAG_DEADZONE,triggerRatio=FIRE_TRIGGER_RATIO
}={}){
 const dist=Math.hypot(dx,dy);
 const pad=Number.isFinite(radius)?radius:FIRE_JOYSTICK_RADIUS;
 const zoneDeadzone=Math.min(Number.isFinite(deadzone)?deadzone:FIRE_DRAG_DEADZONE,Math.max(8,pad*0.28));
 const trigger=Math.max(zoneDeadzone+8,pad*(Number.isFinite(triggerRatio)?triggerRatio:FIRE_TRIGGER_RATIO));
 if(dist<=zoneDeadzone)return {zone:'idle',dist,trigger,radius:pad,dx,dy};
 if(dist<trigger)return {zone:'aim',dist,trigger,radius:pad,dx,dy};
 return {zone:'trigger',dist,trigger,radius:pad,dx,dy};
}

export function fireJoystickIntent({zone,previousZone='idle',auto=false,tapped=false}={}){
 if(tapped)return {aim:false,fire:'tap',zone:'idle'};
 if(zone==='trigger'){
  if(auto)return {aim:true,fire:'auto',zone};
  return {aim:true,fire:previousZone==='trigger'?'hold':'once',zone};
 }
 if(zone==='aim')return {aim:true,fire:'stop',zone};
 return {aim:false,fire:'stop',zone:zone||'idle'};
}

export function combatJoystickVisible(armory){
 return fireButtonState(armory).visible===true;
}

export function isReleaseFire(model){
 const spec=combatSpec(model);
 if(spec?.kind==='throwable'||spec?.kind==='melee')return true;
 return !isAutoFire(model);
}

// Manual drag or a pinned map crosshair always beats auto-target.
export function resolveCombatAim({
 autoTargetEnabled=AUTO_TARGET_DEFAULT,manualCrosshair=null,dragAim=null,
 autoTarget=null,facingAim=null
}={}){
 if(dragAim&&Number.isFinite(dragAim.x)&&Number.isFinite(dragAim.y))
  return {source:'drag',point:[dragAim.x,dragAim.y],lock:null};
 if(manualCrosshair&&Number.isFinite(manualCrosshair.x)&&Number.isFinite(manualCrosshair.y))
  return {source:'crosshair',point:[manualCrosshair.x,manualCrosshair.y],lock:null};
 if(autoTargetEnabled&&autoTarget&&Number.isFinite(autoTarget.x)&&Number.isFinite(autoTarget.y))
  return {source:'auto',point:[autoTarget.x,autoTarget.y],lock:autoTarget};
 const fallback=facingAim||{x:0,y:0};
 return {source:'facing',point:[fallback.x,fallback.y],lock:null};
}

export function releaseFireAction({model,gesture}={}){
 if(!gesture||gesture.mode==='cancel')return 'abort';
 if(isReleaseFire(model))return 'fire';
 return gesture.dragged?'stop':'stop';
}

// A contact that starts unarmed can only position the crosshair. Once
// armed, the next contact may fire on release or become a moving burst.
export function bindTapAim(surface,{scope,aim,reticle,auto,fire,start,stop,ready,signal,canPress=()=>true,primaryOnly=true}){
 let press=null,armed=null;
 const valid=key=>key!=null&&!document.hidden&&scope()===key;
 const reset=()=>{
  const g=press;press=null;armed=null;
  if(g){clearTimeout(g.timer);if(g.started)stop()}
 };
 const active=g=>valid(g.key)&&canPress()&&surface.hasPointerCapture(g.id);
 // Once armed the finger operates a trigger anywhere on the canvas.
 // Start a drag from the existing sight, never from the trigger contact.
 const clamp=(v,max)=>Math.max(15,Math.min(max-15,v));
 function track(e,g){
  const b=surface.getBoundingClientRect();
  if(!(e.clientX>=b.left&&e.clientX<b.right&&e.clientY>=b.top&&e.clientY<b.bottom))return false;
  // Match drawReticle's 15px inset. An initial press at the edge must
  // select the visible crosshair centre, just like a subsequent sweep.
  const place=(x,y)=>aim({clientX:b.left+clamp(x,b.width),clientY:b.top+clamp(y,b.height)});
  if(!g.canFire)return place(e.clientX-b.left,e.clientY-b.top);
  // Movement and trigger timing are independent. Never wait for the
  // long-press timer to catch up with a moving finger.
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(!g.dragging&&Math.hypot(dx,dy)<(e.pointerType==='mouse'?2:5))return true;
  if(dx===0&&dy===0)return true;
  // Compute each increment against the current view, including movement
  // from the other thumb. Reversing at the edge should work immediately.
  const origin=reticle();
  if(!origin||!origin.every(Number.isFinite))return false;
  g.dragging=true;g.x=e.clientX;g.y=e.clientY;
  return place(clamp(origin[0],b.width)+dx,clamp(origin[1],b.height)+dy);
 }
 const on=(target,name,fn)=>target.addEventListener(name,fn,{signal});
 on(surface,'pointerdown',e=>{
  if(press||(primaryOnly&&!e.isPrimary)||e.button!==0){reset();return}
  const key=scope();
  if(!valid(key)||!canPress())return reset();
  try{surface.setPointerCapture(e.pointerId)}catch{return reset()}
  const canFire=armed===key,origin=canFire?reticle():null;
  if(canFire&&(!origin||!origin.every(Number.isFinite)))return reset();
  const g=press={id:e.pointerId,key,canFire,started:false,at:e.timeStamp,x:e.clientX,y:e.clientY};
  if(!track(e,g))return reset();
  if(g.canFire)g.timer=setTimeout(()=>{
   if(press!==g)return;
   if(!active(g))return reset();
   if(auto()){g.started=true;start()}
  },145);
 });
 on(surface,'pointermove',e=>{
  const g=press;
  if(g&&g.id===e.pointerId&&(!active(g)||!(e.buttons&1)||!track(e,g)))reset()
 });
 on(surface,'pointerup',e=>{
  const g=press;
  if(!g||g.id!==e.pointerId)return;
  if(!valid(g.key)||!canPress()||e.button!==0||!track(e,g))return reset();
  press=null;clearTimeout(g.timer);
  if(g.started){stop();return}
  if(g.canFire){fire({dragged:!!g.dragging,duration:e.timeStamp-g.at});return}
  armed=g.key;ready()
 });
 for(const type of ['pointercancel','lostpointercapture'])on(surface,type,e=>{if(e.pointerId===press?.id)reset()});
 on(window,'blur',reset);on(window,'pagehide',reset);
 on(document,'visibilitychange',reset);
 signal?.addEventListener('abort',reset,{once:true});
 return {reset,pressed:()=>press!==null,armed:()=>armed!==null&&valid(armed),check(){
  if((press&&!active(press))||(armed!==null&&(!valid(armed)||!canPress())))reset()
 }};
}
