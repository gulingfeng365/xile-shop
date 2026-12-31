// Direct steering on WASD, screen-relative travel on arrows and touch.
// Vehicle speed is in street units / real second. Steering uses radians.
import {roadMotion} from './city2d-highway.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
// Ordinary physical touch only. The visible stick already supplies the
// main radial dead zone. Allow a small secondary axis tolerance, retain
// near-linear progression and keep the existing full input limits.
function touchAxis(value,dead,linear){
 const u=clamp((Math.abs(value)-dead)/(1-dead),0,1);
 return Math.sign(value)*u*(linear+(1-linear)*u);
}
export function streetInput(keys,a,b){
 const left=keys.has('KeyA'),right=keys.has('KeyD');
 const forward=keys.has('KeyW'),braking=keys.has('KeyS');
 const direct=left||right||forward||braking;
 const strength=direct?Number(forward):clamp(Math.hypot(a,b),0,1);
 return {direct,steer:Number(right)-Number(left),brake:braking||keys.has('Space'),
  strength,target:direct||!strength?null:Math.atan2(b,a)}
}
export function steerStreet(input,dt,heading,speed,turn,reverse,yawRate,wheelTurn){
 const aiming=input.target!==null;
 const delta=aiming?wrap(input.target-heading):0;
 const pace=clamp(speed/650,0,1);
 // Restrict abrupt high-speed lock without weakening a deliberate low
 // speed corner. Reversing the wheels inverts the chassis yaw only.
 const limit=clamp(turn,1.9,7)/(1+pace*pace*2.45);
 const wheel=input.direct?input.steer*.48:clamp(delta,-.48,.48);
 const analog=input.direct&&Number.isFinite(input.touchWheelbase)&&input.touchWheelbase>0;
 const travel=Math.max(0,speed);
 // Map the existing maximum wheel angle to the smooth safe yaw envelope
 // once, then scale that envelope by the actual angle. Saturating each
 // partial command independently made a highway nudge almost full lock.
 // A modest low-speed gain helps ordinary street corners; it fades at
 // speed while the original 5 m/s² side-grip and yaw limits remain.
 const comfort=travel>0?Math.min(limit,120/travel):limit;
 const fullLock=Math.tan(.48);
 const lowSpeedGain=1+1.1/(1+(travel/170)**2);
 const fullPhysical=analog?travel/input.touchWheelbase*fullLock*lowSpeedGain:0;
 const touchYaw=analog?Math.tan(wheel)/fullLock*fullPhysical/Math.hypot(1,fullPhysical/comfort):0;
 const target=input.direct?(analog?touchYaw:input.steer*limit*Math.min(1,speed/80))*(reverse?-1:1):
  clamp(delta*10,-limit,limit);
 const decay=target===0?22:Math.sign(target)*yawRate<0?26:16;
 const k=-Math.expm1(-decay*dt);
 const rate=yawRate+(target-yawRate)*k;
 const integrated=target*dt+(yawRate-target)*k/decay;
 const step=aiming?Math.sign(delta)*clamp(Math.sign(delta)*integrated,0,Math.abs(delta)):
  input.direct&&!(analog&&travel===0)?integrated:0;
 const done=aiming&&Math.abs(delta-step)<.001;
 return {heading:wrap(heading+(done?delta:step)),yawRate:done||(!aiming&&!input.direct)||analog&&travel===0?0:rate,
  wheelTurn:wheelTurn+(wheel-wheelTurn)*-Math.expm1(-15*dt)}
}

