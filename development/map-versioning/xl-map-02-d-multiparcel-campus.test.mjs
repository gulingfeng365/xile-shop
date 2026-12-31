import test from 'node:test';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {surveyNonresidential} from './xl-map-02-d-survey.mjs';
import {buildCampusCandidateIndex,reviewCampusPlacement,renderCampusAlternativeSvg,readCampusCandidateDistrict,inspectCampusComponentTopology} from './xl-map-02-d-multiparcel-campus.mjs';
import {validateFloorGeometry} from './xl-map-02-d-floorplan.mjs';
const fixture=JSON.parse(process.env.XL_MAP_D_CAMPUS_FIXTURE??'null');
const sha=s=>createHash('sha256').update(s).digest('hex');
test('original national facility plans retain programme area and distinct candidate entrances; observed neighbouring footprints confer no rights', {skip:!fixture},async()=>{
 const map=expand(region(simulate(0)),0,()=>{}),survey=surveyNonresidential(map,JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url),'utf8'))),examples=new Map(),districtExamples=new Map(),totals={};
 const input={map,survey,revision:'df9f7d64ef055fa51ee71226381734b749f8b79e',baseManifestJson:readFileSync(join(fixture.base,'manifest.json'),'utf8'),baseManifestDigest:fixture.baseDigest,specializedManifestJson:readFileSync(join(fixture.specialized,'manifest.json'),'utf8'),specializedManifestDigest:fixture.specialDigest,readArchive:({kind,districtId})=>readFileSync(join(kind==='baseline'?fixture.base:fixture.specialized,districtId+'.json'),'utf8')};
 let topologyReader;
 if(fixture.aBoundary){
  const {createCandidateComponentTopology}=await import('./xl-map-02-a-component-topology.mjs');
  const {createMapManifest}=await import('./xl-map-02-a-manifest.mjs'),{createCandidateBoundaryLocator}=await import('./xl-map-02-a-boundary.mjs'),{ruralDistrictShards}=await import('../../site/city2d-rural-shard-index.js');
  const read=name=>JSON.parse(readFileSync(new URL('../../design/world/'+name,import.meta.url),'utf8'));
  const manifest=createMapManifest({regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:input.revision});
  const locator=createCandidateBoundaryLocator(manifest),cache=new Map();topologyReader=createCandidateComponentTopology(manifest);
  input.boundaryLocator={manifestDigest:locator.manifestDigest,revision:locator.revision,checkRectangle:q=>{const key=JSON.stringify(q);if(!cache.has(key))cache.set(key,locator.checkRectangle(q));return cache.get(key);}};
 }
 if(fixture.output)mkdirSync(fixture.output,{recursive:true});
 const out=await buildCampusCandidateIndex({...input,writeDistrict:d=>{
  for(const c of d.candidates){
   assert.equal(c.sourceDistrictId,d.districtId);assert.ok(c.buildings.length>=2);assert.equal(c.localExternalEntrancesM.length,2);
   assert.ok(c.buildings.every(b=>b.levelPlans.every(validateFloorGeometry)));
   if(fixture.aBoundary)assert.ok(c.sourceContext.observedNeighbourPlots.every(p=>p.sourceDistrictId===null||typeof p.strictBoundaryStatus==='boolean'));
   assert.equal(c.actualOperatingCapacity,null);assert.equal(c.placement,null);
   assert.ok(c.sourceContext.observedNeighbourPlots.some(p=>p.sourcePlotId===c.sourceBuildingId));
   assert.equal(reviewCampusPlacement(c).status,'blocked');assert.equal(reviewCampusPlacement({...c,sourceBuildingId:'bad'}),null);
   assert.equal(reviewCampusPlacement(c,{readParcelOwner:()=>({candidateDigest:c.digest,sourceNeighbourDigest:'bad'}),checkComponents:()=>({candidateTopologyVerified:true}),readRoadOwner:()=>null,verifyOwnerReceipt:()=>true}).reason,'parcel-owner-receipt-unverified');
   if(!districtExamples.has(c.sourceDistrictId))districtExamples.set(c.sourceDistrictId,c);
   if(!examples.has(c.campusType)){examples.set(c.campusType,c);assert.match(renderCampusAlternativeSvg(c),/UNPLACED CANDIDATE ONLY/)}
   totals[c.campusType]=(totals[c.campusType]??0)+1;
  }
  if(fixture.output)writeFileSync(join(fixture.output,d.districtId+'.json'),JSON.stringify(d));
 }});
 assert.equal(out.districts.length,296);assert.ok(examples.size>=5);
 assert.ok(out.districts.filter(d=>d.candidateCount>0).length>=2); assert.equal(examples.size,7);
 assert.ok(out.districts.every(d=>d.sourceFacilities===d.candidateCount+d.unresolvedCount+d.existingEnvelopeFitCount));
 if(topologyReader){
  const proofs=[];
  for(const c of new Map([...examples.values(),...districtExamples.values()].map(c=>[c.sourceBuildingId,c])).values()){
   const origin=[c.sourceContext.originalDoorWorld[0],c.sourceContext.originalDoorWorld[1]-c.localExternalEntrancesM[0].point[1]*24],componentDistricts=[...c.buildings.map(b=>b.candidateBuildingId),'internal-spine',...c.localAccessNecksM.map((r,i)=>'access-neck-'+i)].map(componentId=>({componentId,declaredDistricts:[c.sourceDistrictId]}));
   // This is an isolated geometric inspection at the real original marker,
   // not owner-selected land and not an actual proposed placement.
   const q={localOriginWorld:origin,componentDistricts,checkComponents:topologyReader.checkComponents};
   const evidence=inspectCampusComponentTopology(c,q);
   assert.ok(evidence.originalDoorPreserved);assert.equal(evidence.actualLandRights,null);assert.equal(evidence.placement,null);assert.equal(evidence.constructionEligible,false);
   proofs.push({id:c.sourceBuildingId,type:c.campusType,verified:evidence.candidateTopologyVerified,reason:evidence.topology?.reason??null});
   assert.equal(inspectCampusComponentTopology(c,{...q,localOriginWorld:[origin[0]+1,origin[1]]}).candidateTopologyVerified,false);
   assert.equal(inspectCampusComponentTopology(c,{...q,componentDistricts:componentDistricts.slice(1)}),null);
   assert.equal(reviewCampusPlacement(c).status,'blocked');
  }
  assert.ok(proofs.some(p=>p.verified));assert.equal(districtExamples.size,63);console.log('A original component geometry inspection only '+JSON.stringify({samples:proofs.length,passed:proofs.filter(p=>p.verified).length,blocked:proofs.filter(p=>!p.verified),byType:[...new Set(proofs.map(p=>p.type))]}));
 }
 if(fixture.output){
  const d=out.districts.find(d=>d.candidateCount),raw=readFileSync(join(fixture.output,d.districtId+'.json'),'utf8'),q={manifest:out,expectedManifestDigest:out.digest,districtId:d.districtId,json:raw};
  assert.ok(readCampusCandidateDistrict(q));assert.equal(readCampusCandidateDistrict({...q,expectedManifestDigest:'0'.repeat(64)}),null);assert.equal(readCampusCandidateDistrict({...q,districtId:out.districts.find(x=>x.districtId!==d.districtId).districtId}),null);assert.equal(readCampusCandidateDistrict({...q,json:raw.replace('campus-candidate-district-v1','tampered')}),null);
  writeFileSync(join(fixture.output,'manifest.json'),JSON.stringify(out));writeFileSync(join(fixture.output,'examples.json'),JSON.stringify([...examples.values()]));}
 console.log(JSON.stringify({digest:out.digest,totals,candidateDistricts:out.districts.filter(d=>d.candidateCount).length,unresolved:out.districts.reduce((n,d)=>n+d.unresolvedCount,0),sources:out.districts.reduce((n,d)=>n+d.sourceFacilities,0)}));
 await assert.rejects(()=>buildCampusCandidateIndex({...input,baseManifestDigest:'0'.repeat(64)}),/digest/);
});

test('actual candidate SVG depicts separate building fronts and two entrances at desktop and narrow viewport',{skip:!fixture?.output||!process.env.CHROMIUM_PATH},async()=>{
 const examples=JSON.parse(readFileSync(join(fixture.output,'examples.json'),'utf8')),c=examples.find(c=>c.campusType==='commercial-campus'),svg=renderCampusAlternativeSvg(c);
 const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  for(const width of [1280,360]){
   await page.setViewportSize({width,height:720});await page.setContent('<main>'+svg+'</main>');
   assert.equal(await page.getByRole('img',{name:'Unplaced candidate campus — no approved land or roads'}).count(),1);
   assert.equal(await page.locator('svg circle').count(),c.buildings.length+2);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.match(await page.locator('svg title').textContent(),/no approved land or roads/);
  }
 }finally{await browser.close()}
});
