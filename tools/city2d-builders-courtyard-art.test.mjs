import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blockArt,frontStamp}=await import('../site/city2d-art.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const world=expand(region(simulate(0)),0,()=>{});
const at=(i,j)=>world.at(i*840+400,originY(j)+240);
function record(draw){
 const calls=[];let current=null;
 const pen=new Proxy({},{
  get(o,k){
   if(k in o)return o[k];
   if(k==='beginPath')return ()=>{current=null};
   if(k==='fillRect')return (...p)=>calls.push(['rect',o.fillStyle,...p]);
   if(k==='roundRect')return (...p)=>{current=p};
   if(k==='fill')return ()=>{if(current)calls.push(['rounded',o.fillStyle,...current])};
   return ()=>{};
  }
 });
 const previous=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>pen})};
 try{draw()}finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
 return calls;
}
const source=at(9399,11597),comparison=at(9398,11598),sourceId='district-0-9',comparisonId='district-0-7';
test('construction coop and processing plant have the existing same door type, but only the first gets distinct flat pavement',()=>{
 assert.deepEqual([source.key,comparison.key],[241573312,241594140]);
 const a=source.lots.find(q=>q.plotId===sourceId),b=comparison.lots.find(q=>q.plotId===comparisonId);
 assert.deepEqual([a.sector,b.sector,a.use,b.use,a.variant,b.variant],[9,7,'office','office',3,3]);
 for(const lot of [a,b]){
  const face=record(()=>frontStamp(lot));
  assert.ok(face.some(x=>x[0]==='rounded'&&x[1]==='#503e30'&&x[2]===lot.w/2-21&&x[3]===lot.h-49&&x[4]===42&&x[5]===50));
 }
 const snapshot=t=>JSON.stringify({lots:t.lots,stops:t.stops,boxes:t.boxes,trees:t.trees,water:t.water});
 const before=[snapshot(source),snapshot(comparison)];
 const stamp=(t,flat)=>record(()=>blockArt(t,flat,1));
 for(const flat of [true,false]){
  const picked=stamp(source,flat),control=stamp(comparison,flat);
  assert.deepEqual(picked.filter(a=>a[1]==='#b6a088'),[
   ['rounded','#b6a088',602,350,27,18,0],['rounded','#b6a088',692,350,27,18,0]]);
  assert.deepEqual(control.filter(a=>a[1]==='#b6a088'),[]);
  assert.equal(picked.filter(a=>['#c6af91','#d9c7a7','#a8927b','#c9b598'].includes(a[1])).length,18);
 }
 assert.deepEqual([snapshot(source),snapshot(comparison)],before);
});
test('each drawn strip is entirely on existing walkable off-road ground; old entrance approach stays in range',()=>{
 for(const x of [602,692])for(let u=x;u<=x+27;u++)for(let v=350;v<=368;v++){
  assert.ok(blocker('street',source.x+u,source.y+v,world,true)==null);
  assert.ok(pedestrianRoadPlace(source,source.x+u,source.y+v)==null);
 }
 const end=[source.x+675,source.y+336],door=source.stops[sourceId];
 assert.deepEqual(door.slice(0,4),[7895820,8350016,'喜乐城营造社','进入喜乐城营造社']);
 assert.ok(Math.hypot(door[0]-end[0],door[1]-end[1])<29);
 for(let v=336;v<=368;v++)
  assert.ok(blocker('street',end[0],source.y+v,world,true)==null);
});
