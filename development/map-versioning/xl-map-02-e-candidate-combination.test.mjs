import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createCandidateCombination,createCandidateCombinationPreviewHandler} from './xl-map-02-e-candidate-combination.mjs';
import {reviewCandidateImpact} from './xl-map-02-e-candidate-impact.mjs';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const load=(dir,file)=>import(pathToFileURL(dir+'/'+file).href);
test('exact A physical + F visual candidate stage, B transport receipt, C context and rollback',{skip:!process.env.XL_MAP_E_COMBINATION_FIXTURE},async()=>{
 const f=JSON.parse(process.env.XL_MAP_E_COMBINATION_FIXTURE);
 const [AF,AO,AM,AB,AR,AS,BA,BR,BT,BP,DS,DA,CA]=await Promise.all([
 load(f.aDir,'xl-map-02-a-object-delta-fixture.mjs'),load(f.aDir,'xl-map-02-a-object-delta.mjs'),load(f.aDir,'xl-map-02-a-manifest.mjs'),load(f.aDir,'xl-map-02-a-boundary.mjs'),load(f.aDir,'xl-map-02-a-public-registry.mjs'),load(f.aDir,'xl-map-02-a-registry-sources.mjs'),
 load(f.bDir,'xl-map-02-b-access.mjs'),load(f.bDir,'xl-map-02-b-admin-road.mjs'),load(f.bDir,'xl-map-02-b-transit-dependencies.mjs'),load(f.bDir,'xl-map-02-b-physical-review.mjs'),
 load(f.dDir,'xl-map-02-d-survey.mjs'),load(f.dDir,'xl-map-02-d-plan-archive.mjs'),load(f.cDir,'xl-map-02-c-candidate-archive.mjs')]);
 const a=JSON.parse(readFileSync(f.aDir+'/xl-map-02-a-d-school-fixture.json','utf8'));
 const mraw=readFileSync(f.dArchive+'/manifest.json','utf8');assert.equal(createHash('sha256').update(mraw).digest('hex'),f.dArchiveDigest);
 const m=JSON.parse(mraw),ref=m.districts.find(r=>r.districtId===a.districtId),archive=DA.readDistrictArchive(readFileSync(f.dArchive+'/'+a.districtId+'.json','utf8'),ref.digest),p=archive.plans.find(p=>p.id===a.id);
 assert.deepEqual(p.sourceFootprintRectWorld,a.originalRectWorld);
 const manifest=AF.manifest,revision=manifest.sourceRevision;
 const polygon=([x,y,w,h])=>({type:'Polygon',coordinates:[[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]]});
 const original={id:a.id,layer:'physical',sourceId:a.id,districtIds:[a.districtId],dependencies:[{districtId:a.districtId,shardDigest:manifest.shards.find(x=>x.districtId===a.districtId).digest}],geometry:{type:'owner-footprint-polygon',entrance:a.originalMarkerWorld,footprint:polygon(a.originalRectWorld)},appearance:null,evidenceDigest:a.candidateFloorDigest};
 const candidate={...original,geometry:{...original.geometry,footprint:polygon(a.proposedRectWorld)},evidenceDigest:a.requestDigest};
 const owner=(r,c)=>r?.id===a.id?(c.operation==='base'&&h(r)===h(original)||c.operation==='replace-physical-geometry'&&h(r)===h(candidate)):AF.owner(r,c);
 const base=AO.createShadowObjectIndex({manifest,records:[...AF.physical,original],verifyOwnerRecord:owner}),store=AO.createShadowObjectStore({manifest,baseSnapshot:base,verifyOwnerRecord:owner});
 const ops=[{operation:'replace-physical-geometry',id:a.id,expectedObjectDigest:base.objects.find(o=>o.id===a.id).objectDigest,record:candidate},AF.ops[1]];
 const request={expectedBaseDigest:base.snapshotDigest,requestId:'E-exact-D-F-shadow-review',declaredDistricts:[...new Set([a.districtId,AF.visual.districtIds[0]])],operations:ops};
 const plan=store.planObjectDelta(request),receipt=store.stageObjectDelta(request);
 const reference={revision,districtId:a.districtId,buildingId:a.id,ownerReferenceDigest:a.requestDigest,archiveDigest:ref.digest,placement:'unplaced-alternative',objectDigest:plan.edits.find(e=>e.id===a.id).afterObjectDigest,exclusiveKey:'original-tile-'+a.tileKey,activationEligible:false};
 const impact=await reviewCandidateImpact({reference,revision,verifyOwnerReference:q=>h(q)===h(reference),readBuildingPlan:q=>({scope:'isolated-plan-building-v1',districtId:a.districtId,revision,archiveDigest:ref.digest,buildingId:a.id,placement:q.placement,plan:p,actualWalkabilityVerified:false,formalWriteAuthorized:false})});assert.ok(impact);
 const w=BA.createAccessMap(),read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url))),survey=DS.surveyNonresidential(w,read('../society/world63-pop-district-settlement-candidate.json'));
 const catalogue=AS.adaptNonresidentialSurvey(survey,{sourceRevision:revision,sourceCommit:f.dCommit});
 const registry=AR.createPublicMapRegistry({manifest,catalogues:[catalogue],verifyCatalogue:x=>x===catalogue}),registryPin=registry.pin(),index=AM.createMapManifestReader(manifest).readMapManifest({world:'YD',revision,manifestDigest:manifest.manifestDigest});
 const roads=BR.surveyAdministrativeRoads(w,manifest.seams),transit=BT.buildTransitDependencies(w,{boundaries:read('../../design/world/administrative-boundaries.geojson'),seams:manifest.seams,index,roadEvidence:roads});
 const building=registry.readObject({...registryPin,kind:'building',id:a.id}),entrance=registry.readObject({...registryPin,kind:'public-entrance',id:a.id});assert.ok(building&&entrance);
 const q={layer:'physical',owner:'D-nonresidential',districtId:a.districtId,id:a.id,tileKey:a.tileKey,originalRect:a.originalRectWorld,originalMarker:a.originalMarkerWorld,candidateRect:a.proposedRectWorld,candidateDigest:a.requestDigest,sourceRevision:revision,registryDigest:registryPin.registryDigest,shardDigest:index.shards.find(s=>s.districtId===a.districtId).digest,buildingRecordDigest:building.recordDigest,entranceRecordDigest:entrance.recordDigest};
 const reviewer=BP.createPhysicalEnvelopeReviewer(w,{index,locator:AB.createCandidateBoundaryLocator(manifest),registry,registryPin,transit,verifyCandidate:x=>h(x)===h(q)});
 const b=reviewer.review(q);assert.ok(b.reviewDigest);assert.equal(b.status,'blocked');
 const cExport=JSON.parse(readFileSync(f.cExport,'utf8'));assert.equal(cExport.exportDigest,f.cDigest);assert.equal(CA.verifyCandidateCapacityExport(cExport),true);
 const cContext=cExport.rows.find(r=>r.district===a.districtId);assert.equal(cContext.summary.actualAvailable,null);
 let reads=0,wrong=false;
 const combination=createCandidateCombination({baseSnapshotDigest:base.snapshotDigest,verifyStage:(p,r)=>h(store.readStageReceipt(r.stageId))===h(r)&&h(store.planObjectDelta(request))===h(p),resolvePhysicalReference:()=>wrong?{...reference,ownerReferenceDigest:'0'.repeat(64)}:reference,readImpact:()=>{reads++;return impact},readTransportBlock:()=>b});
 const before=combination.readGroup('YD'),result=await combination.select({plan,receipt});assert.equal(result.visualOnlyCount,1);assert.deepEqual(result.changedGroups,[a.districtId,'YD','YD-XL','YD-XL-XLC'].sort());
 const district=combination.readGroup(a.districtId),national=combination.readGroup('YD');assert.equal(national.selectedPhysicalCandidates,1);assert.equal(national.footprintDeltaM2,92.25);assert.equal(national.formalCapacity,null);assert.equal(district.candidateGrossM2,490);assert.equal(reads,1);
 const repeat=await combination.select({plan,receipt,expectedStageId:receipt.stageId});assert.equal(repeat.repeated,true);assert.equal(reads,1);
 const proof=JSON.parse(readFileSync(f.baseProof,'utf8')),baseRow=proof.districts.find(x=>x.districtId===a.districtId);
 const pin={stageId:receipt.stageId,revision,baseProofDigest:f.baseDigest,residentialExportDigest:f.cDigest,nonresidentialArchiveDigest:f.dArchiveDigest};
 assert.equal(createHash('sha256').update(readFileSync(f.baseProof)).digest('hex'),f.baseDigest);
 let current=pin;
 const handler=createCandidateCombinationPreviewHandler({authorize:(req,v)=>req.headers.get('Authorization')==='Bearer isolated-review'&&[a.districtId,'YD-XL-XLC'].includes(v.scopeId),readCurrentPin:()=>current,readGroup:combination.readGroup,readDistrictContext:districtId=>districtId===a.districtId?{districtId,actualAvailable:null,formalCapacity:null,residentialExportDigest:f.cDigest,baseProofDigest:f.baseDigest,nonresidentialArchiveDigest:f.dArchiveDigest,modelPopulation:baseRow.metrics.modelPopulation,reviewOnlyCandidateFloors:cContext.summary.reviewOnlyCandidateFloors,candidateBedPlaces:cContext.summary.candidateBedPlaces,baseCandidateSchoolAreaPlaces:baseRow.metrics.candidateSchoolAreaPlaces}:null});
 const server=createServer(async(req,res)=>{const r=await handler(new Request('http://localhost'+req.url,{method:req.method,headers:req.headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port,qry=new URLSearchParams({scopeId:a.districtId,...pin}),url=origin+'/candidate-combination-impact?'+qry,headers={Authorization:'Bearer isolated-review'};
 try{
 assert.equal((await fetch(url)).status,403);const json=await fetch(url,{headers});assert.equal(json.status,200);const payload=await json.json();assert.equal(payload.districtContext.candidateBedPlaces,cContext.summary.candidateBedPlaces);assert.equal(payload.candidateFunctionalRooms,7);assert.equal(payload.formalCapacity,null);
 if(process.env.CHROMIUM_PATH){
 const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const page=await browser.newPage({viewport,extraHTTPHeaders:headers});assert.equal((await page.goto(url.replace('impact?','impact/preview?'))).status(),200);
  assert.ok(await page.getByText('本区原模型、C/D候选背景（独立，不计入选中方案）',{exact:true}).isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await Promise.all([page.waitForURL(/scopeId=YD-XL-XLC&/),page.getByRole('link',{name:'查看上级候选影响'}).click()]);
  assert.match(await page.locator('h1').textContent(),/YD-XL-XLC/);assert.equal(await page.getByText('本区原模型、C/D候选背景（独立，不计入选中方案）',{exact:true}).count(),0);await page.close();
 }}finally{await browser.close()}
 }
 combination.rollback(receipt.stageId);current={...pin,stageId:'0'.repeat(64)};assert.deepEqual(combination.readGroup('YD'),before);assert.equal((await fetch(url,{headers})).status,409);
 }finally{await new Promise(r=>server.close(r))}

 wrong=true;await assert.rejects(()=>combination.select({plan,receipt}),/impact owner mismatch/);assert.deepEqual(combination.readGroup('YD'),before);
 console.log(JSON.stringify({candidate:a.id,visual:AF.visual.id,transportReason:b.reason,transportDigest:b.reviewDigest,cContext:cContext.summary,district,national,changed:result.changedGroups}));
});
test('missing verified owner readers cannot instantiate scenario merge',()=>assert.throws(()=>createCandidateCombination({}),/owner/));
test('isolated mechanism fixture refuses same-parcel alternatives atomically and keeps independent policies separate',async()=>{
 // Test-only candidates verify selection semantics, not actual city evidence.
 const districtId='YD-XL-XLC-YX',revision='a'.repeat(40),baseSnapshotDigest='b'.repeat(64),candidateSnapshotDigest='c'.repeat(64);
 const edits=['fixture-one','fixture-two'].map((id,i)=>({id,operation:'replace-physical-geometry',afterObjectDigest:String(i+1).repeat(64)}));
 const changes=[{districtId,physicalChanged:true,visualChanged:false}];
 const plan={schema:'xl-map-02-shadow-object-plan-v1',activationEligible:false,formalRights:null,planId:'d'.repeat(64),baseSnapshotDigest,candidateSnapshotDigest,edits,changes,unchangedDistricts:[]};
 const receipt={stageId:'e'.repeat(64),planId:plan.planId,activationEligible:false,formalRights:null,rollbackSnapshotDigest:baseSnapshotDigest,candidateSnapshotDigest,changes,unchangedDistricts:[]};let sameParcel=true;
 const refs=Object.fromEntries(edits.map((e,i)=>[e.id,{buildingId:e.id,districtId,objectDigest:e.afterObjectDigest,ownerReferenceDigest:String(i+5).repeat(64),activationEligible:false}]));
 const impact=r=>{const core={scope:'candidate-building-impact-v1',ownerReferenceDigest:r.ownerReferenceDigest,buildingId:r.buildingId,districtId,revision,formalWriteAuthorized:false,before:{sourceFootprintM2:10,formalCapacity:null},after:{candidateFootprintM2:20,candidateGrossM2:40,candidateFunctionalRooms:2,capacityScenario:{policyId:r.buildingId,unit:'fixture-spaces',areaScenarioUnits:3}},comparableDelta:{footprintM2:10,officialCapacity:null}};return {...core,digest:h(core)}};
 const index=createCandidateCombination({baseSnapshotDigest,verifyStage:()=>true,resolvePhysicalReference:e=>({...refs[e.id],exclusiveKey:sameParcel?'one-parcel':e.id}),readImpact:impact,readTransportBlock:()=>null});
 const empty=index.readGroup('YD');await assert.rejects(()=>index.select({plan,receipt}),/mutually exclusive/);assert.deepEqual(index.readGroup('YD'),empty);
 sameParcel=false;const added=await index.select({plan,receipt});assert.equal(added.changedGroups.length,4);const national=index.readGroup('YD');assert.equal(national.selectedPhysicalCandidates,2);assert.equal(national.footprintDeltaM2,20);assert.equal(national.scenarioGroups.length,2);assert.equal(national.formalCapacity,null);
 index.rollback(receipt.stageId);assert.deepEqual(index.readGroup('YD'),empty);
});
