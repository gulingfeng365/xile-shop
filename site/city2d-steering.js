// Direct steering on WASD, screen-relative travel on arrows and touch.
// Vehicle speed is in street units / real second. Steering uses radians.
import {roadMotion} from './city2d-highway.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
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
 const target=input.direct?input.steer*limit*Math.min(1,speed/80)*(reverse?-1:1):
  clamp(delta*10,-limit,limit);
 const decay=target===0?22:Math.sign(target)*yawRate<0?26:16;
 const k=-Math.expm1(-decay*dt);
 const rate=yawRate+(target-yawRate)*k;
 const integrated=target*dt+(yawRate-target)*k/decay;
 const step=aiming?Math.sign(delta)*clamp(Math.sign(delta)*integrated,0,Math.abs(delta)):
  input.direct?integrated:0;
 const done=aiming&&Math.abs(delta-step)<.001;
 return {heading:wrap(heading+(done?delta:step)),yawRate:done||(!aiming&&!input.direct)?0:rate,
  wheelTurn:wheelTurn+(wheel-wheelTurn)*-Math.expm1(-15*dt)}
}

export function streetMotion(speed,dt,input,braking,limit,accel,heading){
 if(braking||input.brake||!input.strength)return roadMotion(speed,dt,false,braking||input.brake,limit,accel);
 const error=input.target===null?0:Math.abs(wrap(input.target-heading));
 const effort=input.strength;
 const target=limit*Math.min(1,effort*(.45+.55*effort));
 // Let a light stick command approach parking speed without snapping
 // velocity down to a cap, and shed speed ahead of a sharp direction change.
 const cap=Math.min(target,Math.max(92,limit/(1+1.15*error*error)));
 if(speed>cap){
  const decel=error>1.2?315:155;
  const v=Math.min(speed,limit),t=Math.min(dt,Math.max(0,(v-cap)/decel));
  const next=v-t*decel;
  return {speed:next,distance:(v+next)*t/2+next*(dt-t)}
 }
 return roadMotion(speed,dt,true,false,cap,accel*(.45+.55*effort))
}
