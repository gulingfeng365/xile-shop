import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {region,simulate,originY,width}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {address}=await import('../site/city2d-jobs.js');
const {createWorldSceneClock,nightLighting}=await import('../site/city2d-world-calendar.js');
const {drawElevation}=await import('../site/city2d-towers.js');
const world=expand(region(simulate(0)),0,()=>{});
const civic=address(0,0);
const tile=Array.from({length:13*13},(_,k)=>world.at((civic.i+k%13-6)*width,originY(civic.j+Math.floor(k/13)-6)))
 .find(b=>b?.towers?.length);
const lot=tile?.towers[0];
const hour=3_600_000;

function brush(label){
 const ops=[];
 const state={globalAlpha:1,globalCompositeOperation:'source-over'};
 const stack=[];
 const c=new Proxy({
  ops,save(){stack.push({...state})},restore(){Object.assign(state,stack.pop())},
  drawImage(img,...args){ops.push(['image',img.label,state.globalAlpha,state.globalCompositeOperation,...args])},
  arc(...args){ops.push(['arc',...args])},
  fillRect(...args){ops.push(['rect',state.fillStyle,...args])},
  createRadialGradient(...args){ops.push(['hole',...args]);return {addColorStop(){}}}
 },{
  get(t,k){return t[k]??state[k]??(()=>{})},
  set(_t,k,v){state[k]=v;return true}
 });
 return {label,ctx:c,getContext:()=>c}
}
function fixture(){
 const canvases=[];
 globalThis.document={createElement(tag){assert.equal(tag,'canvas');const b=brush('offscreen-'+canvases.length);canvases.push(b);return b}};
 return canvases
}
function light(start,delta){
 const clock=createWorldSceneClock();
 assert.ok(clock.observe({worldMs:(start-8)*hour,paused:false,protocol:'world63-dual-phase-v1',motionMs:677,rate:1.5,revision:1},null,0));
 return nightLighting(clock.preciseHour((.75*hour+delta)/1.5))
}
test('top-down formal buildings smoothly blend windows but retain identical geometry across dusk and dawn',()=>{
 assert.ok(lot?.tower?.floors>=12,'use a genuine tall building near 喜乐城市政厅');
 const minted=fixture(), dest=brush('screen').ctx;
 const [x,y]=[tile.x+lot.u,tile.y+lot.v-100];
 const render=(mix,isOccluded)=>drawElevation(dest,tile,lot,isOccluded?x:Infinity,isOccluded?y:Infinity,mix,null,[],true);

 render(0,false);render(1,false);
 assert.equal(minted.length,2);
 const [day,night]=minted.map(b=>b.ctx.ops.slice());
 const arcs=ops=>ops.filter(op=>op[0]==='arc');
 assert.ok(arcs(day).length>0,'real tower plants or roof have curved geometry');
 assert.deepEqual(arcs(day),arcs(night),'night windows do not mutate roof or terrace plants');
 assert.notDeepEqual(day.filter(o=>o[0]==='rect'),night.filter(o=>o[0]==='rect'),'windows visibly differ between day and night');
 assert.equal(dest.ops.length,2,'full day and night each use one direct cached blit');

 for(const start of [18,29]){
  for(const delta of [-1000,0,1000]){
   const amount=light(start,delta);
   render(amount,true);
   assert.equal(minted.length,3,'both sprites and one scratch canvas, not an atlas per instant');
   const baked=minted[2].ctx.ops;
   const pair=baked.filter(op=>op[0]==='image').slice(-2);
   assert.deepEqual(pair.map(op=>[op[1],op[2],op[3]]),[
    ['offscreen-0',1-amount,'source-over'],['offscreen-1',amount,'lighter']
   ]);
   assert.ok(baked.some(op=>op[0]==='hole'),'original nearby player reveal still applied');
  }
  assert.ok(Math.abs(light(start,-1000)-light(start,1000))<.001,'no step at former rapid lighting threshold');
 }
 assert.equal(minted[0].ctx.ops.length,day.length);assert.equal(minted[1].ctx.ops.length,night.length);
});
test('formal view and low-altitude scene both pass their shared light to the real facade renderer',()=>{
 const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(src,/drawElevation\(ctx,tile,lot,x,y,nightMix,nav&&street\[nav\],focus,fadeBuildings\)/);
 assert.match(src,/const towers=\[\],actors=\[\],light=lighting\(\)/);
 assert.match(src,/drawElevation\(ctx,tile,lot,Infinity,Infinity,light\)/);
});
