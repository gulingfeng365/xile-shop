// Full enumeration plus live geometry checks across all construction sites.
// No state from the production world is requested or retained.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {developmentOutput} from './national-output.mjs';
import {streetPack} from './national-street-pack.mjs';
import {prepareConstruction} from './national-construction-pack.mjs';
import data from './national-snapshot.mjs';
import {constructionMap} from '../development/society/national-life/construction-supply.js';
import {compass,checkFrontage,connectedRoad} from '../development/society/national-life/construction-roads.js';
import {simulate,region,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blockCoords,national} from '../site/city2d-grid.js';
import {districtAtKm} from '../site/city2d-district-infill-geography.js';
import {project} from '../site/city2d-nation.js';
import {planUrbanFamilyOrStudios,urbanFamilyGeometryAuthority as auth} from '../site/city2d-urban-family-interiors.js';
import {onRoad} from '../site/city2d-streets.js';
// --frontages realizes every building's map and checks its entry.
const args=process.argv.slice(2);
const full=args.includes('--frontages');
const [dir='development/society/national-life/index',out,first='0',stride='1']=args.filter(a=>a!=='--frontages');
assert.ok(national && Number.isSafeInteger(+first)&& +first>=0&& +first<63&& Number.isSafeInteger(+stride)&& +stride>0,'CITY_NATIONAL=1 is required');
const geo=streetPack(data,dir);
const base=expand(region(simulate(0)),0,()=>{});
const results=[];
for(let city=+first;city<63;city+=Number(stride)){
 const c=data.cities[city];
 const {model,shard,demand}=prepareConstruction(c,geo.streets[city],dir);
 const map=constructionMap(base,[model]),{stats}=model;
 const districts=new Map(demand.rows.map(r=>[r.district+r.locality,{r,rental:0,units:[0,0,0,0]}]));
 const locations=new Set(),faces=new Set();
 let units=0,floors=0,probes=0,beds=0,rental=0,frontages=0;
 for(let j=0;j<stats.buildings;j++){
   const b=model.building(j);
   if(b.index!==j||b.first!==units||b.floors.length!==b.levels||b.mayEnter||b.maySignLease)assert.fail(b.door);
   const part=districts.get(b.district+b.locality);
   const sample=!locations.has(b.settlementId)||!faces.has(b.facing)||j===stats.buildings-1;
   let t,lot;
   if(full||sample){
     const {i,j:y}=blockCoords(b.key),x=i*840+420,v=originY(y)+220;
     const source=base.at(x,v);
     t=map.at(x,v);
     assert.notEqual(t,source,b.door);
     assert.ok(!source.lots[b.slot].use&&!source.stops[b.door]);
     lot=t.lots[b.slot];
     assert.equal(map.venues.get(b.door),lot);
     assert.notEqual(base.venues.get(b.door),lot);
     if(!faces.has(b.facing)){
       const venues=new Map(map.venues);
       assert.equal(venues.size,map.venues.size);
       assert.equal(venues.get(b.door),lot);
       for(const [id,v] of base.venues)if(v.use)assert.equal(venues.get(id),v);
     }
     assert.equal(lot.plotId,b.door);
     assert.equal(lot.levels,b.levels);
     assert.equal(lot.facing,b.facing);
     const route=t.initialHousing.find(r=>r.slot===b.slot);
     assert.ok(checkFrontage(t,route));
     const [a,b0]=t.stops[b.door];
     assert.equal(districtAtKm(project(a,b0)),b.district);
     assert.ok(!onRoad(t,a,b0)&&onRoad(t,t.x+route.curb[0],t.y+route.curb[1]));
     assert.ok(onRoad(map.at(...t.initialRoad.to),...t.initialRoad.to));
     assert.equal(t.initialRoad.link,b.link);
     if(full)assert.equal(connectedRoad(t,map),b.link,b.door);
     frontages++;
     if(!faces.has(b.facing)){
       const altered={...source,lots:source.lots.slice()};
       altered.lots[b.slot]={...altered.lots[b.slot],use:'office'};
       assert.equal(model.tile(altered,base),altered,'occupied lot');
       const changed={...t,stops:{...t.stops,[b.door]:[a+30,b0]}};
       assert.equal(checkFrontage(changed,route),false,'moved door');
       assert.equal(model.resolve(b.door+'#103'),null);
       assert.equal(model.resolve(b.door+'#'+(b.levels+1)+'01'),null);
     }
     locations.add(b.settlementId);faces.add(b.facing);
   }
   for(const f of b.floors){
     floors++;
     if(f.first!==units)assert.fail(b.door);
     if(sample&&(f.floor===1||f.floor===b.levels)){
       const real=planUrbanFamilyOrStudios(map,t,lot,f.floor,auth);
       assert.ok(real&&real.mutuallyExclusive,b.door);
       if(f.slots===2)assert.equal(real.maxStudioUnits,2);
       else assert.ok(real.families.some(q=>q.householdBedCapacity===f.beds));
       probes++;
     }
     for(let slot=1;slot<=f.slots;slot++){
       const u=model.at(units),expected=b.door+'#'+(100*f.floor+slot);
       if(!u||u.homeId!==expected||model.resolve(u.homeId)?.ordinal!==units||u.floor!==f.floor||
          u.beds!==f.beds||u.beds<u.targetSize||u.mayAllocate!==false||u.mayEnter!==false||
          u.maySignLease!==false||u.actualOccupants!==null||u.actualOwnership!==null||u.actualTenancy!==null)
          assert.fail('unit '+expected);
       units++;beds+=u.beds;
       if(u.tenure==='rental'){part.rental++;rental++}
       part.units[u.targetSize-1]++;
     }
   }
 }
 assert.equal(units,stats.units);
 assert.equal(floors,stats.floors);
 assert.equal(locations.size,shard.levels.length);
 assert.ok(compass.every(x=>faces.has(x)));
 for(const {r,units:bins,rental:n} of districts.values()){
   assert.equal(n,r.rental);assert.deepEqual(bins,r.bySize);
 }
 assert.equal(model.page(stats.units-1,64).rows.length,1);
 assert.equal(model.at(-1),null);assert.equal(model.at(units),null);
 assert.throws(()=>model.page(0,129));
 if(full)assert.equal(frontages,stats.buildings);
 results.push({city,sites:locations.size,geometryProbes:probes,beds,rental,owned:units-rental,...stats,
   ...(full?{frontages,sha256:shard.sha256}:{})});
 console.log(city,units,locations.size,probes);
}
if(out)writeFileSync(developmentOutput(out),JSON.stringify(results,null,2)+'\n');
