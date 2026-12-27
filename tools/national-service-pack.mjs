import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {serviceSpec,serviceSites} from '../development/society/national-life/service-buildings.js';

export function servicePack(data,dir,{checkRoads=true}={}){
 const load=name=>JSON.parse(readFileSync(join(dir,name),'utf8'));
 const index=load('services.json');
 assert.equal(index.version,1);
 assert.equal(index.cutoff,data.cutoffWorldMs);
 assert.deepEqual(index.spec,serviceSpec);
 assert.equal(index.cities.length,63);
 assert.equal(createHash('sha256').update(JSON.stringify(index.cities)).digest('hex'),index.sha256);
 const totals={schools:0,schoolBuildings:0,schoolSeats:0,clinics:0,clinicVisits:0};
 const cities=data.cities.map(c=>{
   const sites=serviceSites(c,index.cities[c.city]),summary={schools:0,schoolBuildings:0,schoolSeats:0,clinics:0,clinicVisits:0};
   for(const f of sites){
     if(f.kind==='medical'){summary.clinics++;summary.clinicVisits+=f.capacity}
     else {summary.schools++;summary.schoolBuildings+=f.plots.length;summary.schoolSeats+=f.capacity}
   }
   for(const k of Object.keys(totals))totals[k]+=summary[k];
   return {...index.cities[c.city],summary};
 });
 if(checkRoads){
   const proof=load('service-roads.json');
   assert.equal(proof.serviceSha,index.sha256,'Repeat service road check');
   assert.equal(proof.buildings,totals.schoolBuildings+totals.clinics);
   assert.equal(proof.cities.length,63);
   for(const c of cities){
     const record=proof.cities[c.city];
     assert.equal(record.city,c.city);
     assert.equal(record.housingSha,load('build/city-'+c.city+'.json').sha256);
     assert.equal(record.verified,c.summary.schoolBuildings+c.summary.clinics);
   }
 }
 return {sha256:index.sha256,totals,cities};
}
