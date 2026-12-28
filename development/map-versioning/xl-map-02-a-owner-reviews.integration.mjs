// Opt-in exact original B/E and D/C public-aggregate archives. Fixture paths
// are supplied by their owners and never copied into this repository.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {manifest,map,pin} from './xl-map-02-a-object-delta-fixture.mjs';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {readSourceRoadCatalogue,adaptNonresidentialSurvey} from './xl-map-02-a-registry-sources.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
import {createOwnerReviewSource} from './xl-map-02-a-owner-reviews.mjs';
const require=createRequire(import.meta.url);
test('exact B route dependency and E aggregate dashboard owner review through actual A console',async()=>{
 const f=JSON.parse(process.env.XL_MAP_A_OWNER_REVIEW_FIXTURES??'null');assert.ok(f);
 const B=await import('./xl-map-02-b-transit-dependencies.mjs'),Br=await import('./xl-map-02-b-admin-road.mjs');
 const E=await import('./xl-map-02-e-planning-dashboard.mjs'),Es=await import('./xl-map-02-e-specialized-overlay.mjs');
 const {readDistrictArchive}=await import('./xl-map-02-d-plan-archive.mjs');
 const {verifyCandidateCapacityExport}=await import('./xl-map-02-c-candidate-archive.mjs');
 const proofJson=fs.readFileSync(f.proof,'utf8'),proof=JSON.parse(proofJson),manifestJson=fs.readFileSync(f.dDir+'/manifest.json','utf8');
 const c=E.createResidentialDashboardSource({verifyCandidateCapacityExport});
 assert.equal(c.refresh(JSON.parse(fs.readFileSync(f.cExport,'utf8')),f.expectedC).changed.length,296);
 const src=Es.createSpecializedObservationSource({manifestJson,manifestDigest:f.expectedD,
  summary:JSON.parse(fs.readFileSync(f.dDir+'/specialized-summary.json','utf8')),readArchive:q=>fs.readFileSync(f.dDir+'/'+q.districtId+'.json','utf8'),decodeDistrictArchive:readDistrictArchive});
 const r=Es.createSpecializedSpaceProjection({baseProofJson:proofJson,baseProofDigest:f.expectedBase,revision:proof.revision});
 assert.equal((await r.refreshBound({source:src,expectedManifestDigest:f.expectedD})).changed.length,296);
 const ePin={revision:proof.revision,mapManifestDigest:proof.mapManifestDigest,baseProofDigest:f.expectedBase,specializedManifestDigest:f.expectedD,residentialExportDigest:f.expectedC};
 assert.equal(ePin.mapManifestDigest,manifest.manifestDigest);
 let eCurrent=ePin,eReads=0,allowed=true,bReads=0,responseMode='normal';
 const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
 const eHandler=E.createPlanningDashboardHandler({authorize:req=>allowed&&req.headers.get('authorization')==='Bearer isolated-owner',readCurrentPin:()=>eCurrent,
  readDistrict:r.readDistrict,readResidential:c.readResidential,readBoundDistrict:(id,pin)=>{eReads++;return r.readBoundDistrict(id,pin)},readBoundResidential:c.readBoundResidential,verifyDistrictBinding:r.verifyBoundDistrict,verifyResidentialBinding:c.verifyBoundResidential});
 const mapReader=createMapManifestReader(manifest),index=mapReader.readMapManifest(pin);
 const boundaries=JSON.parse(fs.readFileSync(new URL('../../design/world/administrative-boundaries.geojson',import.meta.url)));
 const roadEvidence=Br.surveyAdministrativeRoads(map,manifest.seams);
 const transport=B.buildTransitDependencies(map,{boundaries,seams:manifest.seams,index,roadEvidence});
 assert.equal(transport.lines.length,199);
 let bCurrent=transport;
 const roads=readSourceRoadCatalogue(manifest);
 const school=JSON.parse(fs.readFileSync(new URL('./xl-map-02-a-d-school-fixture.json',import.meta.url)));
 const schoolCatalogue=adaptNonresidentialSurvey({scope:'source-map-atlas-catalogues-and-design-settlement-samples-only',districts:[{district:school.districtId,buildings:[{
  id:school.id,use:'education',footprintRectWorld:school.originalRectWorld,originalDoorWorld:school.originalMarkerWorld}]}]},{sourceCommit:school.sourceDCommit,sourceRevision:manifest.sourceRevision});
 const registry=createPublicMapRegistry({manifest,catalogues:[roads,schoolCatalogue],verifyCatalogue:x=>x===roads||x===schoolCatalogue});
 const reviews=createOwnerReviewSource({getRegistry:()=>registry,readMapManifest:mapReader.readMapManifest,
  readTransport:()=>{bReads++;return bCurrent},readCapacityPin:()=>eCurrent,
  readCapacity:async ({districtId,pin})=>{
    const response=await eHandler(new Request('http://127.0.0.1/candidate-planning-capacity?'+new URLSearchParams({districtId,...pin}),{headers:{authorization:'Bearer isolated-owner'}}));
    if(responseMode==='normal'||response.status!==200)return response;
    const value=await response.json();
    if(responseMode==='missing-binding')delete value.sourceBindings;
    else{const {bindingDigest,...core}=value.sourceBindings.baseAndSpecialized;core.baseDistrictDigest='0'.repeat(64);value.sourceBindings.baseAndSpecialized={...core,bindingDigest:hash(core)}}
    return new Response(JSON.stringify(value),{status:200});
  },
  verifyCapacityBinding:(e,{districtId,pin})=>{
    const a=r.readBoundDistrict(districtId,pin),b=c.readBoundResidential(districtId,pin);
    return !!a&&!!b&&JSON.stringify(a.sourceBinding)===JSON.stringify(e.sourceBindings?.baseAndSpecialized)&&
      JSON.stringify(b.sourceBinding)===JSON.stringify(e.sourceBindings?.residential)&&r.verifyBoundDistrict(a,{districtId,pin})&&c.verifyBoundResidential(b,{districtId,pin});
  },
  authorize:()=>allowed});
 const bLine=transport.lines.find(x=>x.physicalId==='T0149'&&x.districtIds.length>0);assert.ok(bLine);
 const district=bLine.districtIds[0],scope={version:'current',pin:registry.pin(),districtId:district,object:null};
 allowed=false;await assert.rejects(reviews.list(scope),/permission/);assert.equal(bReads,0);assert.equal(eReads,0);
 allowed=true;
 const links=await reviews.list(scope),bLink=links.find(x=>x.owner==='B'&&x.label.includes('T0149')),eLink=links.find(x=>x.owner==='E');assert.ok(bLink);assert.ok(eLink);
 const bValue=(await reviews.read(scope,bLink.linkId)).value;
 assert.equal(bValue.physicalId,'T0149');assert.equal(bValue.operatingTransit,null);assert.deepEqual(bValue.shardPins,bLine.shardPins);
 const capacity=(await reviews.read(scope,eLink.linkId)).value;
 assert.equal(capacity.sections.model.modelPopulation,r.readDistrict(district).base.metrics.modelPopulation);
 assert.ok(Object.values(capacity.sections.formal).every(x=>x===null));assert.equal(eReads,1);
 assert.equal(capacity.sourceBindings.baseAndSpecialized.specializedManifestDigest,ePin.specializedManifestDigest);
 assert.equal(capacity.sourceBindings.residential.residentialExportDigest,ePin.residentialExportDigest);
 const legacy=E.createPlanningDashboardHandler({authorize:()=>true,readCurrentPin:()=>ePin,readDistrict:r.readDistrict,readResidential:c.readResidential});
 assert.equal((await legacy(new Request('http://127.0.0.1/candidate-planning-capacity?'+new URLSearchParams({districtId:district,...ePin})))).status,503);
 responseMode='missing-binding';await assert.rejects(reviews.read(scope,eLink.linkId),/binding unavailable/);
 responseMode='forged-binding';await assert.rejects(reviews.read(scope,eLink.linkId),/binding rejected/);
 responseMode='normal';assert.equal(eReads,3);
 eCurrent={...ePin,baseProofDigest:'0'.repeat(64)};
 await assert.rejects(reviews.read(scope,eLink.linkId),/stale|Unknown/);assert.equal(eReads,3);
 eCurrent=ePin;bCurrent={...transport,snapshot:{...transport.snapshot,sourceRevision:'isolated-stale'}};
 await assert.rejects(reviews.read(scope,bLink.linkId),/revision mismatch/);bCurrent=transport;
 const maps=createShadowMapHttpHandler(manifest,{authorize:()=>true}),reg=createPublicRegistryHttpHandler(registry,{authorize:()=>true});
 const ctrl=createCandidateConsole({versions:[{key:'current',pin:registry.pin(),baseSnapshotDigest:'a'.repeat(64)}],currentVersion:'current',
   call:(_,q)=>(q.path.startsWith('/shadow-map/')?maps:reg)(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),
   authorizeOwner:()=>allowed,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null,ownerReviews:reviews});
 const web=await startCandidateConsoleWeb({controller:ctrl,authorize:()=>allowed});
 let browser;
 try{
   const {chromium}=require('playwright');assert.ok(process.env.CHROMIUM_PATH);
   browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
   const page=await browser.newPage({viewport:{width:390,height:850}});
   await page.goto(web.origin);await page.locator('#token').fill(web.token);
   const done=async id=>{await page.locator('#'+id).click();await page.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
   await done('connect');await page.locator('#districtFilter').fill(district);await page.locator('#district').selectOption(district);await done('districtSelect');
   await done('listReviews');await page.locator('#ownerReviewLink').selectOption(bLink.linkId);await done('readReview');
   assert.equal(JSON.parse(await page.locator('#ownerReview').textContent()).value.physicalId,'T0149');
   await page.locator('#ownerReviewLink').selectOption(eLink.linkId);await page.locator('#readReview').click();
   await page.waitForFunction(()=>{try{return JSON.parse(document.querySelector('#ownerReview').textContent).value.scope==='district-planning-capacity-preview-v1'}catch{return false}});
   assert.equal(JSON.parse(await page.locator('#ownerReview').textContent()).value.sections.formal.formalResidents,null);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   allowed=false;await page.locator('#readReview').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('拒绝'));
 }finally{await browser?.close();await web.close()}
 console.log(JSON.stringify({bLine:bLine.physicalId,district,lines:transport.lines.length,eReads,bReads,sourceDigests:capacity.sourceDigests,formalCapacity:null}));
});
