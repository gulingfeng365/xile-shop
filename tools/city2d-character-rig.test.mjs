import test from 'node:test';
import assert from 'node:assert/strict';
import {characterRig,projectRigPoint} from '../site/city2d-character-rig.js';

const actors=[];
for(const [age,height] of [[8,120],[16,160],[35,175],[72,155]]){
 for(const gender of ['男','女'])for(let build=0;build<4;build++){
  actors.push({age,height,gender,build,hair:build,outfit:build});
 }
}

test('pose landmarks stay finite across child, teen, adult and elder silhouettes',()=>{
 for(const profile of actors){
  for(const dir of [-1,1])for(const heldSide of [-1,1]){
   const frame=characterRig(profile,{phase:.4,dir,heldSide,flinch:.2});
   assert.ok(frame.scale>0);
   assert.equal(frame.landmarks.legs.length,2);
   assert.equal(frame.landmarks.arms.length,2);
   for(const limb of [...frame.landmarks.legs,...frame.landmarks.arms]){
    for(const p of Object.values(limb)){
     if(p&&typeof p==='object'&&'x'in p){
      assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y));
      const screen=projectRigPoint(frame,p,{x:320,y:240});
      assert.ok(Number.isFinite(screen.x)&&Number.isFinite(screen.y));
     }
    }
   }
  }
 }
});

test('grip anchor follows the shoulder width and mirrors between hands',()=>{
 for(const profile of actors){
  const left=characterRig(profile,{heldSide:-1}).landmarks.arms[0];
  const right=characterRig(profile,{heldSide:1}).landmarks.arms[1];
  const shoulder=characterRig(profile).model.shoulders;
  assert.equal(left.held,true);
  assert.equal(right.held,true);
  assert.ok(Math.abs(left.hand.x+right.hand.x)<1e-9);
  assert.ok(Math.abs(left.hand.x/(-shoulder)-10.3)<1e-9);
  assert.ok(Math.abs(right.hand.x/shoulder-10.3)<1e-9);
 }
});

test('step offsets alternate the feet continuously and facing only changes turn lean',()=>{
 for(const profile of actors){
  const still=characterRig(profile,{phase:0,dir:1});
  const step=characterRig(profile,{phase:.01,dir:1});
  const otherDirection=characterRig(profile,{phase:.01,dir:-1});
  const [left,right]=step.landmarks.legs.map(leg=>leg.foot);
  const [leftStill,rightStill]=still.landmarks.legs.map(leg=>leg.foot);
  assert.ok(left.y-leftStill.y<0);
  assert.ok(right.y-rightStill.y>0);
  assert.ok(Math.abs((left.y-leftStill.y)+(right.y-rightStill.y))<1e-9);
  assert.equal(step.landmarks.headPivot.x,-otherDirection.landmarks.headPivot.x);
 }
});
