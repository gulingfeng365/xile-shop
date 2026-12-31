// Check every school wing and every clinic on an overlay sharing blocks
// with the initial housing map. No formal registry, actor or world mutation.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {national} from '../site/city2d-grid.js';
import {simulate,region,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {project} from '../site/city2d-nation.js';
import {onRoad} from '../site/city2d-streets.js';
import {districtAtKm} from '../site/city2d-district-infill-geography.js';
import {streetPack} from './national-street-pack.mjs';
import {servicePack} from './national-service-pack.mjs';
import {prepareConstruction} from './national-construction-pack.mjs';
import {places,inside} from './national-cadastral.mjs';
import {developmentOutput} from './national-output.mjs';
import data from './national-snapshot.mjs';
import {serviceLayer,footprint} from '../development/society/national-life/service-buildings.js';
import {checkFrontage,connectedRoad,compass} from '../development/society/national-life/construction-roads.js';
import {constructionMap} from '../development/society/national-life/construction-supply.js';
import {decodeBuildings} from '../development/society/national-life/city2d-national-streets.js';

assert.ok(national,'CITY_NATIONAL=1 required');
const dir=process.argv[2]??'development/society/national-life/index';
const out=developmentOutput(process.argv[3]??join(dir,'service-roads.json'));
const stock=servicePack(data,dir,{checkRoads:false});
const {streets}=streetPack(data,dir),taken=new Set();
const decode=o=>gunzipSync(Buffer.from(o.rows,'base64'));
for(const c of data.cities){
 const e=streets[c.city];
 for(const n of decodeBuildings(e.shard,decode(e.shard)).doors)taken.add(Math.floor(n/4));
 for(const [door] of JSON.parse(decode(e.rural)))taken.add(Math.floor(door/4));
 for(const key of prepareConstruction(c,e,dir).model.blockKeys())taken.add(key);
}
const base=expand(region(simulate(0)),0,()=>{}),seen=new Set();
const report={serviceSha:stock.sha256,protected:taken.size,buildings:0,blocks:0,faces:[0,0,0,0],...stock.totals,cities:[]};
for(const city of data.cities){
 const code=city.city,entry=stock.cities[code],layer=serviceLayer(city,entry);
 const {model,shard}=prepareConstruction(city,streets[code],dir);
 const world=constructionMap(base,[model,layer]),keys=new Set(),faces=[0,0,0,0];
 let verified=0;
 for(const site of layer.sites){
   const settlement=places.get(site.settlementId);
   assert.equal(settlement.districtId,site.district);
   let capacity=0;
   for(const slot of site.plots){
     const b=layer.building(footprint(slot).door),{key,i,j,door}=b;
     assert.ok(!taken.has(key)&&!seen.has(door),door);
     seen.add(door);keys.add(key);verified++;
     const x=i*840+420,y=originY(j)+220;
     const prior=base.at(x,y),t=world.at(x,y),lot=t?.lots[b.slot];
     assert.ok(prior&&!prior.lots[b.slot].use&&!prior.stops[door]);
     assert.equal(t.key,key);
     for(const [a,v] of [[0,0],[840,0],[840,720],[0,720]])assert.ok(inside(settlement.bounds,t.x+a,t.y+v));
     assert.equal(lot?.initialService?.facilityId,site.id,door);
     assert.equal(lot.use,site.kind==='medical'?'healthcare':'education');
     assert.equal(lot.initialResidence,undefined);
     assert.ok(!t.initialHousing&&!model.hasBlock(key)&&!model.resolve(door+'#101'));
     assert.equal(world.venues.get(door),lot);
     const g=t.initialServices.find(g=>g.slot===b.slot),[u,v]=t.stops[door];
     assert.ok(checkFrontage(t,g)&&!onRoad(t,u,v));
     assert.equal(districtAtKm(project(u,v)),site.district);
     assert.ok(onRoad(t,t.x+g.curb[0],t.y+g.curb[1]));
     assert.ok(onRoad(world.at(...t.initialRoad.to),...t.initialRoad.to));
     assert.equal(connectedRoad(t,world),b.link);
     assert.equal(b.facing,g.face);
     assert.equal(b.levels,site.kind==='medical'?3:4);
     assert.equal(b.capacity,site.kind==='medical'?60:72);
     capacity+=b.capacity;faces[compass.indexOf(g.face)]++;
     if(verified===1){
       const altered={...prior,lots:prior.lots.slice()};
       altered.lots[b.slot]={...altered.lots[b.slot],use:'residential'};
       assert.equal(layer.tile(altered,base),altered);
       assert.equal(layer.tile(t,base),t);
     }
   }
   assert.equal(capacity,site.capacity);
 }
 assert.deepEqual(faces,entry.faces);
 assert.equal(keys.size,entry.blocks);
 for(const key of keys)taken.add(key);
 report.cities.push({city:code,housingSha:shard.sha256,verified,blocks:keys.size,faces,...entry.summary});
 report.buildings+=verified;report.blocks+=keys.size;
 report.faces=report.faces.map((x,i)=>x+faces[i]);
 console.log(code,verified,keys.size);
}
assert.ok(report.faces.every(n=>n>0));
assert.equal(seen.size,report.buildings);
writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,cities:report.cities.length}));