export function streetMotion(speed,dt,input,braking,limit,accel,heading){
 if(braking||input.brake||!input.strength)return roadMotion(speed,dt,false,braking||input.brake,limit,accel);
 const error=input.target===null?0:Math.abs(wrap(input.target-heading));
 const effort=input.strength;
 const target=limit*Math.min(1,effort*(.45+.55*effort));
 // Let a light stick command approach parking speed without snapping
 // velocity down to a cap, and shed speed ahead of a sharp direction change.
 const touch=Number.isFinite(input.touchWheelbase)&&input.touchWheelbase>0;
 // A significant held corner eases the ordinary touch accelerator to
 // the original lateral-grip envelope instead of accelerating until
 // even full steering feels ineffective. No instantaneous speed change:
 // the same distance-integrating gradual deceleration below owns it.
 const wheelAngle=touch ? .48*Math.abs(input.steer) : 0;
 const cornerCap=wheelAngle>0?Math.sqrt(120*input.touchWheelbase/Math.tan(wheelAngle)):Infinity;
 const cap=Math.min(target,Math.max(92,limit/(1+1.15*error*error)),cornerCap);
 if(speed>cap){
  const decel=error>1.2?315:155;
  const v=Math.min(speed,limit),t=Math.min(dt,Math.max(0,(v-cap)/decel));
  const next=v-t*decel;
  return {speed:next,distance:(v+next)*t/2+next*(dt-t)}
 }
 // A usable parking nudge and natural mid-stick pickup without changing
 // full throttle or either keyboard acceleration law.
 return roadMotion(speed,dt,true,false,cap,accel*(touch ? .52+.48*effort : .45+.55*effort))
}

