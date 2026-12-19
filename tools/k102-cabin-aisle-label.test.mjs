import assert from 'node:assert/strict';
import test from 'node:test';
import {cabinScene} from '../site/city2d-terminal.js';
import {connections,ordinaryRail} from '../site/city2d-hubs.js';

function paint(leg){
 const texts=[],rects=[],noop=()=>{};
 const c=new Proxy({fillText:(text,x,y)=>texts.push([text,x,y]),roundRect:(...rect)=>rects.push(rect),
  createLinearGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop,set:(o,k,v)=>(o[k]=v,true)});
 cabinScene(c,leg,1000);
 return {texts,rects};
}
test('the existing K102 walkway gains a non-interactive label in both exact directions',()=>{
 assert.deepEqual(ordinaryRail?.path,['喜乐西站','松泽湖站']);
 for(const [from,to] of [ordinaryRail.path,ordinaryRail.path.slice().reverse()]){
  const {texts,rects}=paint({line:ordinaryRail,from,to});
  assert.deepEqual(texts.filter(([s])=>s==='过道'),[['过道',420,430]]);
  assert.ok(texts.some(([s])=>s.includes(to)));
  assert.ok(rects.some(([x,y,w,h])=>x===22&&y===353&&w===796&&h===101));
  assert.ok(rects.some(([x,y,w,h])=>x===389&&y===420&&w===62&&h===20));
 }
 const [f,t]=ordinaryRail.path;
 for(const [from,to] of [[f,f],[f,'云埠东站']])assert.ok(!paint({line:ordinaryRail,from,to}).texts.some(([s])=>s==='过道'));
 const g=connections.find(l=>l.name==='G101'&&l.mode==='高铁');
 assert.ok(!paint({line:g,from:g.path[0],to:g.path[1]}).texts.some(([s])=>s==='过道'));
});
