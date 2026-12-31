// Isolated pose adapter for the existing Ginkgo 2D figure painter.
// This does not create or claim a skeletal model. Keep it separate from the
// renderer until a visual review wires the same landmarks into figure().
import {proportions} from './city2d-avatar.js';

const finite=(value,fallback=0)=>Number.isFinite(value)?value:fallback;
const point=(x,y)=>({x,y});

/**
 * Describe the landmarks already used by city2d-art.js for one character pose.
 * Coordinates are local to the sprite, before the figure's size scale.
 * `phase` is the painter's signed step offset; `dir` is its left/right facing.
 */
export function characterRig(profile,{phase=0,dir=0,heldSide=0,flinch=0}={}){
 const model=proportions(profile);
 const facing=Math.sign(finite(dir))||1;
 const held=heldSide===-1||heldSide===1?heldSide:0;
 const stride=finite(phase)*model.stride;
 const neckY=-42+19*model.head;
 const hipY=-11*model.legs;
 const rotation=-.11*finite(flinch)*facing;
 const sides=[-1,1];
 return {
  scale:model.size,
  rotation,
  model:{width:model.width,head:model.head,shoulders:model.shoulders,legs:model.legs,stride:model.stride,lean:model.lean},
  landmarks:{
   headPivot:point(model.lean*facing,-42),
   neck:point(0,neckY),
   hip:point(0,hipY),
   legs:sides.map(side=>({
    side,
    hip:point(0,hipY),
    foot:point(side*5*model.width,-4+side*stride)
   })),
   arms:sides.map(side=>{
    const shoulder=held===side?point(side*6*model.shoulders,-22):point(side*9*model.shoulders,neckY);
    const elbow=held===side?point(side*8*model.shoulders,-18):point(side*10*model.shoulders,neckY+6-side*stride*.5);
    const hand=held===side?point(side*10.3*model.shoulders,-22):point(side*10*model.shoulders,neckY+11-side*stride);
    return {side,shoulder,elbow,hand,held:held===side}
   })
  }
 };
}

/** Project one local landmark through the painter's scale/flinch transform. */
export function projectRigPoint(frame,local,{x=0,y=0}={}){
 const cosine=Math.cos(frame.rotation),sine=Math.sin(frame.rotation);
 return {
  x:x+(local.x*cosine-local.y*sine)*frame.scale,
  y:y+(local.x*sine+local.y*cosine)*frame.scale
 };
}