// Local D/R selection policy. No gear ratios, speed override or motion
// authorization: the existing streetMotion/steerStreet owners integrate
// every frame. A dedicated brake never selects a direction.
export function transmissionPreference(storage){
 try{return storage?.getItem('xile-street-transmission-v1')==='manual'?'manual':'auto'}catch{return 'auto'}
}
export function saveTransmissionPreference(storage,mode){
 if(mode!=='auto'&&mode!=='manual')return false;
 try{storage?.setItem('xile-street-transmission-v1',mode);return true}catch{return false}
}
export function createStreetTransmission(){
 let pending=null,still=0,heldSince=null;
 const reset=()=>{pending=null;still=0;heldSince=null};
 return {reset,frame({mode,enabled,keys,a,b,heading,reverse,speed,dt,brake=false,inputX=null,inputY=null,touchWheelbase=null,touchTime=null}){
  const prior=streetInput(keys,a,b);
  if(mode!=='auto'||!enabled||![a,b,heading,speed,dt].every(Number.isFinite)){reset();return {input:prior,shiftTo:null}}
  const f=keys.has('KeyW'),r=keys.has('KeyS'),manualSteering=keys.has('KeyA')||keys.has('KeyD')||f||r;
  // Automatic street driving takes direction intent from the actual
  // longitudinal controller axis, not the rotated camera/world heading.
  // Legacy callers without raw axes keep their original geometric policy.
  const screen=Number.isFinite(inputX)&&Number.isFinite(inputY);
  const direct=manualSteering||screen;
  const keyboard=manualSteering||['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].some(k=>keys.has(k));
  const analog=screen&&!keyboard&&Number.isFinite(touchWheelbase)&&touchWheelbase>0;
  const profile=analog?{touchWheelbase:clamp(touchWheelbase,30,250)}:{};
  const steer=manualSteering?prior.steer:screen?(analog?touchAxis(inputX,.04,.90):clamp(inputX,-1,1)):prior.steer;
  const rawStrength=manualSteering?Number(f||r):screen?clamp(Math.abs(inputY),0,1):clamp(Math.hypot(a,b),0,1);
  const strength=analog?Math.abs(touchAxis(inputY,.04,.90)):rawStrength;
  const angle=direct||strength<.12?null:Math.atan2(b,a);
  const opposed=f&&r||screen&&(f||keys.has('ArrowUp'))&&(r||keys.has('ArrowDown'));
  let desired=null;
  if(!brake&&!keys.has('Space')&&!opposed){
   if(f||r)desired=r;
   else if(screen){
    const requestedReverse=inputY>0;
    // Small same-direction commands can creep; neutral jitter must not
    // request the opposite gear. Preserve the existing stationary shift.
    const threshold=analog ? (requestedReverse===reverse ? .04 : .085) : .12;
    if(rawStrength>=threshold)desired=requestedReverse;
   }else if(angle!==null){
    const delta=Math.abs(wrap(angle-heading));
    // Older direct-coordinate callers retain the geometric hysteresis.
    desired=delta>(reverse?Math.PI*.55:Math.PI*.75);
   }
  }
  const hold=()=>({...prior,direct,steer,strength:0,target:null,brake:true,...profile});
  if(brake||keys.has('Space')||opposed){reset();return {input:hold(),shiftTo:null}}
  if(desired===null){reset();return {input:{...prior,direct,steer,strength:0,target:null,brake:false,...profile},shiftTo:null}}
  if(desired!==reverse){
   // A physical stick can remain held through braking. Count that intent
   // once in real time, even when the renderer slices one frame into steps.
   // Never apply traction or change gear while the car is still rolling.
   if(analog&&Number.isFinite(touchTime)){
    if(pending!==desired||heldSince===null||touchTime<heldSince){
     pending=desired;heldSince=touchTime;still=0
    }
    if(speed>0||touchTime-heldSince<120)return {input:hold(),shiftTo:null};
    reset();return {input:hold(),shiftTo:desired}
   }
   if(speed>0){reset();return {input:hold(),shiftTo:null}}
   if(pending!==desired){pending=desired;still=0}
   still+=Math.max(0,Math.min(dt,.1));
   if(still<.28)return {input:hold(),shiftTo:null};
   reset();return {input:hold(),shiftTo:desired}
  }
  reset();
  const target=angle===null?null:wrap(angle+(reverse?Math.PI:0));
  return {input:{direct,steer,brake:false,strength,target,...profile},shiftTo:null}
 }};
}

// The original highway driver owns legal movement, gate stops and fares.
 // Adapt its longitudinal controls to the same stationary automatic gearbox
 // used on ordinary streets. A deliberate toll retreat remains manual.
export function highwayManualReason(trip){
 if(!trip)return '';
 if(trip.waitingGate||trip.failedGate||trip.etcPending||trip.manualGateEscape)return '收费口';
 if(trip.pullOver)return '驶离';
 if(trip.official&&trip.at<=(trip.entryAt??0)&&trip.speed===0)return '入口';
 return ''
}
const highwayForward=new Set(['KeyW']),highwayBackward=new Set(['KeyS']),highwayNeutral=new Set();
export function highwayTransmissionFrame(controller,{mode,trip,inputY,reverse,dt,brake=false,opposed=false}){
 const gas=inputY<-.12,back=inputY>.26,reason=highwayManualReason(trip);
 if(mode!=='auto'||reason){
  controller.reset();return {gas,brake:brake||back,shiftTo:null,reason}
 }
 const keys=gas?highwayForward:back?highwayBackward:highwayNeutral;
 const automatic=controller.frame({mode,enabled:true,keys,a:0,b:0,heading:0,reverse,speed:trip.speed,dt,brake:brake||opposed});
 return {gas:automatic.input.strength>0,brake:automatic.input.brake,shiftTo:automatic.shiftTo,reason}
}

// The planar speed integrator grants a distance, not a longitudinal
// coordinate plus a free lateral shift. Re-sample the existing lane assist
// at a shorter input distance on a bend/taper; preserve its same road path.
// Straight, off-lane, and already within-budget moves take the fast path.
export function laneStepWithinDistance(dx,dy,sample){
 const budget=Math.hypot(dx,dy);
 if(!Number.isFinite(budget)||budget===0)return [0,0];
 const direct=[dx,dy],valid=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
 const full=sample(dx,dy);
 if(!valid(full))return direct; // only normal static/dynamic checks may allow this move
 const length=Math.hypot(...full);
 if(length<=budget+1e-9)return full;
 const tolerance=Math.min(.0005,budget*.0001),under=1-5e-5;
 let lo=0,hi=1,best=[0,0],f=budget/length*under;
 // First proportional trial is nearly exact on a smooth taper. Bound
 // subsequent trials; never accept an overshooting/invalid projection.
 for(let i=0;i<12;i++){
  const p=sample(dx*f,dy*f),len=valid(p)?Math.hypot(...p):Infinity;
  if(len<=budget+1e-9){lo=f;best=p;if(budget-len<tolerance)return best}
  else hi=f;
  if(hi-lo<1e-6)break;
  const refine=Number.isFinite(len)&&len>0?f*budget/len*under:NaN;
  f=i<4&&refine>lo+1e-7&&refine<hi-1e-7?refine:(lo+hi)/2;
 }
 return Math.hypot(...best)>0?best:direct;
}
