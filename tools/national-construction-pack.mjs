// Validate that the preselected supply fits the actual city and contains
// only new plot IDs. Keep projected design/* IDs out of the street supply.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {constructionDemand} from '../development/society/national-life/construction-demand.js';
import {openConstruction} from '../development/society/national-life/construction-supply.js';
import {decodeBuildings} from '../development/society/national-life/city2d-national-streets.js';
const decode=row=>gunzipSync(Buffer.from(row.rows,'base64'));

export function prepareConstruction(c,entry,dir){
 const rural=JSON.parse(decode(entry.rural));
 const demand=constructionDemand(c,entry.mix,rural);
 const shard=JSON.parse(readFileSync(join(dir,'build','city-'+c.city+'.json')));
 const raw=decode(shard);
 assert.equal(createHash('sha256').update(raw).digest('hex'),shard.sha256);
 const model=openConstruction(demand,shard,raw);
 return {model,demand,shard};
}

export function constructionPack(data,geo,directory){
 const doors=new Set(),summaries=[];
 const projects=data.cities.map(c=>{
   const entry=geo.streets[c.city];
   for(const n of decodeBuildings(entry.shard,decode(entry.shard)).doors){
     assert.ok(!doors.has(n));doors.add(n);
   }
   for(const [n] of JSON.parse(decode(entry.rural))){
     assert.ok(!doors.has(n));doors.add(n);
   }
   const {model,demand,shard}=prepareConstruction(c,entry,directory);
   for(let b=0;b<shard.stats.buildings;b++){
     const n=Number(model.building(b).door.slice(5));
     assert.ok(!doors.has(n),'duplicate plot '+n);
     doors.add(n);
   }
   const rental=demand.rows.reduce((n,r)=>n+r.rental,0);
   const stats={...shard.stats,rental,owned:demand.units-rental,
     urban:demand.urban.reduce((a,b)=>a+b),rural:demand.rural.reduce((a,b)=>a+b),
     settlements:shard.levels.length};
   summaries.push(stats);
   return {stats,demand,shard};
 });
 const summary=Object.fromEntries(Object.keys(summaries[0]).filter(k=>k!=='faces')
   .map(k=>[k,summaries.reduce((n,s)=>n+s[k],0)]));
 summary.faces=[0,1,2,3].map(i=>summaries.reduce((n,s)=>n+s.faces[i],0));
 assert.equal(summary.urban,geo.summary.minimumShortage);
 assert.equal(summary.units,summary.urban+summary.rural);
 assert.equal(summary.units,8154066);
 assert.equal(summary.blocks,summary.eastLink+summary.westLink);
 assert.equal(summary.faces.reduce((a,b)=>a+b),summary.buildings);
 assert.ok(summary.faces.every(n=>n>0));
 return {summary,projects};
}
