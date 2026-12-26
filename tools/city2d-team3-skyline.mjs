// CITY_NATIONAL=1 node tools/city2d-team3-skyline.mjs
// 只读量化历史天际线坐标换算的影响。试算在临时副本执行，不写地图、地籍或门点。
import assert from 'node:assert/strict';
import {cpSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';

assert.equal(process.env.CITY_NATIONAL,'1');
const root=fileURLToPath(new URL('../site/',import.meta.url));
const sample=async root=>{
 const load=name=>import(pathToFileURL(join(root,'city2d-'+name+'.js')).href);
 const {region,simulate,width,originY}=await load('region');
 const {wards}=await load('atlas');
 const {expand}=await load('roam');
 const {cityNames}=await load('cities');
 return {wards,cityNames,world(year){
  const w=expand(region(simulate(0)),year,()=>{});
  return (i,j)=>w.at(i*width,originY(j))
 }}
};
const tmp=mkdtempSync(join(tmpdir(),'xl32-tower-'));
try{
 cpSync(root,tmp,{recursive:true,filter:name=>name===root||name===root.slice(0,-1)||/\.(js|mjs|json)$/.test(name)});
 const code=join(tmp,'city2d-towers.js');
 const old=readFileSync(code,'utf8');
 const needle='[[210,78],[195,68]]][city];';
 assert.equal(old.split(needle).length,2,'天际线锚点已变，请对照现行生成规则复测');
 const trial=old.replace(needle,needle.slice(0,-1)+'.map(([u,v])=>placeBlock(area.city,u,v));');
 writeFileSync(code,"import {placeBlock} from './city2d-grid.js';\n"+trial);
 const a=await sample(root),b=await sample(tmp);
 assert.deepEqual(a.wards,b.wards);
 for(const year of [0,12]){
  const before=a.world(year),after=b.world(year);
  for(const city of [0,1,2]){
   const result={year,city:a.cityNames[city],blocks:0,old:0,trial:0,newTowers:0,floors:0,renamed:0,footprint:0,movedDoors:0,doorSet:0};
   for(const ward of a.wards.filter(w=>w.city===city)){
    for(let i=ward.i-6;i<ward.i+6;i++)for(let j=ward.j-6;j<ward.j+6;j++){
     const ta=before(i,j),tb=after(i,j);
     assert.equal(ta.key,tb.key);
     result.blocks++;
     result.old+=ta.towers?.length??0;
     result.trial+=tb.towers?.length??0;
     assert.equal(ta.lots.length,tb.lots.length);
     for(const [index,l] of ta.lots.entries()){
      const q=tb.lots[index];
      assert.equal(l.plotId,q.plotId);
      assert.equal(l.use,q.use);
      if(!l.tower&&q.tower)result.newTowers++;
      if(l.tower&&q.tower&&l.tower.floors!==q.tower.floors)result.floors++;
      if(l.name!==q.name)result.renamed++;
      if(l.u!==q.u||l.v!==q.v||l.w!==q.w||l.footprint!==q.footprint)result.footprint++;
     }
     for(const key of new Set([...Object.keys(ta.stops),...Object.keys(tb.stops)])){
      const s=ta.stops[key],q=tb.stops[key];
      if(!s||!q){result.doorSet++;continue}
      if(s[0]!==q[0]||s[1]!==q[1])result.movedDoors++;
     }
    }
   }
   assert.equal(result.blocks,4320);
   console.log(JSON.stringify(result));
  }
 }
}finally{rmSync(tmp,{recursive:true,force:true})}
