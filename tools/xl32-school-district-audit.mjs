// Independent, read-only planning audit. Historical admitted ages are not
// current enrollments; a mapped entrance is not an institutional seat.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {schools} from '../site/city2d-schools.js';
import {region,simulate,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {districtAtKm} from '../site/city2d-district-infill-geography.js';
import {project} from '../site/city2d-nation.js';
const ageKeys=['age0to5','age6to11','age12to14','age15to17','age18to22','age23to64','age65plus','unknown'];
const count=x=>Number.isSafeInteger(x)&&x>=0;
export function auditDistrictSchoolNeed(population,archive,entrances){
 if(archive?.scope!=='admitted-processed-world-age-planning-only'||archive.notLiveClockReceipt!==true||archive.notEmploymentQualification!==true||archive.productionWrites!==0||archive.addedPopulation!==0)throw Error('invalid historical scope');
 const rows=new Map();
 for(const [district,n] of population){if(typeof district!=='string'||!district||!count(n)||rows.has(district))throw Error('invalid district population');rows.set(district,{district,baselinePopulation:n,age:null,admitted:null,campusesByStage:Array(6).fill(0),actualCapacity:null});}
 const totals=Object.fromEntries(ageKeys.map(k=>[k,0]));let admitted=0;
 for(const r of archive.districts){const d=rows.get(r.district);if(!d||d.age!==null||!count(r.admitted)||r.admitted>d.baselinePopulation||!r.age||Object.keys(r.age).length!==ageKeys.length||ageKeys.some(k=>!count(r.age[k]))||ageKeys.reduce((s,k)=>s+r.age[k],0)!==r.admitted)throw Error('invalid district age cohort');d.age={...r.age};d.admitted=r.admitted;admitted+=r.admitted;for(const k of ageKeys)totals[k]+=r.age[k];}
 if(rows.size!==archive.verifiedDistricts||[...rows.values()].some(d=>d.age===null)||admitted!==archive.verifiedAdmitted||ageKeys.some(k=>totals[k]!==archive.age[k]))throw Error('district totals mismatch');
 const seen=new Set(),unmapped=[];let mapped=0;
 for(const e of entrances){if(typeof e.id!=='string'||!e.id||seen.has(e.id)||!count(e.stage)||e.stage>5)throw Error('invalid or duplicate school entrance');seen.add(e.id);if(!e.verified||!rows.has(e.district)){unmapped.push(e);continue;}rows.get(e.district).campusesByStage[e.stage]++;mapped++;}
 return {scope:'historical-age-vs-existing-map-campus-planning-only',worldVersion:archive.worldVersion,processedWorldMs:archive.processedWorldMs,baselinePopulation:[...rows.values()].reduce((s,d)=>s+d.baselinePopulation,0),verifiedAdmitted:admitted,mapped,unmapped,actualEnrollment:null,actualCapacity:null,productionWrites:0,districts:[...rows.values()].map(d=>({...d,potentialSchoolAge:{primary:d.age.age6to11,lowerSecondary:d.age.age12to14,upperSecondary:d.age.age15to17},potentialOlderResidents:d.age.age65plus}))};
}
const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
export function runDistrictSchoolAudit(){
 if(schools.length!==1134)throw Error('national map required: CITY_NATIONAL=1');
 const map=expand(region(simulate(0)),0,()=>{});
 const entrances=schools.map(s=>{const tile=map.at(s.i*840,originY(s.j));const stop=tile.stops[s.id],lot=map.venues.get(s.id);const verified=!!stop&&lot?.schoolIndex===s.index&&lot?.city===s.city&&lot?.use==='education'&&stop.slice(0,2).every(Number.isFinite);return {id:s.id,stage:s.stage,city:s.city,verified,district:verified?districtAtKm(project(stop[0],stop[1])):null};});
 return auditDistrictSchoolNeed(read('../development/society/residential-registration/evidence/active-district-population-counts.json'),read('../development/society/evidence/world63-c38-public-service-age-cohort-world3591.json'),entrances);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(runDistrictSchoolAudit(),null,2));
