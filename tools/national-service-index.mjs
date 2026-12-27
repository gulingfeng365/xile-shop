// Build a separate developer service layer against the exact street and
// housing indexes. Do not write to an actual map or convert all planned
// seats into occupied places.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {national,pixelsPerKm,blockKey,streetTop} from '../site/city2d-grid.js';
import {simulate,region} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {districtAtKm} from '../site/city2d-district-infill-geography.js';
import {streetPack} from './national-street-pack.mjs';
import {prepareConstruction} from './national-construction-pack.mjs';
import {places,candidates,inside,rings} from './national-cadastral.mjs';
import {developmentOutput} from './national-output.mjs';
import data from './national-snapshot.mjs';
import {stepServices,peakDailyVisits} from '../development/society/national-life/city2d-national-services.js';
import {decodeBuildings} from '../development/society/national-life/city2d-national-streets.js';
import {developTile,connectedRoad,compass} from '../development/society/national-life/construction-roads.js';
import {serviceSpec,wingSeats,clinicLimit,footprint,sameCampus,serviceSites} from '../development/society/national-life/service-buildings.js';

const dir=process.argv[2]??'development/society/national-life/index';
const out=developmentOutput(process.argv[3]??join(dir,'services.json'));
assert.ok(national,'CITY_NATIONAL=1 required');
const {streets}=streetPack(data,dir),taken=new Set(),map=expand(region(simulate(0)),0,()=>{});
const original=stepServices({day:1,districts:data.cities.flatMap(c=>c.districts)});
const served=new Map(original.districts.map(d=>[d.district,d]));
const decode=o=>gunzipSync(Buffer.from(o.rows,'base64'));
for(const c of data.cities){
 const entry=streets[c.city],{model}=prepareConstruction(c,entry,dir);
 for(const door of decodeBuildings(entry.shard,decode(entry.shard)).doors)taken.add(Math.floor(door/4));
 for(const [door] of JSON.parse(decode(entry.rural)))taken.add(Math.floor(door/4));
 for(const key of model.blockKeys())taken.add(key);
}
console.log('Protected blocks',taken.size);
const districtSites=new Map();
for(const p of places.values()){
 if(!districtSites.has(p.districtId))districtSites.set(p.districtId,[]);
 districtSites.get(p.districtId).push(p);
}
function targets(d){
 const base=served.get(d.district);
 const medical=Math.ceil(peakDailyVisits(d.age)*(100+serviceSpec.reservePct)/100);
 return [...base.stages.map(g=>Math.ceil(g.waiting/wingSeats)),Math.ceil(Math.max(0,medical-base.treated)/clinicLimit)];
}
function generate(c){
 const rows=[],faces=[0,0,0,0],generators=new Map();
 let blocks=0,fallback=0,redirected=0;
 function survey(p,{x,y,key}){
   if(taken.has(key))return null;
   const base=map.at(x+420,y+220);
   if(!base||base.key!==key)return null;
   const t=developTile(base,c.city);
   if(!t)return null;
   const link=connectedRoad(t,map);
   if(!link)return null;
   const plots=[];
   for(const g of t.initialHousing){
     const n=key*4+g.slot,door='road-'+n,[a,b]=t.stops[door];
     if(districtAtKm([a/pixelsPerKm,b/pixelsPerKm])!==p.districtId)continue;
     plots.push(n*8+compass.indexOf(g.face)*2+Number(link===1));
   }
   return plots.length?plots:null;
 }
 function* anchors(p){
   for(const point of candidates(p,false)){
     const plots=survey(p,point);
     if(plots)yield plots;
   }
 }
 function cluster(p,limit,min){
   if(!generators.has(p.id))generators.set(p.id,anchors(p));
   const generator=generators.get(p.id);
   for(let batch=generator.next();!batch.done;batch=generator.next()){
     const plots=batch.value.slice(0,limit),first=footprint(plots[0]);
     if(plots.length<limit){
       for(const [i,j] of rings(first.i,first.j,8)){
         if(i===first.i&&j===first.j||!sameCampus(first,{i,j}))continue;
         const x=i*840,y=streetTop(j),key=blockKey(i,j);
         if(taken.has(key)||!inside(p.bounds,x,y)||!inside(p.bounds,x+840,y)||
            !inside(p.bounds,x+840,y+720)||!inside(p.bounds,x,y+720))continue;
         const extra=survey(p,{x,y,key});
         if(extra)plots.push(...extra.slice(0,limit-plots.length));
         if(plots.length===limit)break;
       }
     }
     if(plots.length<min)continue;
     for(const code of plots){
       const b=footprint(code);
       if(!taken.has(b.key)){blocks++;taken.add(b.key)}
       faces[compass.indexOf(b.facing)]++;
     }
     return plots;
   }
   return null;
 }
 for(const [position,d] of c.districts.entries()){
   const areas=districtSites.get(d.district);
   assert.ok(areas?.length);
   const ordered=areas.slice().sort((a,b)=>b.population-a.population||a.id.localeCompare(b.id));
   const hub=places.get(d.serviceHub);
   assert.equal(hub?.districtId,d.district);
   const centres=ordered.filter(p=>p.kind!=='dispersed'&&p.population>=250);
   if(!centres.length)centres.push(hub);
   for(const [kind,buildings] of targets(d).entries()){
     if(!buildings)continue;
     const group=kind===3?1:serviceSpec.wingsPerCampus;
     const weight=p=>p[kind===3?'clinicDemand':'pupilDemand']||1;
     const sum=centres.reduce((a,p)=>a+weight(p),0);
     // Deterministic size-weighted selection across the district, then
     // nearest same-district fallback if the chosen footprint is already full.
     let at=0,upper=weight(centres[0]);
     for(let j=0;j<buildings;j+=group){
       const mark=sum*(j+Math.min(group,buildings-j)*.5)/buildings;
       while(at+1<centres.length&&upper<mark)upper+=weight(centres[++at]);
       const choice=centres[at];
       let need=Math.min(group,buildings-j);
       while(need>0){
         const min=kind===0?2:1,limit=Math.max(min,need);
         let p=choice,plots=cluster(p,limit,min);
         if(!plots){
           fallback++;
           const close=ordered.slice().sort((a,b)=>dist(choice,a)-dist(choice,b));
           for(p of close){plots=cluster(p,limit,min);if(plots)break}
         }
         assert.ok(plots,'No accessible plot in '+d.district);
         if(p.id!==choice.id)redirected+=plots.length;
         rows.push([position,kind,p.id,plots]);
         need-=plots.length;
       }
     }
   }
 }
 const index={version:1,city:c.city,rows,blocks,faces,fallback,redirected};
 const sites=serviceSites(c,index);
 assert.ok(sites.length>0);
 console.log('City',c.city,'sites',sites.length,'blocks',blocks,'alternate',redirected);
 return index;
}
const dist=(a,b)=>Math.hypot(a.center[0]-b.center[0],a.center[1]-b.center[1]);
const cities=data.cities.map(generate);
const sha256=createHash('sha256').update(JSON.stringify(cities)).digest('hex');
const result={version:1,cutoff:data.cutoffWorldMs,spec:serviceSpec,sha256,cities};
writeFileSync(out,JSON.stringify(result)+'\n');
console.log('Finished',sha256,readFileSync(out).length);
