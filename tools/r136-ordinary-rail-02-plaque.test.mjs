import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {hasOrdinaryRail,ordinaryRail,ordinaryRailGate,terminals} from '../site/city2d-hubs.js';
import {terminalHall} from '../site/city2d-terminal.js';

test('original public 02 plaque names the lower ordinary-rail gate and does not relabel 01 or airports',()=>{
 assert.deepEqual(ordinaryRail.path,['喜乐西站','松泽湖站']);
 for(const name of [...ordinaryRail.path,'云埠东站','云埠海湾机场']){
  const q=terminals.find(t=>t.name===name),seen=[],rectangles=[],noop=()=>{};
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop}),
   fillText:(text,x,y)=>seen.push({text,x,y}),roundRect:(...a)=>rectangles.push(a)},
  {get:(o,k)=>o[k]??noop,set:(o,k,v)=>(o[k]=v,true)});
  terminalHall(ctx,q,0,true);
  const plaque=seen.find(l=>l.text.startsWith('02'));
  if(hasOrdinaryRail(name)){
   assert.deepEqual(plaque,{text:'02 普铁检票 ↓',x:420,y:283});
   assert.equal(plaque.x,ordinaryRailGate.x);
   assert(plaque.y<ordinaryRailGate.y);
   assert(rectangles.some(([x,y,w,h])=>x===367&&y===273&&w===106&&h===21));
  }else assert.equal(plaque,undefined);
  assert(seen.some(l=>l.text===(q.mode==='航空'?'A  登机口  ↑':'01  检票口  ↑')));
 }
});
