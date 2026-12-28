import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {landmarks} from '../../site/city2d-institutions.js';
import {surveyNonresidential} from './xl-map-02-d-survey.mjs';
import {createInstitutionalLandmarkOverlay,createInstitutionalLandmarkOverlayReader,summarizeFacilitySourceCoverage} from './xl-map-02-d-institutional-landmark-overlay.mjs';
test('actual nationwide D institutional source overlays original mapped objects, no new facilities or formal capacity',async()=>{
 const map=expand(region(simulate(0)),0,()=>{}),survey=surveyNonresidential(map,JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url),'utf8'))),revision='df9f7d64ef055fa51ee71226381734b749f8b79e';
 const overlay=createInstitutionalLandmarkOverlay(map,survey,{revision}),coverage=summarizeFacilitySourceCoverage(survey,overlay);
 assert.equal(overlay.districts.length,296);assert.equal(coverage.districts.length,296);assert.equal(overlay.sourceCatalogLandmarks,3);assert.deepEqual(overlay.unresolvedSourceLandmarks,[]);
 assert.deepEqual(overlay.districts.flatMap(d=>d.plans.map(p=>p.id)).sort(),landmarks.map(l=>l.id).sort());assert.equal(coverage.schoolRegistryRecords,1134);assert.equal(coverage.terminalRegistryRecords,30);
 assert.ok(coverage.districts.every(d=>d.mandatesArePhysicalSites===false&&d.independentKindergartenFacilitySource===null&&d.independentVocationalSchoolFacilitySource===null&&d.actualFacilityShortfall===null));
 const reader=createInstitutionalLandmarkOverlayReader(overlay,overlay.digest),known=overlay.districts.filter(d=>d.sourceBuildings>0),summary=[];
 for(const district of known)for(const p of district.plans){
  const q={districtId:district.districtId,revision,expectedOverlayDigest:overlay.digest,expectedDistrictDigest:district.digest,buildingId:p.id,placement:p.existingEnvelopeGeometryFits?'existing-envelope':'unplaced-alternative',level:1,format:'json'},r=reader.readFloor(q);assert.ok(r);assert.equal(r.actualCapacity,null);const original=survey.districts.find(d=>d.district===district.districtId).buildings.find(b=>b.id===p.id);assert.deepEqual(p.sourceFootprintRectWorld,original.footprintRectWorld);assert.deepEqual(p.originalMarkerWorld,original.originalDoorWorld);assert.equal(reader.readFloor({...q,expectedDistrictDigest:'0'.repeat(64)}),null);
  const svg=reader.readFloor({...q,format:'svg'});assert.match(svg.payload,/CANDIDATE ONLY/);summary.push({id:p.id,sourceCode:p.sourceCode,district:district.districtId,sourceFootprintM2:original.footprintM2,existingFit:p.existingEnvelopeGeometryFits,candidateGrossM2:(p.existingEnvelopeGeometryFits?p.existingPlateFloorPlans:p.unplacedAlternative.levelPlans).reduce((n,f)=>n+f.grossM2,0),candidateFunctionalRooms:(p.existingEnvelopeGeometryFits?p.existingPlateFloorPlans:p.unplacedAlternative.levelPlans).flatMap(f=>f.rooms).filter(r=>r.use!=='equipment').length,actualCapacity:null});
  if(process.env.CHROMIUM_PATH){
   const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
   try{const page=await browser.newPage({viewport:{width:390,height:844}});await page.setContent('<html><body style="margin:0">'+svg.payload+'</body></html>');const r=await page.locator('svg').evaluate(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height,texts:e.querySelectorAll('text').length}));assert.ok(r.width<=390&&r.height>100&&r.texts>2);await page.close()}finally{await browser.close()}
  }
 }
 if(process.env.XL_MAP_D_INSTITUTIONAL_OVERLAY_PATH)writeFileSync(process.env.XL_MAP_D_INSTITUTIONAL_OVERLAY_PATH,JSON.stringify({overlay,coverage}));
 console.log(JSON.stringify({regions:overlay.districts.length,districtsWithExactLandmarks:known.length,allOtherDistrictsNoThisSource:296-known.length,summary,overlayDigest:overlay.digest}));
});
