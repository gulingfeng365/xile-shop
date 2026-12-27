import {developmentOutput} from './national-output.mjs';
// Reproducible local street index. This enumerates static map geometry, not
// dynamic buildings, saves, occupants or rights. Supply consumers must resolve
// a chosen room again against their own current map before considering it.
import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {urbanWardCells,urbanEnvelopeBounds,urbanEnvelopeCells} from '../development/society/world63-urban-physical-stock.mjs';
import {region,simulate,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {urbanFootprint} from '../site/city2d-nation.js';
import {areaAt} from '../site/city2d-atlas.js';
import {blockKey,national} from '../site/city2d-grid.js';
import {dwellingFloors} from '../site/city2d-residential-units.js';
import {inspectFamilyOrStudioBuilding,planUrbanFamilyOrStudios,urbanFamilyGeometryAuthority as auth} from '../site/city2d-urban-family-interiors.js';

const [directory,first='0',stride='1',end='63']=process.argv.slice(2);
assert.ok(national && directory && [+first,+stride,+end].every(Number.isSafeInteger) &&
  +first>=0 && +first<+end && +end<=63 && +stride>0,'CITY_NATIONAL=1 node tools/national-street-index.mjs DIR [FIRST STRIDE END]');
developmentOutput(directory);
mkdirSync(directory,{recursive:true});
const map=expand(region(simulate(0)),0,()=>{});
function* streetCells(city){
 for(const p of urbanWardCells(city)){
   const a=areaAt(p.i,p.j);
   if(a?.city===city&&!a.village)yield p;
 }
 const b=urbanEnvelopeBounds(city), n=(b.i1-b.i0+1)*(b.j1-b.j0+1);
 for(let offset=0;offset<n;offset+=144){
   for(const p of urbanEnvelopeCells(city,offset,144)){
     if(!areaAt(p.i,p.j)&&urbanFootprint(p.i,p.j)?.city===city)yield p;
   }
 }
}

// Common case: the exact per-building inspector finds the same largest
// family layout on every inhabited floor. A split can never be counted on
// top of that family. Unusual buildings are evaluated floor by floor.
function pattern(tile,lot,x){
 const floors=dwellingFloors(lot), n=floors.length;
 const uniform=[2,3,4].find(beds=>x['maxFamily'+beds]===n);
 if(uniform && (!x.studioSplitFloors||x.studioSplitFloors===n&&x.studioUnits===2*n)){
   return [uniform,x.studioSplitFloors?2:0,floors];
 }
 const groups=new Map();
 for(const floor of floors){
   const p=planUrbanFamilyOrStudios(map,tile,lot,floor,auth);
   if(!p?.maxFamilyBeds&&!p?.maxStudioUnits)continue;
   const key=p.maxFamilyBeds*10+p.maxStudioUnits;
   if(!groups.has(key))groups.set(key,[p.maxFamilyBeds,p.maxStudioUnits,[]]);
   groups.get(key)[2].push(floor);
 }
 return [...groups.values()].flat();
}
function varint(out,x){
 assert.ok(Number.isSafeInteger(x)&&x>=0);
 while(x>127){out.push((x%128)+128);x=Math.floor(x/128)}
 out.push(x);
}
function survey(city){
 const records=[],patterns=[],lookup=new Map();
 const counts={tiles:0,entrances:0,eligibleBuildings:0,dwellingFloors:0,familyFloors:0,studioFloors:0,
   maxFamily2:0,maxFamily3:0,maxFamily4:0,studioUnits:0};
 for(const c of streetCells(city)){
   const t=map.at(c.i*840+420,originY(c.j)+220);
   if(!t||t.districtSettlement||t.lake||t.water||c.outer&&t.urbanCity!==city)continue;
   const key=blockKey(c.i,c.j);
   assert.equal(t.key,key);
   counts.tiles++;
   for(const lot of t.lots){
     const x=inspectFamilyOrStudioBuilding(map,t,lot,auth);
     if(!x)continue;
     counts.entrances++;
     counts.dwellingFloors+=x.actualDwellingFloors;
     if(!x.familyCapableFloors&&!x.studioSplitFloors)continue;
     const id=Number(lot.plotId.slice(5));
     assert.ok(Number.isSafeInteger(id)&&Math.floor(id/4)===key&&'road-'+id===lot.plotId);
     const p=pattern(t,lot,x),signature=JSON.stringify(p);
     if(!lookup.has(signature)){lookup.set(signature,patterns.length);patterns.push(p)}
     records.push([id,lookup.get(signature)]);
     counts.eligibleBuildings++;
     counts.familyFloors+=x.familyCapableFloors;
     counts.studioFloors+=x.studioSplitFloors;
     counts.studioUnits+=x.studioUnits;
     for(const n of [2,3,4])counts['maxFamily'+n]+=x['maxFamily'+n];
   }
 }
 const bytes=[];
 let last=0;
 for(const [id,index] of records.sort((a,b)=>a[0]-b[0])){
   assert.ok(id>last,'duplicate door');
   varint(bytes,id-last);varint(bytes,index);last=id;
 }
 const raw=Buffer.from(bytes);
 const sha256=createHash('sha256').update(raw).digest('hex');
 return {format:'street-v1',city,counts,patterns,sha256,bytes:raw.length,rows:gzipSync(raw,{level:9}).toString('base64')};
}
for(let city=+first;city<+end;city+=+stride){
 const path=developmentOutput(join(directory,'city-'+city+'.json'));
 if(existsSync(path)){
   const old=JSON.parse(readFileSync(path));
   assert.equal(old.format,'street-v1');assert.equal(old.city,city);
   continue;
 }
 const started=performance.now();
 const data=survey(city);
 writeFileSync(developmentOutput(path+'.partial'),JSON.stringify(data));
 renameSync(path+'.partial',path);
 console.log(city,Math.round(performance.now()-started),data.counts.tiles,data.counts.eligibleBuildings,data.patterns.length);
}
