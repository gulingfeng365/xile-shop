import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {column,row} from '../../site/city2d-region.js';
import {manifest,map,base} from './xl-map-02-a-object-delta-fixture.mjs';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createLocalDFiniteCandidateReview} from './xl-map-02-a-local-d-finite-review.mjs';
import {createSpatialComparisonSource} from './xl-map-02-a-spatial-comparison.mjs';
import {createLocalDisclosurePolicyStore} from './xl-map-02-a-local-disclosure.mjs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
const fixture=process.env.XL_MAP_A_D_FINITE_LOCAL_FIXTURE?JSON.parse(process.env.XL_MAP_A_D_FINITE_LOCAL_FIXTURE):null;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),read=p=>fs.readFileSync(p,'utf8');
test('actual two locally restricted D candidates through original A comparison, exact D/B finite source replay and blocked handoff',{skip:!fixture},async t=>{
 const require=createRequire(import.meta.url),{chromium}=require('playwright'),executablePath=process.env.CHROMIUM_PATH??chromium.executablePath();
 if(!fs.existsSync(executablePath)){t.skip('Chromium unavailable');return}
 // Exact safe aggregate/module pins only. Detailed candidate source material
 // is locally supplied, never embedded or uploaded.
 const sourcePin={dOwnerCommit:'9b1c1a8677a1a3deb73ab2b5b8e776030c16427e',localDetailDigest:'8ab139b71a894ee72ea6f3448f1275e7c57e340faa77eabecba0262bd8e23ec7',
  summaryFileDigest:'ba04303b705885d7d988edd8dab9def2b7ce2776f7db3dd71d933472c2c31b25',summaryDigest:'562aef3fef8a974d2c1d87586d9b1390392d7278efb3de46765b4ecb72c50e75',
  originalArchiveDigest:'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772',originalRegistryDigest:'baf6128e58af88093a407b9948e7b3b1cd4a6fa31915c3ab5369bb6b5cc260fa',
  selectedArchiveDigest:'c2449d9522f46ba90b49b90725982c75f669096619eb78c620e4482b0823fa22',selectedRegistryDigest:'077cb995ad09cabde7cf31e45e286b6d7af74e1a22b46dfc760dd05a0fdab007',
  baseObjectSnapshotDigest:base.snapshotDigest,localOnly:true,publicationApproved:false,externalDisclosureApproved:false};
 const localDetailText=read(fixture.details),summaryText=read(fixture.summary),raw=JSON.parse(localDetailText);
 const checkModules=(directory,files)=>{for(const [name,expected] of Object.entries(files)){
   const bytes=fs.readFileSync(path.join(directory,name+'.mjs'));assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),expected)
 }};
 checkModules(fixture.dDirectory,{'xl-map-02-d-expanded-candidate-external-screen':'34d02589548fc90b8e645d9695cd07cb9f9348cd','xl-map-02-d-retail-service-alternative':'a5644ee46aeccc0e7a909da41c2f8d40739bbfbd','xl-map-02-d-placement-contract':'f787315f77f84f353b5376d9c0e04e30d92663da'});
 checkModules(fixture.bDirectory,{'xl-map-02-b-drive-sidewalk-review':'41e3b50e6c89badcfc5bc1031a317b46aee39b52','xl-map-02-b-component-margin-review':'93b474270efb18ff0436e233bfed415a013a8f0c','xl-map-02-b-physical-review':'72cdea6b037a6aef33a615bd76eae51ca2b3aa46'});
 const load=(dir,name)=>import(pathToFileURL(path.join(dir,name+'.mjs')).href);
 const [{verifyExpandedCandidateExternalSummary},{createRetailServiceAlternativeReader},{deriveExpansionPlacement},{screenOriginalComponentDrivePedestrianGround},{screenOriginalComponentBusHull}]=await Promise.all([
  load(fixture.dDirectory,'xl-map-02-d-expanded-candidate-external-screen'),load(fixture.dDirectory,'xl-map-02-d-retail-service-alternative'),load(fixture.dDirectory,'xl-map-02-d-placement-contract'),
  load(fixture.bDirectory,'xl-map-02-b-drive-sidewalk-review'),load(fixture.bDirectory,'xl-map-02-b-component-margin-review')]);
 const oldManifestDigest='23d63b67b40a0ab95f45c2df17ceee12ca4e710081398ab26e85f42e20aa5086',oldManifestJson=read(path.join(fixture.oldDArchive,'manifest.json'));
 const dReader=createRetailServiceAlternativeReader({manifestJson:oldManifestJson,manifestDigest:oldManifestDigest,readArchive:id=>read(path.join(fixture.oldDArchive,id+'.json'))});
 const ownerPins={a:'4a09f265a324589a77adf8360192852997dd70cb',bGround:'5489097a65cf08350af06638f710b391b4428d3b',bHull:'cfa603f4f37878c37ddefbf2bd7a68be81ccebc9'};
 const alternativeDigests={retail:'ae98703a14b0fb52ded247a48e87d3f3e726df6c5766f1e9f6711b182ce9bae7',civic:'cd633cad91949c5a38d0ef865e5ea81b77cbb77c395fcea08f1fceae3411e224',freight:'6521eea6a59ca7097dc52fca1ceda89bc0523dced7695f3eb27a3fd9029d3b5d'};
 const original=openPublicRegistryArchive({directory:fixture.originalArchive,expectedArchiveDigest:sourcePin.originalArchiveDigest}),
  selected=openPublicRegistryArchive({directory:fixture.selectedArchive,expectedArchiveDigest:sourcePin.selectedArchiveDigest});
 const verifyDOriginalRequest=(d,{tile})=>{
  const q=d.request,c=dReader.readCandidate({districtId:d.districtId,id:q.buildingId,candidateDigest:d.candidateDigest});
  if(!c||c.placement!==null||c.actualLandRights!==null||c.actualCustomerAccess!==null||c.activationEligible!==false||c.sourceTileKey!==tile.key||
     !same(c.sourceOriginalFootprintRectWorld,q.originalRectWorld)||!same(c.sourceOriginalMarkerWorld,q.originalMarkerWorld))return false;
  const record={id:q.buildingId,district:q.districtId,i:column(tile.x+300),j:row(tile.y+200),tileKey:tile.key,originalFacing:q.face,originalDoorWorld:q.originalMarkerWorld,footprintRectWorld:q.originalRectWorld};
  return same(deriveExpansionPlacement(map,record,c.plan,{mapRevision:manifest.sourceRevision,rightsRevision:'owner-rights-unavailable',roadRevision:ownerPins.bGround}),q)&&hash(c.plan.unplacedAlternative.levelPlans)===q.candidateFloorDigest;
 };
 const replayOriginalBFiniteObservation=q=>({ground:screenOriginalComponentDrivePedestrianGround(map,{originalRect:q.originalRectWorld,originalMarker:q.originalMarkerWorld,components:[q.proposedRectWorld],maxSamples:20000}),
  hull:screenOriginalComponentBusHull(map,{buildingId:q.buildingId,originalRect:q.originalRectWorld,originalMarker:q.originalMarkerWorld,components:[q.proposedRectWorld]})});
 const args={manifest,map,originalRegistry:original,selectedRegistry:selected,sourcePin,localDetailText,summaryText,
  verifyDOriginalSummary:(r,d)=>verifyExpandedCandidateExternalSummary(r,d,{oldManifestDigest,alternativeDigests,aBoundaryManifestDigest:manifest.manifestDigest,ownerPins}),
  verifyDOriginalRequest,replayOriginalBFiniteObservation};
 assert.throws(()=>createLocalDFiniteCandidateReview({...args,localDetailText:localDetailText+' '}),/source and A archive pins/);
 assert.throws(()=>createLocalDFiniteCandidateReview({...args,verifyDOriginalRequest:()=>false}),/original D door/);
 assert.throws(()=>createLocalDFiniteCandidateReview({...args,replayOriginalBFiniteObservation:()=>({})}),/finite B observation/);
 const provider=createLocalDFiniteCandidateReview(args);assert.equal(provider.receipt.reviewedFiniteCandidates,2);assert.equal(provider.receipt.groundSamples,1316);assert.equal(provider.receipt.validHullPoses,5646);
 assert.equal(provider.receipt.blockedOwnerAlternatives,5347);assert.equal(provider.receipt.mayStagePhysical,false);assert.equal(provider.receipt.independentCurrentBOwnerReview,'pending-not-verified');
 const reg=new Map([['local-current',selected],['historical',original]]),readMap=createMapManifestReader(manifest),mapHttp=createShadowMapHttpHandler(manifest,{authorize:()=>true}),
  registryHandlers=new Map([...reg].map(([k,r])=>[k,createPublicRegistryHttpHandler(r,{authorize:()=>true})]));
 let allowed=true;
 const comparison=createSpatialComparisonSource({readMapManifest:readMap.readMapManifest,readMapShard:readMap.readMapShard,readPublicRegistry:s=>reg.get(s.version),authorize:()=>allowed,
  listOwnerCandidates:provider.listOwnerCandidates,readOwnerCandidate:provider.readOwnerCandidate,verifyOwnerCandidate:provider.verifyOwnerCandidate,readOwnerFiniteReview:provider.readOwnerFiniteReview,verifyOwnerFiniteReview:provider.verifyOwnerFiniteReview});
 const policies=createLocalDisclosurePolicyStore({directory:fixture.policyDirectory}),readPolicy=({archiveDigest,registryPin})=>{
   if(archiveDigest!==sourcePin.selectedArchiveDigest)return null;
   const expectedPolicyDigest='30d01362a9ad05b57685a731d4d2d37f992ce365e93013c68ae122a82bae7804',fileDigest='5999ed062dd18cdcf80c73d0896d96ad3c31117bd409bc74e68d26b87af818fb';
   return {expectedPolicyDigest,policy:policies.read({fileDigest,expectedPolicyDigest,archiveDigest,registryPin})};
 };
 const ctrl=createCandidateConsole({currentVersion:'local-current',versions:[
  {key:'local-current',pin:selected.pin(),baseSnapshotDigest:base.snapshotDigest,registryArchiveDigest:sourcePin.selectedArchiveDigest},
  {key:'historical',pin:original.pin(),baseSnapshotDigest:base.snapshotDigest,registryArchiveDigest:sourcePin.originalArchiveDigest}],
  call:(k,q)=>(q.path.startsWith('/shadow-map/')?mapHttp:registryHandlers.get(k))(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),
  readMapHttp:(_,request)=>mapHttp(request),readLayerSourcePin:({version,registryArchiveDigest})=>({archiveDigest:registryArchiveDigest,registryPin:reg.get(version).pin(),baseObjectSnapshotDigest:base.snapshotDigest}),
  readArchiveDisclosurePolicy:readPolicy,authorizeOwner:()=>allowed,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>{throw Error('no physical stage')},spatialComparison:comparison});
 // An unauthorized or old source scope cannot disclose this local review.
 await ctrl.command({action:'selectVersion',key:'historical'});await ctrl.command({action:'selectDistrict',districtId:raw.details[0].districtId});assert.equal((await ctrl.command({action:'spatialOwnerList'})).links.length,0);
 await ctrl.command({action:'selectVersion',key:'local-current'});await ctrl.command({action:'selectDistrict',districtId:raw.details[0].districtId});
 allowed=false;await assert.rejects(ctrl.command({action:'spatialOwnerList'}),/permission/);allowed=true;
 const web=await startCandidateConsoleWeb({controller:ctrl,authorize:()=>true});let browser;
 try{
  browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const context=await browser.newContext({viewport:{width:390,height:850},isMobile:true,hasTouch:true}),page=await context.newPage();await page.goto(web.origin);await page.locator('#token').fill(web.token);
  const done=async id=>{await page.locator('#'+id).tap();await page.waitForFunction(id=>['完成：'+id,'拒绝 / 未完成：'].some(x=>document.querySelector('#status').textContent.startsWith(x)),id);assert.equal(await page.locator('#status').textContent(),'完成：'+id)};
  await done('connect');await done('disclosurePreflight');const preflight=JSON.parse(await page.locator('#disclosureView').textContent());assert.equal(preflight.externalDisclosureEligible,false);assert.equal(preflight.policy.localOnly,true);
  for(const d of raw.details){
   await page.locator('#districtFilter').fill(d.districtId);await page.locator('#district').selectOption(d.districtId);await done('districtSelect');await done('overlayOwnerList');
   await page.locator('#overlayOwnerId').selectOption('D-expanded:'+d.candidateDigest);await done('overlayOwner');
   const v=JSON.parse(await page.locator('#overlayDetail').textContent()),f=v.finiteUnplacedReview;
   assert.equal(v.placement,'unplaced-alternative');assert.ok(v.originalDoor.originalPreserved);assert.equal(v.actualRights,null);assert.equal(v.actualCapacity,null);assert.equal(v.candidateTopologyVerified,false);
   assert.equal(f.status,'blocked-finite-observation-not-clearance');assert.equal(f.handoffStatus,'blocked-unplaced-no-stage');assert.equal(f.independentCurrentBOwnerReview,'pending-not-verified');
   assert.equal(f.actualRoadClearance,null);assert.equal(f.actualFireEgressVerified,null);assert.equal(f.stageId,null);assert.equal(f.mayStagePhysical,false);
   assert.equal(f.groundSamples,d.bGround.sourceSampleCount);assert.equal(f.validHullPoses,d.bHull.validOriginalPoseCount);
   assert.equal(await page.locator('#overlayGraph .overlay-original').count(),1);assert.equal(await page.locator('#overlayGraph .overlay-candidate').count(),1);
   assert.match(await page.locator('#overlayMeta').textContent(),/有限未观察冲突≠实际通行；当前B独立审查待核；未安放 \/ 未暂存/);
   await done('overlayBase');await done('overlayCandidate');await done('overlayBoth');await done('overlayWithdraw');assert.equal(await page.locator('#overlayGraph').locator('g').count(),0);
   await done('listCandidates');assert.equal(await page.locator('#candidate option').count(),0);
  }
  await page.locator('#version').selectOption('historical');await done('versionSelect');assert.equal(await page.locator('#overlayDetail').textContent(),'');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await context.close();
 }finally{await browser?.close();await web.close()}
 console.log(JSON.stringify(provider.receipt));
});
