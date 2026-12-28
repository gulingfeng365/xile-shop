import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {createHistoricalEconomyOwnerContext,createEconomicSpaceHandoff,createEconomicSpaceHandoffHandler} from './xl-map-02-e-economic-space-handoff.mjs';
import {collectMappedWorkplaceObservation} from './xl-map-02-e-mapped-workplace.mjs';
import {createFunctionalPolicyCatalog,createFunctionalCapacitySource,createFunctionalCapacityProjection} from './xl-map-02-e-functional-capacity-policy.mjs';
import {createCandidateCombination} from './xl-map-02-e-candidate-combination.mjs';
import {reviewCandidateImpact} from './xl-map-02-e-candidate-impact.mjs';
const h=s=>createHash('sha256').update(s).digest('hex'),hash=x=>h(JSON.stringify(x));
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const physicalJson=read('../society/world63-formal-physical-worksite-read-proof.json'),workforceJson=read('../society/world63-formal-workforce-capacity-read-proof.json');
const physicalDigest='26205d1a9bd999f71edd6db051a4281f8e0490bf30e6182404baa555cfdbc65e',workforceDigest='8290be62f58fe9b9ecac1d3003ff76594ff4499a36df2bd558278f68cdb6696d';
const ownerContext=createHistoricalEconomyOwnerContext({physicalJson,physicalDigest,workforceJson,workforceDigest});
test('exact existing owner historical snapshots separate city-sector and national-sector; no current value extrapolation',()=>{
 const o=ownerContext.read('YD-XL-XLC',4);assert.equal(o.historicalPhysicalCitySector.worldVersion,4627);assert.equal(o.historicalPhysicalCitySector.uniqueWorkstationsAtSnapshot,12);assert.equal(o.historicalWorkforceNationalSector.worldVersion,4492);assert.equal(o.historicalWorkforceNationalSector.configuredRoleQuotesAtSnapshot,315);assert.equal(o.historicalWorkforceNationalSector.actualEmployment,null);
 assert.throws(()=>createHistoricalEconomyOwnerContext({physicalJson,physicalDigest:'0'.repeat(64),workforceJson,workforceDigest}),/pin/);
});
test('actual original national sector route observations and A/D candidate changes scoped to related ancestors',{skip:!process.env.XL_MAP_E_ECONOMIC_FIXTURE},async()=>{
 const f=JSON.parse(process.env.XL_MAP_E_ECONOMIC_FIXTURE),baseRaw=readFileSync(f.proof,'utf8');assert.equal(h(baseRaw),f.baseProofDigest);const proof=JSON.parse(baseRaw),revision=proof.revision,baseRows=new Map(proof.districts.map(r=>[r.districtId,r]));
 const [DA,DS,DC,AM,AB,AO]=await Promise.all([import('./xl-map-02-d-plan-archive.mjs'),import('./xl-map-02-d-survey.mjs'),import('./xl-map-02-d-placement-contract.mjs'),import('./xl-map-02-a-manifest.mjs'),import('./xl-map-02-a-boundary.mjs'),import('./xl-map-02-a-object-delta.mjs')]);
 const map=expand(region(simulate(0)),0,()=>{}),observation=collectMappedWorkplaceObservation(map,{revision});assert.equal(observation.attempted,756);
 const catalog=createFunctionalPolicyCatalog(),manifestJson=readFileSync(f.specializedDir+'/manifest.json','utf8'),manifest=JSON.parse(manifestJson);
 const source=createFunctionalCapacitySource({manifestJson,manifestDigest:f.specializedDigest,catalog,readArchive:q=>readFileSync(f.specializedDir+'/'+q.districtId+'.json','utf8'),decodeDistrictArchive:DA.readDistrictArchive});
 const projection=createFunctionalCapacityProjection({revision,kind:source.kind,policyDigest:catalog.digest}),loaded=await projection.refresh({source,expectedManifestDigest:f.specializedDigest});assert.equal(loaded.changed.length,296);
 const survey=DS.surveyNonresidential(map,JSON.parse(read('../society/world63-pop-district-settlement-candidate.json'))),world=AM.createMapManifest({regions:JSON.parse(read('../../design/world/regions.json')),boundaries:JSON.parse(read('../../design/world/administrative-boundaries.geojson')),spatialIndex:JSON.parse(read('../../design/world/spatial-index.json')),ruralIndex:ruralDistrictShards,revision}),locator=AB.createCandidateBoundaryLocator(world);
 let chosen=null;
 outer:for(const row of manifest.districts){
  const p=DA.readDistrictArchive(readFileSync(f.specializedDir+'/'+row.districtId+'.json','utf8'),row.digest);const district=survey.districts.find(d=>d.district===row.districtId);
  for(const plan of p.plans){
   if(plan.classification?.source!=='original-fixed-worksite-sector-registry'||plan.classification.sector!==7||!plan.unplacedAlternative)continue;
   const rec=district.buildings.find(r=>r.id===plan.id);if(!rec)continue;
   const request=DC.deriveExpansionPlacement(map,rec,plan,{mapRevision:revision,rightsRevision:'unavailable-planning-only',roadRevision:'unavailable-planning-only'});
   if(!request?.originalEnvelopePreserved||!locator.checkRectangle({rectangle:request.originalRectWorld,declaredDistricts:[row.districtId]}).strictContainmentVerified||!locator.checkRectangle({rectangle:request.proposedRectWorld,declaredDistricts:[row.districtId]}).strictContainmentVerified)continue;
   chosen={row,plan,rec,request};break outer;
  }
 }
 assert.ok(chosen);const {row,plan,rec,request}=chosen,id=row.districtId,sector=7;
 const polygon=([x,y,w,h])=>({type:'Polygon',coordinates:[[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]]});
 const original={id:rec.id,layer:'physical',sourceId:rec.id,districtIds:[id],dependencies:[{districtId:id,shardDigest:world.shards.find(s=>s.districtId===id).digest}],geometry:{type:'owner-footprint-polygon',entrance:request.originalMarkerWorld,footprint:polygon(request.originalRectWorld)},appearance:null,evidenceDigest:request.candidateFloorDigest};
 const next={...original,geometry:{...original.geometry,footprint:polygon(request.proposedRectWorld)},evidenceDigest:request.requestDigest};
 const owner=(r,c)=>c.operation==='base'?hash(r)===hash(original):c.operation==='replace-physical-geometry'&&hash(r)===hash(next);
 const base=AO.createShadowObjectIndex({manifest:world,records:[original],verifyOwnerRecord:owner}),store=AO.createShadowObjectStore({manifest:world,baseSnapshot:base,verifyOwnerRecord:owner});
 const proposal={expectedBaseDigest:base.snapshotDigest,requestId:'E-real-sector-space-only',declaredDistricts:[id],operations:[{operation:'replace-physical-geometry',id:rec.id,expectedObjectDigest:base.objects[0].objectDigest,record:next}]};
 const aPlan=store.planObjectDelta(proposal),receipt=store.stageObjectDelta(proposal),reference={revision,districtId:id,buildingId:rec.id,ownerReferenceDigest:request.requestDigest,archiveDigest:row.digest,placement:'unplaced-alternative',exclusiveKey:'original-tile-'+rec.tileKey,objectDigest:aPlan.edits[0].afterObjectDigest,activationEligible:false};
 const impact=await reviewCandidateImpact({reference,revision,verifyOwnerReference:r=>hash(r)===hash(reference),readBuildingPlan:()=>({scope:'isolated-plan-building-v1',districtId:id,revision,archiveDigest:row.digest,buildingId:rec.id,placement:'unplaced-alternative',plan,actualWalkabilityVerified:false,formalWriteAuthorized:false})});assert.ok(impact);
 const selection=createCandidateCombination({baseSnapshotDigest:base.snapshotDigest,verifyStage:(p,r)=>hash(p)===hash(aPlan)&&hash(r)===hash(store.readStageReceipt(r.stageId)),resolvePhysicalReference:()=>reference,readImpact:()=>impact,readTransportBlock:()=>null});
 const enrichedOwner=f.macroProof||f.periodProof||f.activityProof||f.businessProof||f.replayProof?createHistoricalEconomyOwnerContext({physicalJson,physicalDigest,workforceJson,workforceDigest,...(f.macroProof?{macroProofJson:readFileSync(f.macroProof,'utf8'),macroProofDigest:f.macroDigest}:{}),...(f.periodProof?{periodProofJson:readFileSync(f.periodProof,'utf8'),periodProofDigest:f.periodDigest}:{}),...(f.activityProof?{activityProofJson:readFileSync(f.activityProof,'utf8'),activityProofDigest:f.activityDigest}:{}),...(f.businessProof?{businessProofJson:readFileSync(f.businessProof,'utf8'),businessProofDigest:f.businessDigest}:{}),...(f.replayProof?{replayProofJson:readFileSync(f.replayProof,'utf8'),replayProofDigest:f.replayDigest}:{})}):ownerContext;
 const bridge=createEconomicSpaceHandoff({revision,mapObservation:observation,baseProofDigest:f.baseProofDigest,functionalPolicyDigest:catalog.digest,ownerContext:enrichedOwner,readBaseDistrict:d=>baseRows.get(d),readFunctionalDistrict:d=>projection.readDistrict(d),readCandidateGroup:selection.readGroup});
 let checked=0,stations=0;
 for(const d of observation.districts)for(const r of d.records){
  const v=await bridge.readDistrict({districtId:d.districtId,sector:r.sector,expectedFunctionalDigest:projection.readDistrict(d.districtId).digest,expectedCandidateDigest:selection.readGroup(d.districtId).digest});
  assert.ok(v);assert.equal(v.actualEmployment,null);assert.equal(v.actualVacancies,null);assert.equal(v.mappedWorksiteLowerBound.siteId,r.plotId);assert.ok(v.candidateSectorRoomScenarios.every(x=>x.siteId===r.plotId&&x.formalCapacity===null&&x.equipmentScenarioUnits===null));checked++;stations+=v.mappedWorksiteLowerBound.mappedRoleStationsLowerBound;
 }
 assert.equal(checked,756);assert.equal(stations,4977);
 const q=()=>({districtId:id,sector,expectedFunctionalDigest:projection.readDistrict(id).digest,expectedCandidateDigest:selection.readGroup(id).digest}),before=await bridge.readDistrict(q());assert.ok(before.candidateSectorRoomScenarios.some(p=>p.unit==='scenario-production-stations'));assert.equal(before.selectedCandidateReviews.length,0);
 const priorNational=await bridge.readCandidateScope({id:'YD',expectedDigest:selection.readGroup('YD').digest});const selected=await selection.select({plan:aPlan,receipt});assert.equal(selected.changedGroups.length,4);
 const after=await bridge.readDistrict(q());assert.equal(after.selectedCandidateReviews.length,1);assert.equal(after.selectedCandidateReviews[0].buildingId,rec.id);assert.equal(after.actualOperatingCapacity,null);assert.equal(after.GDP,null);if(f.macroProof){assert.equal(after.ownerContext.macroValidationContext.currentGDP,null);assert.equal(after.ownerContext.macroValidationContext.currentEmployment,null);assert.equal(after.ownerContext.macroValidationContext.currentIncome,null);assert.equal(after.ownerContext.macroValidationContext.currentCPI,null);assert.equal(after.ownerContext.macroValidationContext.formalMacroSettlementConnected,false);}if(f.periodProof){const p=after.ownerContext.periodValidationContext;assert.equal(p.typedWageRentReceiptReadValidated,true);assert.equal(p.currentWageAmount,null);assert.equal(p.currentRentAmount,null);assert.equal(p.currentClosedPeriodAvailable,null);assert.equal(p.calendarMonthGDP,null);}if(f.activityProof){const a=after.ownerContext.activityValidationContext;assert.equal(a.approvalPinsDefaultNull,true);assert.equal(a.currentEmployment,null);assert.equal(a.currentFormalActivity,null);assert.equal(a.formalWrites,0);}if(f.businessProof){const b=after.ownerContext.businessValidationContext;assert.equal(b.originalCommercialBookReadValidated,true);assert.equal(b.currentRevenue,null);assert.equal(b.currentCosts,null);assert.equal(b.currentWages,null);assert.equal(b.currentNetProfit,null);assert.equal(b.calendarMonthGDP,null);}if(f.replayProof){const r=after.ownerContext.replayValidationContext;assert.equal(r.displayCalendarIndependent,true);assert.equal(r.formalActivityAuthorized,false);assert.equal(r.actualAttendance,null);assert.equal(r.actualCumulativeRevenue,null);assert.equal(r.actualWageAccrual,null);}assert.notEqual(after.sourceDigest,before.sourceDigest);
 const nextNational=await bridge.readCandidateScope({id:'YD',expectedDigest:selection.readGroup('YD').digest});assert.equal(nextNational.selectedCandidates,1);assert.equal(nextNational.actualJobs,null);
 const pins={revision,baseProofDigest:f.baseProofDigest,functionalPolicyDigest:catalog.digest,physicalDigest,workforceDigest,...(f.macroProof?{macroProofDigest:f.macroDigest}:{}),...(f.periodProof?{periodProofDigest:f.periodDigest}:{}),...(f.activityProof?{activityProofDigest:f.activityDigest}:{}),...(f.businessProof?{businessProofDigest:f.businessDigest}:{}),...(f.replayProof?{replayProofDigest:f.replayDigest}:{})};let current=pins;
 const handler=createEconomicSpaceHandoffHandler({authorize:(req,s)=>req.headers.get('Authorization')==='Bearer scoped'&&[id,'YD'].includes(s.scopeId),readCurrentPin:()=>current,readDistrict:bridge.readDistrict,readCandidateScope:bridge.readCandidateScope});
 const server=createServer(async(req,res)=>{const r=await handler(new Request('http://localhost'+req.url,{method:req.method,headers:req.headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
 const origin='http://127.0.0.1:'+server.address().port,query=new URLSearchParams({...pins,districtId:id,sector,functionalDigest:q().expectedFunctionalDigest,candidateDigest:q().expectedCandidateDigest}),url=origin+'/candidate-economic-space-handoff?'+query,headers={Authorization:'Bearer scoped'};
 assert.equal((await fetch(url)).status,403);const result=await fetch(url,{headers});assert.equal(result.status,200);const payload=await result.json();assert.equal(payload.actualVacancies,null);assert.equal(payload.GDP,null);
 const national=await fetch(origin+'/candidate-economic-space-handoff/scope?'+new URLSearchParams({...pins,scopeId:'YD',candidateDigest:selection.readGroup('YD').digest}),{headers});assert.equal(national.status,200);assert.equal((await national.json()).actualJobs,null);
 if(process.env.CHROMIUM_PATH){const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const viewport of [{width:1280,height:800},{width:390,height:844}]){const page=await browser.newPage({viewport,extraHTTPHeaders:headers});assert.equal((await page.goto(url.replace('handoff?','handoff/preview?'))).status(),200);assert.ok(await page.getByText('原固定地点地图工位下界',{exact:true}).isVisible());assert.ok(await page.getByText('当前正式就业、营业和GDP',{exact:true}).isVisible());if(f.macroProof)assert.ok(await page.getByText('R853 owner样本验证（未保存私人小样本统计）',{exact:true}).isVisible());if(f.periodProof)assert.ok(await page.getByText('R855 工资租金周期对账验证（金额省略）',{exact:true}).isVisible());if(f.activityProof)assert.ok(await page.getByText('R855 持续活动owner验证（正式授权未获）',{exact:true}).isVisible());if(f.businessProof)assert.ok(await page.getByText('R856 原企业经营周期对账验证（金额省略）',{exact:true}).isVisible());if(f.replayProof)assert.ok(await page.getByText('R857 日历与历史模型续算验证（非正式出勤）',{exact:true}).isVisible());assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close();}}finally{await browser.close()}}
 selection.rollback(receipt.stageId);assert.deepEqual(await bridge.readDistrict(q()),before);assert.deepEqual(await bridge.readCandidateScope({id:'YD',expectedDigest:selection.readGroup('YD').digest}),priorNational);assert.equal((await fetch(url,{headers})).status,404);
 current={...pins,functionalPolicyDigest:'0'.repeat(64)};assert.equal((await fetch(url,{headers})).status,409);
 }finally{await new Promise(r=>server.close(r))}
 console.log(JSON.stringify({checked,stationLowerBounds:stations,source:rec.id,district:id,sector,actualFormalEmployment:null,selectedGroups:selected.changedGroups,cache:bridge.stats(),sectorScenarios:after.candidateSectorRoomScenarios}));
});
