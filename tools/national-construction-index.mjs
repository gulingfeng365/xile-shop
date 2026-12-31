// Select actual vacant cadastral plots near each C38 settlement. One-time
// developer build. Rows are compressed per settlement, with stable lot order.
// Usage: CITY_NATIONAL=1 node tools/national-construction-index.mjs national-index [first stride end]
import assert from 'node:assert/strict';
import {readFileSync,existsSync,writeFileSync,renameSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {developmentOutput} from './national-output.mjs';
import data from './national-snapshot.mjs';
import {places,candidates} from './national-cadastral.mjs';
import {national} from '../site/city2d-grid.js';
import {simulate,region} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {constructionDemand} from '../development/society/national-life/construction-demand.js';
import {buildingCount} from '../development/society/national-life/construction-blocks.js';
import {developTile,connectedRoad,compass} from '../development/society/national-life/construction-roads.js';
import {streetPack} from './national-street-pack.mjs';
const [directory='development/society/national-life/index',first='0',stride='1',end='63']=process.argv.slice(2);
assert.ok(national && [+first,+stride,+end].every(Number.isSafeInteger)&&+first>=0&&+first<+end&&+stride>0&&+end<=63);
const dir=developmentOutput(join(directory,'build'));
mkdirSync(dir,{recursive:true});
const pack=streetPack(data,directory);
const world=expand(region(simulate(0)),0,()=>{});
const protectedKeys=new Set(),rural=pack.streets.map(st=>{
 const rows=JSON.parse(gunzipSync(Buffer.from(st.rural.rows,'base64')));
 for(const [n] of rows)protectedKeys.add(Math.floor(n/4));
 return rows;
});
function varint(bytes,k){
 assert.ok(Number.isSafeInteger(k)&&k>=0);
 while(k>127){bytes.push((k%128)+128);k=Math.floor(k/128)}
 bytes.push(k);
}
function prepare(c){
 const city=c.city;
 const demand=constructionDemand(c,pack.streets[city].mix,rural[city]);
 const used=new Set(),bytes=[],levels=[];
 const stats={buildings:0,floors:0,units:0,blocks:0,extended:0,faces:[0,0,0,0],eastLink:0,westLink:0};
 const groups=[];
 for(const r of demand.rows)for(const s of r.sites){
   const p=places.get(s.settlementId);
   const height=p.kind==='village'||p.kind==='hamlet'?3:p.kind==='dispersed'?2:
      p.kind==='town'?6:p.floors[2];
   const count=buildingCount(s,height);
   levels.push(height);
   stats.floors+=s.units-Math.floor(s.bySize[0]/2);
   stats.units+=s.units;
   groups.push({p,s,count,plots:[]});
 }
 // Settle all footprint-contained sites before considering same-district
 // extension parcels. Never displace another settlement's selected buildings.
 for(const extension of [false,true]){
   for(const {p,s,count,plots} of groups){
     if(plots.length===count)continue;
     for(const {x,y,key} of candidates(p,extension)){
       if(used.has(key)||protectedKeys.has(key))continue;
       const base=world.at(x+420,y+220);
       if(!base||base.key!==key)continue;
       const t=developTile(base,city);
       if(!t)continue;
       const link=connectedRoad(t,world);
       if(!link)continue;
       stats[link===1?'eastLink':'westLink']++;
       used.add(key);
       stats.blocks++;
       for(const g of t.initialHousing){
         const face=compass.indexOf(g.face);
         const door=key*4+g.slot;
         assert.equal(t.lots[g.slot].plotId,'road-'+door);
         plots.push([door,face,link]);
         if(extension)stats.extended++;
         stats.buildings++;stats.faces[face]++;
         if(plots.length===count)break;
       }
       if(plots.length===count)break;
     }
     if(extension)assert.equal(plots.length,count,p.id);
   }
 }
 for(const {count,plots} of groups){
   assert.equal(plots.length,count);
   let last=0;
   for(const [door,face,dir] of plots.sort((a,b)=>a[0]-b[0])){
     assert.ok(door>last);
     varint(bytes,(door-last)*8+face*2+Number(dir===1));
     last=door;
   }
 }
 const raw=Buffer.from(bytes);
 assert.equal(stats.units,demand.units);
 return {version:1,city,stats,levels,bytes:raw.length,sha256:createHash('sha256').update(raw).digest('hex'),
   rows:gzipSync(raw,{level:9}).toString('base64')};
}
for(let city=+first;city<+end;city+=+stride){
 const path=developmentOutput(join(dir,'city-'+city+'.json'));
 if(existsSync(path)){assert.equal(JSON.parse(readFileSync(path)).city,city);continue}
 const then=performance.now();
 const out=prepare(data.cities[city]);
 writeFileSync(developmentOutput(path+'.partial'),JSON.stringify(out));
 renameSync(path+'.partial',path);
 console.log(city,Math.round(performance.now()-then),out.stats.buildings,out.stats.units,out.stats.extended,out.stats.faces);
}
