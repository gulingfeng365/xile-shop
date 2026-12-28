import test from 'node:test';import {createServer} from 'node:http';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {districtSites} from '../../site/city2d-development.js';import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {collectResidentialSurveyRecords} from './xl-map-02-c-national-source.mjs';
import {createNewHousingSiteIndex,createNewHousingDemoHandler} from './xl-map-02-c-new-housing-demo.mjs';
import {deriveNewHousingTemplates,designNewHousing,newHousingProfiles,prepareNewHousingSiteProposal,reviewNewHousingPlacement,withdrawNewHousingPlacement,surveyNewHousingSites,renderNewHousingCandidateSvg} from './xl-map-02-c-new-housing.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url))),regions=read('regions.json'),revision='df9f7d64ef055fa51ee71226381734b749f8b79e';
const map=expand(region(simulate(0)),0,()=>{}),records=collectResidentialSurveyRecords(map,regions,[]).records,library=deriveNewHousingTemplates(map,records),designs=newHousingProfiles.map(p=>designNewHousing(p,library));
const syntheticSource=()=>{const geometry={frame:'world-units',entrance:[1000,1000],stopBox:[900,900,200,200],tileKey:1};return {kind:'development-site',scope:'source-map-development-site-only',id:'road-123',districtId:'fixture-district',cityId:'fixture-city',shardDigest:'fixture-shard',fullFootprintVerified:false,activationEligible:false,geometry,geometryDigest:hash(geometry),pin:{sourceRevision:revision,sourceGeometryVersion:'fixture',manifestDigest:'fixture-manifest'}};};
function isolatedApproval(p){
 const [,,w,h]=p.design.footprint,approvedParcelRect=[900,900,w+100,h+100],candidateFootprintRect=[925,925,w,h],candidateEntrance=[925+p.design.candidateGroundEntranceLocal[0],925+p.design.candidateGroundEntranceLocal[1]],base={proposalDigest:p.proposalDigest,sourceSiteId:p.sourceSiteId,districtId:p.districtId,sourcePin:p.sourcePin,sourceGeometryDigest:p.sourceGeometryDigest,sourceShardDigest:p.sourceShardDigest,rightsRevision:'isolated-candidate-rights',roadRevision:'isolated-candidate-road'};
 return {readParcelApproval:()=>({...base,scope:'candidate-new-residential-parcel-approval-v1',candidateReviewAuthorized:true,authorityVerified:true,existingSourceSitePreserved:true,oldRegisteredAddressesPreserved:true,actualRightsGranted:false,landUseCandidate:p.design.kind==='rural'?'rural-residential':'urban-residential',approvedParcelRect,candidateFootprintRect,candidateEntrance,candidateBuildingId:'xl-cand-fixture-building-001',candidateUnits:p.design.candidateUnitSlots.map((slot,i)=>({slot,candidateUnitId:'xl-cand-fixture-unit-'+i})),candidateIdsDistinctFromRegistered:true,receiptId:'isolated-parcel-review'}),checkRectangle:()=>({strictContainmentVerified:true}),readRoadGeometry:()=>({...base,scope:'candidate-new-residential-road-geometry-v1',candidateFootprintRect,candidateEntrance,existingSourceEntrancePreserved:true,sourceGeometryCoverageComplete:true,connectedPedestrianCandidate:true,vehicleEmergencyCandidateReviewed:true,blockingRects:[],receiptId:'isolated-road-review'})};
}
test('eight new housing source-derived varied programmes, area conserved; no actual address, no owner approval',async()=>{
 assert.deepEqual(Object.keys(library.urban).sort(),['family2','family3','family4','studio']);assert.deepEqual(Object.keys(library.rural).sort(),['compact','family','spacious']);
 for(const d of designs){assert.equal(d.status,'unplaced-template-only',d.profile);assert.equal(d.placement,null);assert.equal(d.mayRegister,false);assert.ok(d.candidateBedPlaces>0);assert.ok(d.floors.every(f=>Math.abs(f.grossM2-f.partitionedM2)<1e-7));assert.equal(d.actualYardM2,null);assert.match(renderNewHousingCandidateSvg(d),/<rect/);
  if(d.kind!=='rural'){assert.equal(d.floors.every(f=>JSON.stringify(f.candidateCore)===JSON.stringify(d.floors[0].candidateCore)),true);assert.ok(d.floors[0].parts.some(p=>p.kind==='candidate-ground-entrance-opening'));}
  const p=prepareNewHousingSiteProposal(syntheticSource(),d,{requestId:'isolated-template'});assert.equal((await reviewNewHousingPlacement(p)).status,'blocked-unplaced');
  const owner=isolatedApproval(p),r=await reviewNewHousingPlacement(p,owner);assert.equal(r.status,'candidate-placement-reviewed-only',r.reason);assert.equal(r.placement.candidateUnits.length,d.candidateHouseholds);assert.equal(r.actualOwnership,null);assert.equal(r.formalWriteAuthorized,false);assert.ok(r.placement.unallocatedParcelM2>0);
  assert.equal(withdrawNewHousingPlacement(p,r,{expectedReviewDigest:r.reviewDigest}).placement,null);
  const stale=await reviewNewHousingPlacement(p,{...owner,readParcelApproval:()=>({...owner.readParcelApproval(),sourceGeometryDigest:'stale'})});assert.equal(stale.status,'blocked-unplaced');
  assert.equal((await reviewNewHousingPlacement(p,{...owner,readParcelApproval:()=>{throw Error('owner offline');}})).reason,'new-housing-owner-read-failed');
  assert.equal((await reviewNewHousingPlacement(p,{...owner,checkRectangle:()=>({strictContainmentVerified:false})})).status,'blocked-unplaced');
  assert.equal((await reviewNewHousingPlacement(p,{...owner,readRoadGeometry:()=>({...owner.readRoadGeometry(),blockingRects:[[0,0,1,1]]})})).status,'blocked-unplaced');
  assert.equal((await reviewNewHousingPlacement(p,{...owner,readParcelApproval:()=>({...owner.readParcelApproval(),candidateBuildingId:'road-123'})})).status,'blocked-unplaced');
 }
 assert.equal(designs.find(d=>d.profile==='multi-generational').candidateHouseholds,1);
 assert.equal(designs.find(d=>d.profile==='midrise-mixed').floors[0].nonResidentialShell,true);
 console.log({unplacedProfiles:designs.map(d=>({profile:d.profile,grossM2:d.grossM2,floors:d.floors.length,householdCandidates:d.candidateHouseholds,bedCandidates:d.candidateBedPlaces})),isolatedSyntheticOwnerPositive:true,formalWrites:0});
});
test('optional exact A original 252 development sites, 296 district classification and strict stop-box geometry',async t=>{
 let A,AM,B;try{[A,AM,B]=await Promise.all([import('./xl-map-02-a-objects.mjs'),import('./xl-map-02-a-manifest.mjs'),import('./xl-map-02-a-boundary.mjs')]);}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'){t.skip('A source branch not composed');return;}throw e;}
 for(const d of designs)for(const f of d.floors){const sum=f.parts.reduce((n,p)=>n+AM.measurePolygon(p.geometry,{unitsPerMetre:24}),0);assert.ok(Math.abs(sum-f.grossM2)<1e-5);}
 const manifest=AM.createMapManifest({regions,boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision}),pin={sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest};
 const resolver=A.createDevelopmentMapObjectResolver({manifest,map,ownerPin:pin}),resolve=id=>resolver.resolveMapObject({world:manifest.world,revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest,id}),locator=B.createCandidateBoundaryLocator(manifest);
 const s=await surveyNewHousingSites(regions,districtSites,resolve,designs);assert.equal(s.districts.length,296);assert.equal(s.sourceSites,252);assert.equal(s.unresolved,0);assert.equal(s.approvedCandidates,0);assert.equal(new Set(s.districts.filter(r=>r.sourceSites).map(r=>r.city)).size,63);
 const sums=s.districts.reduce((a,r)=>{a.sourceSites+=r.sourceSites;a.vacant+=r.vacantSourceDesignations;a.derelict+=r.derelictSourceDesignations;for(const [k,v] of Object.entries(r.fitHintsByProfile))a.hints[k]=(a.hints[k]??0)+v;return a;},{sourceSites:0,vacant:0,derelict:0,hints:{}});
 for(const src of districtSites){const o=resolve(src.id);assert.equal(locator.checkRectangle({rectangle:o.geometry.stopBox,declaredDistricts:[o.districtId]}).strictContainmentVerified,true);const p=prepareNewHousingSiteProposal(o,designs[0],{requestId:'actual-source-unplaced'});assert.equal((await reviewNewHousingPlacement(p)).placement,null);}
 let sourceRoadObservation=null,legacyExpansionRejected=null;
 try{const BA=await import('./xl-map-02-b-access.mjs');sourceRoadObservation={localRoadEdge:0,unknown:0};for(const site of districtSites){const o=resolve(site.id),tile=map.at(...o.geometry.entrance),a=BA.localDoorAccess(map,tile,o.id);sourceRoadObservation[a.status==='local-road-edge'?'localRoadEdge':'unknown']++;}}
 catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;}
 try{const D=await import('./xl-map-02-d-placement-contract.mjs');legacyExpansionRejected=D.pinExpansionRequest({buildingId:'xl-cand-new-home-001',proposedRectWorld:[0,0,300,284]})===null;assert.equal(legacyExpansionRejected,true);}
 catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;}
 const source=resolve(districtSites[0].id),index=await createNewHousingSiteIndex({regions,sourceSites:districtSites,resolveSourceSite:resolve});
 await browserDemo(t,{index,site:source.id,district:source.districtId,ownerReaders:{},expectPlacement:false,label:'actual-A-source-unplaced'});
 console.log({actualSourceSites:sums,districtsWithSource:s.districts.filter(r=>r.sourceSites>0).length,allDistricts:296,allCities:63,actualParcelApproval:0,sourceRoadObservation,legacyExpansionRejected,actualLandAvailability:null});
});
async function browserDemo(t,{index,site,district,ownerReaders,expectPlacement,label,invalidateSource}){
 const {createRequire}=await import('node:module'),require=createRequire(import.meta.url);let chromium;try{({chromium}=require('playwright'));}catch{console.log('browser skipped: playwright missing',label);return;}
 const {existsSync}=await import('node:fs'),executablePath=process.env.CHROMIUM_PATH||chromium.executablePath();if(!existsSync(executablePath)){console.log('browser skipped: executable missing',label);return;}
 const handler=createNewHousingDemoHandler({revision,index,designs,authorize:r=>({allowed:r.headers.get('x-scope')==='candidate',scope:r.headers.get('x-scope')}),ownerReaders,clientSource:readFileSync(new URL('./xl-map-02-c-new-housing-demo-client.mjs',import.meta.url),'utf8'),secret:Buffer.alloc(32,13)});
 const server=createServer(async(req,res)=>{try{let body='';for await(const c of req)body+=c;const r=await handler(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers,...(req.method==='GET'?{}:{body})}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());}catch{res.writeHead(500);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{server.closeAllConnections();server.close(r)}));
 const origin='http://127.0.0.1:'+server.address().port,base='/xl-map-02-c-new-housing';
 const send=(p,b,scope='candidate')=>fetch(origin+base+p,{method:'POST',headers:{'content-type':'application/json','x-scope':scope},body:JSON.stringify({revision,...b})});
 const pub=await (await fetch(origin+base+'/district?revision='+revision+'&district='+district)).json();assert.ok(pub.rows.some(x=>x.id===site));assert.equal(pub.actualLandAvailability,null);
 const plan=await (await send('/plan',{district,site,profile:'midrise-mixed',requestId:'http-test'})).json();assert.equal(plan.placement,null);assert.equal(plan.stopBoxIsCadastralParcel,false);assert.ok(plan.ticket);
 assert.equal((await send('/resume',{ticket:plan.ticket},'other')).status,409);
 const cold=await(await send('/floor',{ticket:plan.ticket,floor:3})).text(),a=JSON.parse(cold),warm=await(await send('/floor',{ticket:plan.ticket,floor:3,ifAssetDigest:a.assetDigest})).text();assert.equal(JSON.parse(warm).notModified,true);assert.ok(warm.length<cold.length);
 const browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});t.after(()=>browser.close());
 for(const viewport of [{width:1100,height:850},{width:390,height:700}]){
  const page=await browser.newPage({viewport,extraHTTPHeaders:{'x-scope':'candidate'}}),errors=[];page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));try{
   const click=async(id,pattern)=>{await page.locator('#'+id).click();await page.waitForFunction(v=>document.querySelector('#status').textContent.includes(v),pattern);};
   await page.goto(origin+base);await page.locator('#district').fill(district);await click('load','原建设点来源');await page.locator('#site').selectOption(site);await page.locator('#profile').selectOption('midrise-mixed');await click('plan','未放置方案');
   await page.locator('#floor').selectOption('3');await click('preview','第3层候选预览');await page.waitForFunction(()=>document.querySelector('#svg').naturalWidth>0);
   await click('review',expectPlacement?'仅候选位置通过隔离审查':'仍未放置');
   if(expectPlacement)await click('withdraw','候选位置已撤回');
   await page.reload();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('未放置方案'));
   assert.equal(await page.locator('#profile').inputValue(),'midrise-mixed');assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   console.log({realBrowser:true,viewport,case:label,sourceSite:site,reviewedCandidatePlacement:expectPlacement,withdrawn:expectPlacement,refreshUnplaced:true,formalWrites:0});
  }finally{await page.close();}
 }
 if(invalidateSource){invalidateSource();assert.equal((await send('/resume',{ticket:plan.ticket})).status,409);}
 console.log({case:label,coldBytes:Buffer.byteLength(cold),conditionalBytes:Buffer.byteLength(warm),cache:handler.metrics()});
}
test('actual Chromium isolated synthetic parcel-owner approval, preview, withdraw, refresh unplaced (not formal land)',async t=>{
 const source=syntheticSource(),index=await createNewHousingSiteIndex({regions:[{tier:'district',id:source.districtId}],sourceSites:[{id:source.id,phase:'vacant'}],resolveSourceSite:id=>id===source.id?source:null});
 let p;const ownerReaders={readParcelApproval:proposal=>{p=proposal;return isolatedApproval(p).readParcelApproval();},checkRectangle:()=>({strictContainmentVerified:true}),readRoadGeometry:()=>isolatedApproval(p).readRoadGeometry()};
 await browserDemo(t,{index,site:source.id,district:source.districtId,ownerReaders,expectPlacement:true,label:'isolated-synthetic-owner-approval',invalidateSource:()=>{source.pin={...source.pin,manifestDigest:'changed-fixture-manifest'};}});
});
