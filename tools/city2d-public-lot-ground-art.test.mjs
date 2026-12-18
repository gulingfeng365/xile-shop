import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {coreI,coreJ}=await import('../site/city2d-grid.js');
const {blockArt}=await import('../site/city2d-art.js');
const {lakeFooting}=await import('../site/city2d-geometry.js');
const world=expand(region(simulate(0)),0,()=>{});
const at=(i,j)=>world.at(i*840+400,originY(j)+200);
const capture=t=>{
 const paints=[],nothing=()=>{};let form=null;
 const pen=new Proxy({},{
  get(o,k){
   if(k in o)return o[k];
   if(k==='beginPath')return ()=>{form=null;};
   if(k==='ellipse'||k==='roundRect')return (...args)=>{form=[k,...args];};
   if(k==='fill')return ()=>{if(form)paints.push([o.fillStyle,...form]);};
   return nothing;
  }
 });
 globalThis.document={createElement:()=>({getContext:()=>pen})};
 try{blockArt(t,true,1);}finally{delete globalThis.document;}
 return paints;
};
const texts=(seq,ink)=>seq.filter(p=>p[0]===ink);
test('neighboring civic and health lots replace identical false-water motifs, in their original painted footprints',()=>{
 const plaza=at(9397,11597),clinic=at(9397,11598);
 assert.deepEqual([plaza.key,clinic.key],[241573310,241594139]);
 assert.deepEqual([plaza.lots[0].plotId,clinic.lots[0].plotId],['district-0-0','district-0-4']);
 assert.deepEqual([plaza.lots[0].use,clinic.lots[0].use],['civic','healthcare']);
 for(const tile of [plaza,clinic]){
  assert.equal(tile.landscape.kind,'woodland');assert.equal(tile.water,undefined);assert.equal(tile.lake,false);
  const state=structuredClone({stops:tile.stops,boxes:tile.boxes,lots:tile.lots,trees:tile.trees});
  const pixels=capture(tile),own=tile===plaza?'#c8b794':'#769654',other=tile===plaza?'#769654':'#c8b794';
  assert.equal(texts(pixels,'#68aeaa').length,0);
  assert.equal(texts(pixels,own).length,4);
  assert.equal(texts(pixels,other).length,0);
  assert.deepEqual(capture(tile),pixels);
  assert.deepEqual({stops:tile.stops,boxes:tile.boxes,lots:tile.lots,trees:tile.trees},state);
 }
});
test('neighboring courthouse is outside the pilot, and the genuine navigable park lake remains',()=>{
 const court=at(9398,11597),lake=at(coreI+1,coreJ+1);
 assert.equal(court.key,241573311);
 assert.deepEqual(texts(capture(court),'#68aeaa').map(p=>p.slice(1,6)),
  [['ellipse',44,312,20,9],['ellipse',44,589,20,9],['ellipse',771,312,20,9],['ellipse',771,589,20,9]]);
 assert.equal(lake.key,121);assert.equal(lake.lake,true);
 assert.deepEqual(lake.water,[420,343,212,119]);
 assert.deepEqual(Object.keys(lake.stops),['入口','银杏坡','湖心桥','风铃亭','stop121']);
 const drawings=capture(lake);
 assert.equal(drawings.length,3101);
 assert.equal(texts(drawings,'#c8b794').length,0);assert.equal(texts(drawings,'#769654').length,0);
 assert.equal(lakeFooting(lake,lake.x+420,lake.y+343)?.kind,'deep');
});
