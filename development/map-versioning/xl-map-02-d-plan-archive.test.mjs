import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expand} from '../../site/city2d-roam.js';
import {simulate,region} from '../../site/city2d-region.js';
import {surveyNonresidential} from './xl-map-02-d-survey.mjs';
import {createDistrictArchive,readDistrictArchive,renderCandidateFloorSVG,verifyOriginalDoor,exportNationalPlanArchives} from './xl-map-02-d-plan-archive.mjs';
const map=expand(region(simulate(0)),0,()=>{});
const designRows=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url),'utf8'));
const survey=surveyNonresidential(map,designRows);
test('portable archives reproduce nationwide source key coverage and original exact door evidence',()=>{
 let count=0,doors=0;
 for(const district of survey.districts){
  const a=createDistrictArchive(map,district,'df9f7d64');
  assert.ok(readDistrictArchive(a.json,a.digest),district.district);
  assert.equal(a.summary.districtId,district.district);
  count+=a.summary.buildingCount;doors+=a.summary.originalDoorsVerified;
 }
 assert.equal(count,12262);
 assert.equal(doors,12262);
 console.log(JSON.stringify({districts:296,archiveBuildings:count,exactOriginalDoors:doors}));
});
test('named school SVG renders portable plan without changing original map ID, rejects stale digest and door',()=>{
 const d=survey.districts.find(d=>d.buildings.some(x=>x.id==='road-964043736')),r=d.buildings.find(x=>x.id==='road-964043736');
 assert.ok(verifyOriginalDoor(map,r));
 assert.equal(verifyOriginalDoor(map,{...r,originalDoorWorld:[r.originalDoorWorld[0]+1,r.originalDoorWorld[1]]}),false);
 const a=createDistrictArchive(map,d,'df9f7d64'),p=readDistrictArchive(a.json,a.digest).plans.find(p=>p.id===r.id);
 const svg=renderCandidateFloorSVG(p,'unplaced-alternative',1);
 assert.ok(svg.startsWith('<svg'));assert.ok(/width="960" height="[1-9][0-9]{2,}"/.test(svg));assert.ok(svg.includes('CANDIDATE ONLY'));assert.ok(svg.includes('classroom'));assert.equal(p.originalDoorVerified,true);
 assert.equal(readDistrictArchive(a.json+' ',a.digest),null);
 const dir=mkdtempSync(join(tmpdir(),'xl-map-d-plan-'));
 try{
   const m=exportNationalPlanArchives({map,survey,mapRevision:'df9f7d64',outputDir:dir,districtId:d.district});
   assert.equal(m.completeNationalScope,false);assert.equal(m.districtCount,1);
   assert.ok(readDistrictArchive(readFileSync(join(dir,d.district+'.json'),'utf8'),m.districts[0].digest));
   assert.throws(()=>exportNationalPlanArchives({map,survey,mapRevision:'df9f7d64',outputDir:dir,districtId:d.district}),/EEXIST/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
