// Offline only. Run against a trusted, locally built Worker before promotion.
// The probe exports are appended to a disposable copy, never to the upload.
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {outsideCrowd} from '../site/city2d-crowd.js';
import {passers} from '../site/city2d-footfall.js';
import {region,simulate,column,row,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {coreX,coreY} from '../site/city2d-grid.js';
import {address} from '../site/city2d-jobs.js';
import {second,delayAt} from '../site/city2d-routine.js';
import {capitals} from '../site/city2d-cities.js';
import {stationDoors} from '../site/city2d-hubs.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const code=await readFile(process.argv[2],'utf8');
function functionAt(marker){
 const at=code.indexOf(marker);
 assert.ok(at>0&&at===code.lastIndexOf(marker),marker);
 return code.slice(code.lastIndexOf('function ',at),at).match(/^function ([\w$]+)\(/)[1];
}
const crowd=functionAt('265:326');
const doors=functionAt('Missing station forecourt');
const plan=functionAt('.lunch=');
const pattern=new RegExp('function ([\\w$]+)\\([^)]*\\)\\{for\\(let [\\w$]+ of '+plan.replaceAll('$','\\$')+'\\(');
const visitors=code.match(pattern)?.[1];
assert.ok(visitors,'update probe for changed bundle structure');
const dir=await mkdtemp(join(tmpdir(),'visitor-check-'));
try{
 const file=join(dir,'sample.mjs');
 await writeFile(file,code+'\nexport { '+crowd+' as crowd, '+doors+' as doors, '+visitors+' as visitors };\n');
 const worker=await import(pathToFileURL(file).href);
 const map=region(simulate(0));
 map.at(coreX,coreY).stops=streetStops;
 expand(map,0,()=>{});
 const tiles=[map.at(coreX,coreY)];
 for(const tile of [tiles[0],map.at(coreX+width,coreY),map.at(coreX+2*width,coreY),map.at(coreX+2*width,coreY+720)]){
  const poses=list=>list.map(p=>[p.id,p.x,p.y]);
  for(let t=0;t<1728;t+=13){
   assert.deepEqual(poses(worker.crowd(tile,t*1000,9,false,true)),poses(outsideCrowd(tile,t*1000,9,false,true)));
  }
 }
 for(const [city] of capitals.entries())for(const sector of [0,6,8]){
  const {i,j}=address(city,sector);
  tiles.push(map.at(i*width,originY(j)));
 }
 let samples=0,errors=0;
 for(const tile of tiles){
  const clone=()=>({...tile,stops:{...tile.stops},lots:tile.lots.map(q=>({...q}))});
  const a=clone(),b=clone(),i=column(tile.x),j=row(tile.y);
  stationDoors(a,i,j);worker.doors(b,i,j);
  if(JSON.stringify(a.stops)!==JSON.stringify(b.stops))errors++;
  for(let t=0;t<1728;t+=13){
   const screen=[],service=[];
   passers(a,t*second,{},delayAt,screen);
   worker.visitors(b,t*second,{},delayAt,service);
   const poses=list=>list.map(p=>[p.id,p.x,p.y,p.door]);
   samples++;
   if(JSON.stringify(poses(screen))!==JSON.stringify(poses(service)))errors++;
  }
 }
 console.log({tiles:tiles.length,samples,errors});
 assert.equal(errors,0);
}finally{await rm(dir,{recursive:true,force:true})}
