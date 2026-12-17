import test from 'node:test';
import assert from 'node:assert/strict';
import {boulevard} from '../site/city2d-boulevard.js';
import {metresFor} from '../site/city2d-grid.js';
import {express,rail} from '../site/city2d-corridors.js';

test('side-street zebra painting spans both lanes without invading the main road',()=>{
 for(const tram of [false,true]){
  const painted=[];
  const ctx=new Proxy({roundRect:(...bounds)=>painted.push(bounds),createLinearGradient:()=>({addColorStop(){}})},
   {get:(o,k)=>o[k]??(()=>{})});
  boulevard(ctx,{avenue:{tram,city:0}},true);
  const half=tram?rail.half:express.half;
  assert.equal(metresFor(492-348),6);
  for(const side of [-1,1]){
   const y=rail.mid+side*(half+32)-24;
   const bits=painted.filter(([_x,top,w,h])=>top===y&&w===6&&h===48);
   assert.equal(bits.length,14);
   assert.equal(Math.min(...bits.map(([x])=>x)),352);
   assert.equal(Math.max(...bits.map(([x,,w])=>x+w)),488);
   assert.ok(y>=0&&y+48<=720);
   assert.ok(side<0?y+48<=rail.mid-half:y>=rail.mid+half);
  }
 }
});
