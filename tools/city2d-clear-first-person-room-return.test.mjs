import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
globalThis.devicePixelRatio=1;
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {perspectiveView}=await import('../site/city2d-perspective.js');
const world=expand(region(simulate(0)),0,()=>{});
assert.equal(world.at(8932356.5,7697160).key,222682643);
const record=({perspectiveView,world})=>{
 const stack=[],rendered=[],noop=()=>{};
 const ctx=new Proxy({globalAlpha:1,globalCompositeOperation:'source-over'},{
  get(o,k){if(k in o)return o[k];
   if(k==='save')return ()=>stack.push({globalAlpha:o.globalAlpha,globalCompositeOperation:o.globalCompositeOperation});
   if(k==='restore')return ()=>Object.assign(o,stack.pop());
   if(k==='createLinearGradient')return ()=>{const stops=[];return {stops,addColorStop:(at,c)=>stops.push([at,c])}};
   if(k==='fillRect')return (x,y,w,h)=>rendered.push({rect:[x,y,w,h],style:typeof o.fillStyle==='string'?o.fillStyle:o.fillStyle?.stops,alpha:o.globalAlpha,composite:o.globalCompositeOperation});
   return noop;
  }
 });
 const canvas={dataset:{},getContext:()=>ctx,getBoundingClientRect:()=>({width:640,height:360})};
 const scene=perspectiveView(canvas,{initial:0,figure:noop,canSee:()=>true});
 function sample(t,room,x,y,nightMix=0){
  rendered.length=0;
  scene.frame({x,y,room,world,people:[],props:[],night:false,nightMix,t});
  return {prime:rendered.slice(0,2),overlays:rendered.slice(2).filter(o=>o.rect[0]===0&&o.rect[1]===0&&o.rect[2]===640&&o.rect[3]===360),
   stack:stack.length,frame:canvas.dataset.paint};
 }
 const street=[8932356.5,7697160];
 return {first:sample(40,'street',...street),indoor:sample(80,'metro-test:1',420,490),return:sample(120,'street',...street)};
};
test('clear noon street colour is fully repainted after a room draw in the actual first-person renderer',()=>{
 const frames=record({perspectiveView,world});
 assert.deepEqual(frames.first.prime,frames.return.prime);
 assert.deepEqual(frames.first.prime.map(n=>n.style),[[[0,'rgb(141,194,181)'],[1,'rgb(244,232,179)']],'rgb(181,188,136)']);
 assert.deepEqual(frames.indoor.prime[1].style,'#bbb6a2');
 for(const [i,value] of [frames.first,frames.indoor,frames.return].entries()){
  assert.equal(value.frame,String(i+1));assert.equal(value.stack,0);
  assert.equal(value.prime[0].alpha,1);assert.equal(value.prime[0].composite,'source-over');
  assert.deepEqual(value.overlays,[]);
 }
});
