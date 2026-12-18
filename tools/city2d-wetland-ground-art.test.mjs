import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {coreI,coreJ}=await import('../site/city2d-grid.js');
const {blockArt}=await import('../site/city2d-art.js');
const {lakeFooting}=await import('../site/city2d-geometry.js');
const world=expand(region(simulate(0)),0,()=>{});
const at=(i,j)=>world.at(i*840+400,originY(j)+220);
function capture(t,flat){
 const paints=[],nothing=()=>{};let form=[];
 const pen=new Proxy({},{
  get(o,k){
   if(k in o)return o[k];
   if(k==='beginPath')return ()=>{form=[]};
   if(['ellipse','roundRect','lineTo','moveTo','bezierCurveTo'].includes(k))
    return (...args)=>{form.push([k,...args])};
   if(k==='fill')return ()=>{if(form.length)paints.push([o.fillStyle,...form])};
   if(k==='stroke')return ()=>{if(form.length)paints.push([o.strokeStyle,...form])};
   return nothing;
  }
 });
 const previous=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>pen})};
 try{blockArt(t,flat,1)}finally{
  if(previous===undefined)delete globalThis.document;else globalThis.document=previous
 }
 return paints;
}
const centers=(ops,color)=>ops.filter(p=>p[0]===color&&p[1][0]==='ellipse').map(p=>p[1].slice(1,3));
test('existing ginkgo wetlands show reeds rather than false lake-blue, preserving their bounds',()=>{
 for(const [i,j,key,id,kind,expected] of [
  [9379,11614,2562,'plot-ginkgo-5126','wetland',[640,270]],
  [9364,11614,2547,'plot-ginkgo-5215','wetland',[170,590]]
 ]){
  const tile=at(i,j);
  const datum=tile.lots.find(l=>l.plotId===id);
  assert.equal(tile.key,key);assert.equal(datum.terrain,kind);
  assert.equal(tile.water,undefined);assert.equal(tile.lake,false);
  assert.equal(lakeFooting(tile,tile.x+expected[0],tile.y+expected[1]),null);
  assert.ok(tile.boxes.some(([u,v,w,h])=>u===datum.u-116&&v===datum.v-124&&w===232&&h===128));
  const state=JSON.stringify({lots:tile.lots,boxes:tile.boxes,stops:tile.stops,trees:tile.trees});
  for(const flat of [true,false]){
   const seq=capture(tile,flat);
   assert.deepEqual(centers(seq,'#708459'),[expected]);
   assert.ok(!centers(seq,'#579998').some(p=>p[0]===expected[0]&&p[1]===expected[1]));
   assert.ok(centers(seq,'#8f673f').length>15);
   if(key===2547)assert.ok(centers(seq,'#579998').some(p=>p[0]===170&&p[1]===270));
   assert.deepEqual(capture(tile,flat),seq);
  }
  assert.equal(JSON.stringify({lots:tile.lots,boxes:tile.boxes,stops:tile.stops,trees:tile.trees}),state);
 }
});
test('named central park retains its real deep lake and published entrances',()=>{
 const lake=at(coreI+1,coreJ+1);
 assert.equal(lake.key,121);assert.equal(lake.lake,true);
 assert.deepEqual(lake.water,[420,343,212,119]);
 assert.deepEqual(centers(capture(lake,true),'#579998'),[[420,343]]);
 assert.equal(lakeFooting(lake,lake.x+420,lake.y+343)?.kind,'deep');
 assert.deepEqual(Object.keys(lake.stops),['入口','银杏坡','湖心桥','风铃亭','stop121']);
});
