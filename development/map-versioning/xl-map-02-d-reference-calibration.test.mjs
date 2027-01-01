import test from 'node:test';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {buildReferenceCalibration,createSingleBedSuiteReference,referenceCatalog,readReferenceCalibrationDistrict,renderSingleSuiteReferenceSvg} from './xl-map-02-d-reference-calibration.mjs';
import {validateFloorGeometry} from './xl-map-02-d-floorplan.mjs';
const f=JSON.parse(process.env.XL_MAP_D_CALIBRATION_FIXTURE??'null'),close=(a,b)=>Math.abs(a-b)<1e-6;
test('pinned official references are type-specific and never grant compliance',()=>{
 const r=referenceCatalog();assert.equal(r.hbnAdultWard.singleSuiteM2,23.5);assert.equal(r.hbnAdultWard.fourBedSuiteM2,72.5);assert.equal(r.bb103.generalScienceLabM2,83);assert.equal(r.bb103.specialistScienceLabM2,90);assert.equal(r.bb103.roomReferencePupils,30);
 assert.ok(r.hbnAdultWard.referenceOnly&&r.bb103.referenceOnly);assert.equal(createSingleBedSuiteReference({use:'office'}),null);
});
test('actual nationwide specialized archive: ward suite overlays conserve real candidate room areas; school science variant preserves other functions',{skip:!f},async()=>{
 const raw=readFileSync(f.dir+'/manifest.json','utf8'),input={manifestJson:raw,expectedManifestDigest:f.digest,readArchive:q=>readFileSync(f.dir+'/'+q.districtId+'.json','utf8')};let firstSuite=null,firstLab=null;
 if(f.output)mkdirSync(f.output,{recursive:true});
 const out=await buildReferenceCalibration({...input,writeDistrict:d=>{
  for(const h of d.hospital){
   assert.equal(h.actualOperatingCapacity,null);assert.equal(h.referenceFourBedSuiteFitsSourceRoomCount,0);assert.equal(h.threeBedAreaPolicyIsComparableToHbn,false);
   for(const s of h.referenceSuites){assert.equal(s.referenceSinglePlaces,1);assert.ok(close(s.parts.reduce((n,p)=>n+p.rect.w*p.rect.h,0),30));assert.ok(close(s.unallocatedM2,6.5));assert.equal(s.actualClinicalCompliance,null);assert.equal(s.actualOperatingCapacity,null);assert.equal(s.constructionEligible,false);firstSuite??=s}
  }
  for(const s of d.school){
   assert.equal(s.completeSchoolGrossNetComparison,null);assert.equal(s.sourceNetAreaDefinitionMatchesReference,false);
   if(s.referenceAlternative){assert.equal(s.sourceGeneralLabM2,80);assert.equal(s.generalLabReferenceM2,83);assert.equal(s.additionalGeneralLabM2,3);assert.ok(close(s.referenceAlternative.candidateFunctionalM2-s.sourceCandidateFunctionalM2,3));assert.ok(s.referenceAlternative.levelPlans.every(validateFloorGeometry));assert.equal(s.referenceAlternative.placement,null);firstLab??=s}
  }
  if(f.output)writeFileSync(f.output+'/'+d.districtId+'.json',JSON.stringify(d));
 }});
 assert.equal(out.districts.length,296);const count=k=>out.districts.reduce((n,d)=>n+d[k],0);
 assert.equal(count('hospitalSourceFacilities'),63);assert.equal(count('hospitalSourceRooms'),189);assert.equal(count('singleSuiteAlternatives'),189);assert.equal(count('schoolSourceFacilities'),567);assert.equal(count('labSourceFacilities'),189);assert.equal(count('labAlternatives'),189);
 const summary={digest:out.digest,referenceDigest:out.referenceDigest,areas:{hospital:count('singleSuiteAlternatives')*30,bedroom:count('singleSuiteAlternatives')*19,ensuite:count('singleSuiteAlternatives')*4.5,reserve:count('singleSuiteAlternatives')*6.5,additionalLabM2:count('labAlternatives')*3},hospitalRooms:count('hospitalSourceRooms'),schoolFacilities:count('schoolSourceFacilities'),schoolClassrooms:count('schoolClassrooms'),areaReferenceClassrooms:count('schoolClassroomsWithinAreaReference'),labAlternatives:count('labAlternatives')};
 if(f.output){const d=out.districts.find(r=>r.hospitalSourceFacilities),q={manifest:out,expectedManifestDigest:out.digest,districtId:d.districtId,json:readFileSync(f.output+'/'+d.districtId+'.json','utf8')};assert.ok(readReferenceCalibrationDistrict(q));assert.equal(readReferenceCalibrationDistrict({...q,expectedManifestDigest:'0'.repeat(64)}),null);assert.equal(readReferenceCalibrationDistrict({...q,json:q.json.replace('reference-calibration-district-v1','bad')}),null);writeFileSync(f.output+'/manifest.json',JSON.stringify(out));writeFileSync(f.output+'/examples.json',JSON.stringify({firstSuite,firstLab}));}
 console.log(JSON.stringify(summary));await assert.rejects(()=>buildReferenceCalibration({...input,expectedManifestDigest:'0'.repeat(64)}),/pin/);
});

test('real candidate NHS reference suite and lab variant SVG remain explicitly unapproved at both screen widths',{skip:!f?.output||!process.env.CHROMIUM_PATH},async()=>{
 const e=JSON.parse(readFileSync(f.output+'/examples.json','utf8')),{renderCandidateFloorSVG}=await import('./xl-map-02-d-plan-archive.mjs');
 const suite=renderSingleSuiteReferenceSvg(e.firstSuite),a=e.firstLab.referenceAlternative,lab=renderCandidateFloorSVG({id:a.id,scope:'isolated-architectural-candidate-only',constructionEligible:false,unplacedAlternative:{levelPlans:a.levelPlans}},'unplaced-alternative',2);
 const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const width of [1280,390]){const page=await browser.newPage({viewport:{width,height:720}});await page.setContent('<main>'+suite+lab+'</main>');assert.equal(await page.getByRole('img').count(),2);assert.match(await page.locator('svg').first().textContent(),/not a hospital capacity approval/);assert.match(await page.locator('svg').last().textContent(),/CANDIDATE ONLY/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close()}}finally{await browser.close()}
});
