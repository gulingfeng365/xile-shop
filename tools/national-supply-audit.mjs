// Enumerate the *filtered* supply API end to end. A one-byte bitset per
// city proves the partitions are exhaustive without a global JS address set.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {developmentOutput} from './national-output.mjs';
process.env.CITY_NATIONAL='1';
const {streetPack}=await import('./national-street-pack.mjs');
const {prepareConstruction}=await import('./national-construction-pack.mjs');
const {default:data}=await import('./national-snapshot.mjs');
const {createCitySupply}=await import('../development/society/national-life/housing-source.mjs');
const {inspectSupplyHome}=await import('../development/society/national-life/housing-geometry.mjs');
const {constructionMap}=await import('../development/society/national-life/construction-supply.js');
const {simulate,region}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const dir='development/society/national-life/index';
const {streets}=streetPack(data,dir),base=expand(region(simulate(0)),0,()=>{});
const totals={units:0,owned:0,rental:0,studios:0,wholeFloors:0,pages:0,frontages:0,districts:0};
const cities=[];
for(const c of data.cities){
 const p=prepareConstruction(c,streets[c.city],dir),s=await createCitySupply(c,p);
 const seen=new Uint8Array(s.total),map=constructionMap(base,[p.model]),byFace=new Set();
 const stats={...Object.fromEntries(Object.keys(totals).map(k=>[k,0]))};
 for(const {district} of c.homes.districts){
   stats.districts++;
   for(const locality of ['urban','rural'])for(const tenure of ['owned','rental']){
     const goal=p.demand.rows.find(r=>r.district===district&&r.locality===locality);
     let count=0;
     for(let beds=1;beds<=4;beds++){
       const pick=s.select({district,locality,tenure,beds});
       if(!pick.total)continue;
       let cursor=null,last=-1,found=0;
       do{
         const page=pick.page({limit:128,cursor});
         cursor=page.next;stats.pages++;
         for(const row of page.rows){
           const {ordinal,homeId,facing,estimate}=row;
           if(ordinal<=last||seen[ordinal]!==0||row.city!==c.city||row.district!==district||row.locality!==locality||
              row.tenure!==tenure||row.beds!==beds||row.targetSize>beds||row.revision!==s.revision||
              row.authorizesWrite!==false||row.currentLayoutPersisted!==false||row.mayAllocate!==false||
              row.actualVacancy!==null||row.maySignLease!==false||estimate.binding!==false||
              !Number.isSafeInteger(estimate.salePrice)||estimate.salePrice<=0||
              !Number.isSafeInteger(estimate.monthlyRent)||estimate.monthlyRent<=0||
              p.model.resolve(homeId)?.ordinal!==ordinal)assert.fail('Incorrect filtered address '+homeId);
           seen[ordinal]=1;last=ordinal;found++;count++;
           stats.units++;stats[tenure]++;stats[beds===1?'studios':'wholeFloors']++;
           const key=district+' '+locality+' '+facing+' '+beds;
           if(!byFace.has(key)){
             const observed=await inspectSupplyHome(pick,map,homeId);
             assert.ok(observed?.geometryChecked,homeId);
             assert.equal(observed.supportedByFloorReader,beds!==1);
             byFace.add(key);stats.frontages++;
           }
         }
       }while(cursor);
       assert.equal(found,pick.total);
     }
     assert.equal(count,goal?.[tenure]??0);
   }
 }
 assert.ok(seen.every(x=>x===1));
 assert.equal(stats.units,p.model.stats.units);
 assert.equal(stats.studios/2+stats.wholeFloors,p.model.stats.floors);
 for(const k of Object.keys(stats))totals[k]+=stats[k];
 cities.push({city:c.city,revision:s.revision,...stats});
 console.log(c.city,stats.units,stats.frontages);
}
assert.equal(totals.units,8154066);
assert.equal(totals.rental,995272);
assert.equal(totals.districts,296);
const report={contract:'national-new-supply-v1',verifiedLayoutClaims:0,rightsIssued:0,formalWrites:0,totals,cities};
if(process.argv[2])writeFileSync(developmentOutput(process.argv[2]),JSON.stringify(report,null,2)+'\n');
console.log(totals);
