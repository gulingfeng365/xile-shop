import test from 'node:test';
import assert from 'node:assert/strict';
import {frontageWalk} from '../site/city2d-journey-guide.js';

// Survey from 杏花信用社, 9403·11609, relative to the block origin.
// Include the expanded bench, the shop frontage and the roadway.
const target={x:-3560,y:-7532};
const roadPlace=(_x,y)=>y>=368?'road':null;
const clear=(a,b,c,d)=>{
 const steps=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)));
 for(let k=0;k<=steps;k++){
  const x=a+(c-a)*k/steps,y=b+(d-b)*k/steps;
  if(y<=345||x>=57&&x<=133&&y<=359)return false;
 }
 return true;
};
test('the credit union frontage advances on foot with a swept bend around the seat',()=>{
 const points=frontageWalk([135,352],target,{clear,roadPlace});
 assert.deepEqual(points,[[135,362],[7,362]]);
 assert.deepEqual(frontageWalk([251,352],target,{clear,roadPlace}),[[171,352]]);
});
test('a road, zebra or obstruction across the only bypass leaves the walker waiting',()=>{
 for(const kind of ['road','zebra']){
  assert.equal(frontageWalk([135,352],target,{clear,roadPlace:(_,y)=>y>=360?kind:null}),null);
 }
 assert.equal(frontageWalk([135,352],target,{roadPlace,clear:(a,b,c,d)=>clear(a,b,c,d)&&!(a>=100&&c<=100)}),null);
 assert.equal(frontageWalk([135,352],{x:20,y:300},{clear,roadPlace}),null);
});
