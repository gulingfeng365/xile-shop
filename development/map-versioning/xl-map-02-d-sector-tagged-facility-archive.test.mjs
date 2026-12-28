import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {surveyNonresidential} from './xl-map-02-d-survey.mjs';
import {buildSectorTaggedFacilityArchives,exportSectorTaggedFacilityArchives,readSectorTaggedDistrictArchive} from './xl-map-02-d-sector-tagged-facility-archive.mjs';
import {renderCandidateFloorSVG} from './xl-map-02-d-plan-archive.mjs';
test('actual national map-sector typed noncanonical facility cohort, no fabricated business or service',async()=>{
 const map=expand(region(simulate(0)),0,()=>{}),survey=surveyNonresidential(map,JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url),'utf8'))),revision='df9f7d64ef055fa51ee71226381734b749f8b79e',outputDir=process.env.XL_MAP_D_SECTOR_TAGGED_ARCHIVE_PATH;
 const result=outputDir?exportSectorTaggedFacilityArchives(map,survey,{revision,outputDir}):buildSectorTaggedFacilityArchives(map,survey,{revision});
 assert.equal(result.dirs.length,296);assert.equal(result.summary.districts.length,296);
 const all=result.dirs.flatMap(r=>readSectorTaggedDistrictArchive(r.json,r.digest).plans),seen=new Set(all.map(p=>p.id));assert.equal(all.length,195);assert.equal(seen.size,195);
 const stats={};for(const p of all){assert.equal(p.actualFirm,null);assert.equal(p.actualBusinessOperation,null);assert.equal(p.actualOperatingCapacity,null);assert.equal(p.constructionEligible,false);assert.equal(p.classification.originalFirmVerified,false);const original=survey.districts.find(d=>d.district===p.sourceDistrictId).buildings.find(r=>r.id===p.id);assert.deepEqual(p.sourceFootprintRectWorld,original.footprintRectWorld);assert.deepEqual(p.originalMarkerWorld,original.originalDoorWorld);const v=stats[p.programme]??={buildings:0,existingFits:0,unplaced:0,gross:0,functions:0};v.buildings++;v.existingFits+=Number(p.existingEnvelopeGeometryFits===true);v.unplaced+=Number(!!p.unplacedAlternative);const f=p.existingEnvelopeGeometryFits?p.existingPlateFloorPlans:p.unplacedAlternative.levelPlans;v.gross+=f.reduce((n,x)=>n+x.grossM2,0);if(['atlas-industrial-support','atlas-logistics-stock-support'].includes(p.programme))assert.ok(f.every(x=>Math.abs(x.corridor.w-3.658)<1e-6));v.functions+=f.flatMap(x=>x.rooms).filter(r=>r.use!=='equipment').length;}
 assert.equal(Object.keys(stats).length,10);assert.equal(result.summary.districts.filter(d=>d.explicitSectorTaggedCandidateBuildings>0).length,3);assert.ok(result.summary.districts.filter(d=>!d.explicitSectorTaggedCandidateBuildings).every(d=>d.candidateGrossM2===null));
 if(process.env.CHROMIUM_PATH){
 const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const type of ['atlas-retail-service','atlas-industrial-support','atlas-logistics-stock-support','atlas-logistics-dispatch-service']){
  const p=all.find(x=>x.programme===type),svg=renderCandidateFloorSVG(p,p.existingEnvelopeGeometryFits?'existing-envelope':'unplaced-alternative',1);assert.ok(svg);
  const page=await browser.newPage({viewport:{width:390,height:844}});await page.setContent('<body style="margin:0">'+svg+'</body>');const fit=await page.locator('svg').evaluate(e=>({w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height}));assert.ok(fit.w<=390&&fit.h>100);await page.close();
 }}finally{await browser.close()}
 }
 console.log(JSON.stringify({districts:296,withSource:3,candidateBuildings:all.length,stats,manifestDigest:result.manifestDigest,formalCapacity:null}));
});
