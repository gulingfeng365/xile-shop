// Actual B21 original source line/station walking + A exact public archive,
// Chromium same G panel; original role/position/business intent explicitly
// synthetic isolated owner fixture. No live transport, ticket or payment.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {choiceBRouteAuthority as W,projectBPositionFromOriginalScene} from './xl-choice-01-b-route.mjs';
import {choiceIntercityAuthority as A,createBIntercitySourceReader,applyBIntercitySourceChoice,projectBIntercitySourceCoverage} from './xl-choice-01-b-intercity.mjs';
import {choiceReadAuthority as C,createChoiceReader} from './xl-choice-01-core.mjs';
import {createChoicePreview} from './xl-choice-01-preview-server.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const ADir=process.env.XL_MAP_A_DIRECTORY,BDir=process.env.XL_MAP_B_DIRECTORY,archiveDirectory=process.env.XL_MAP_A_ARCHIVE_DIRECTORY,expectedArchiveDigest=process.env.XL_MAP_A_ARCHIVE_DIGEST;
if(!ADir||!BDir||!archiveDirectory||!expectedArchiveDigest)throw Error('Exact A/B candidate source and A full archive required');
const load=(root,file)=>import(pathToFileURL(path.resolve(root,file)).href);
const [AM,AF,AA,BA,BW,BR,BT,BI]=await Promise.all([
 load(ADir,'xl-map-02-a-manifest.mjs'),load(ADir,'xl-map-02-a-object-delta-fixture.mjs'),load(ADir,'xl-map-02-a-registry-archive.mjs'),
 load(BDir,'xl-map-02-b-access.mjs'),load(BDir,'xl-map-02-b-commute-walking.mjs'),load(BDir,'xl-map-02-b-admin-road.mjs'),load(BDir,'xl-map-02-b-transit-dependencies.mjs'),load(BDir,'xl-map-02-b-intercity-station-choices.mjs')]);
const world=BA.createAccessMap(),manifest=AF.manifest,index=AM.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest});
const registry=AA.openPublicRegistryArchive({directory:archiveDirectory,expectedArchiveDigest,maxCachedBlobs:8,maxCachedBytes:4*1024*1024}),registryPin=registry.pin(),baseDigest=AF.base.snapshotDigest;
const transit=BT.buildTransitDependencies(world,{boundaries:JSON.parse(readFileSync(new URL('../../design/world/administrative-boundaries.geojson',import.meta.url))),seams:manifest.seams,index,roadEvidence:BR.surveyAdministrativeRoads(world,manifest.seams)});
const pins={index,registry,registryPin,transit,expectedBaseDigest:baseDigest,readCurrentPins:()=>({index,registryPin,transit,baseDigest})};
const local=BW.createCommuteWalkingProof(world,{...pins,seams:manifest.seams}),service=BI.createIntercityStationChoices(world,{...pins,localService:local});
const originId='road-566713310',destinationId='road-263042600',lineId=JSON.stringify(['大巴','城际 T0073',['云岭市','晨港市']]);
const q=service.query(originId,destinationId,lineId,0,1),p=q&&service.prove(q);assert.equal(p?.status,'original-station-walks-and-line-source-review-only');
const origin=p.from,destination=p.to;assert.equal(p.path,null);assert.equal(p.completeJourneyPath,null);assert.equal(p.sourceTransitTraversabilityVerified,false);
assert.equal(p.sourceStations.origin.id,'stop141678328');assert.equal(p.sourceStations.destination.id,'stop65760650');assert(Math.abs(p.localWalkingMetres-65.9714)<.001);
const coverage=await projectBIntercitySourceCoverage({transit,registryPin,sourcePin:index.pin},A);assert(coverage.ok);assert.equal(coverage.sourceLineCount,199);assert.equal(coverage.knownSourcePathCount,193);assert.equal(coverage.unknownSourcePathCount,6);assert.equal(coverage.twoEndSourceVerifiedCount,null);
const missing=transit.lines.find(l=>!l.pathDigest);assert(missing);assert.equal(service.query(originId,destinationId,missing.lineId,0,1),null);
const ctx={epochId:'explicit-intercity-fixture',worldVersion:7,worldMs:3600000,actorScope:'isolated-original-role',regionId:destination.districtId};
const scope=()=>({...ctx}),validScope=s=>s?.epochId===ctx.epochId&&s.actorScope===ctx.actorScope&&s.regionId===ctx.regionId&&s.worldMs===ctx.worldMs&&s.worldVersion===ctx.worldVersion;
let privateReads=0;
const evidenceReader=createBIntercitySourceReader({service,
 readCurrentOriginalPosition:async({scope,originId:asked})=>projectBPositionFromOriginalScene({scope,actor:{authorized:validScope(scope)&&asked===origin.id,scope,id:'synthetic-role',cid:'synthetic-cid',generation:1},
  scene:{source:'authoritative-scene',id:'synthetic-role',cid:'synthetic-cid',generation:1,epochId:scope.epochId,worldVersion:scope.worldVersion,sampleWorldMs:scope.worldMs,sceneRevision:1,room:'street',position:origin.point},
  footing:{authorityVerified:true,scope,id:'synthetic-role',cid:'synthetic-cid',generation:1,sceneRevision:1,mode:'walk',vehicle:false,outdoorGroundVerified:true,position:origin.point},
  entrance:{authorityVerified:true,...origin}},W),
 readCurrentOriginalDestination:async({scope,optionId,optionVersion,destinationId:asked})=>({authorityVerified:validScope(scope)&&asked===destination.id,scope,...destination,optionId,optionVersion}),
 readCurrentMapPins:async({scope,districtIds})=>{
  const shards=districtIds.map(id=>index.shards.find(s=>s.districtId===id)),seams=new Map();
  for(const s of shards)for(const dep of s.seamDependencies??[])seams.set(dep.seamId,dep);
  return {authorityVerified:validScope(scope),scope,candidateBaseDigest:baseDigest,registryDigest:registryPin.registryDigest,sourcePin:index.pin,
   shardPins:shards.map(s=>({districtId:s.districtId,shardDigest:s.digest})),districtPagePins:districtIds.map(id=>{const p=registry.readDistrictPin({...registryPin,districtId:id});return {districtId:id,districtDigest:p.districtDigest}}),
   seamPins:[...seams.values()].map(x=>({seamId:x.seamId,revision:x.revision}))};
 }},A);
const base={id:'intercity-source-T0073',version:'fixture-v1',scope:scope(),source:'isolated-original-intercity-intent',label:'合成出行意图 · 原线路 城际 T0073',availability:'available',updatedAt:ctx.worldMs,expiresAt:ctx.worldMs+60000,metrics:{totalCost:null,durationMs:null}};
const evidence=await evidenceReader.readIntercitySource({scope:scope(),optionId:base.id,optionVersion:base.version,originId,destinationId,lineId,fromStopIndex:0,toStopIndex:1},A);
assert(evidence.ok,JSON.stringify(evidence));assert(Math.abs(evidence.stationAccessMetres-p.localWalkingMetres)<1e-6);assert.equal(evidence.completeJourneyPath,null);
const absent=await evidenceReader.readIntercitySource({scope:scope(),optionId:'missing-original-source',optionVersion:base.version,originId,destinationId,lineId:missing.lineId,fromStopIndex:0,toStopIndex:1},A);
assert(!absent.ok);assert.equal(absent.stationAccessMetres,null);
const option=applyBIntercitySourceChoice({option:base,evidence},A);
const reader=createChoiceReader({readSnapshot:async({scope,query})=>{privateReads++;return {authorized:validScope(scope),scope,query,version:'fixture-v1',complete:true,options:[option]}},
 readCurrentOption:async()=>{throw Error('source-only candidate never requests original business confirmation')}},C);
const fixture=createChoicePreview({focusedReader:async(path,q,signal)=>{
 if(path==='/api/focus-intercity-coverage')return coverage;
 if(path==='/api/focus-intercity-scope')return q.domain==='transport'?scope():null;
 if(!validScope(q.scope)||q.domain!=='transport'||q.query!=='fixture-intercity')return {ok:false,authorizesWrite:false};
 if(path==='/api/focus-intercity-search')return reader.search({...q,signal},C);
 if(path==='/api/focus-intercity-validate')return reader.validateSelection(q,C);
 return {ok:false,authorizesWrite:false};
}});
await new Promise(r=>fixture.server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+fixture.server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN??chromium.executablePath(),headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true}),requests=[],errors=[];
 page.on('request',r=>requests.push([r.method(),r.url()]));page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url+'/');await page.getByRole('region',{name:'检索结果'}).getByRole('article').first().waitFor();
 await page.evaluate(async()=>{const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);
  const {mountChoicePanel}=await import('/xl-choice-01-panel.mjs'),read=async(path,q,opts={})=>{const r=await fetch(path+'?q='+encodeURIComponent(JSON.stringify(q)),{signal:opts.signal,cache:'no-store'});if(!r.ok)throw Error('read');return r.json()};
  mountChoicePanel(root,{storageKey:'isolated-intercity-source',initialQueries:{transport:'fixture-intercity'},api:{readIntercityCoverage:()=>read('/api/focus-intercity-coverage',{}),readScope:(domain,opts)=>read('/api/focus-intercity-scope',{domain},opts),searchOptions:(q,opts)=>read('/api/focus-intercity-search',q,opts),validateSelection:q=>read('/api/focus-intercity-validate',q)}});
 });
 await page.getByRole('button',{name:'出行',exact:true}).click();
 const summary=page.getByRole('region',{name:'原跨城来源覆盖'});await summary.getByRole('button',{name:'查看原客运线路来源覆盖'}).click();
 await summary.getByText('原客运线路来源 199 条，源路径已知 193，源路径缺失 6。').waitFor();assert.match(await summary.innerText(),/完整审阅未提供，不代表0/);assert.match(await summary.innerText(),new RegExp(missing.name.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')));
 const results=page.getByRole('region',{name:'检索结果'}),cards=results.getByRole('article'),search=()=>page.getByRole('button',{name:'检索当前范围'}).click();
 await page.locator('#choice-route-filter').selectOption('current-verified');await search();await results.getByText('没有同时已核当前路线及原业务的候选。',{exact:false}).waitFor();assert.equal(await cards.count(),0);
 await page.locator('#choice-route-filter').selectOption('station-access-only');await page.locator('#choice-sort').selectOption('stationAccessMetres');await search();await cards.first().waitFor();
 assert.match(await cards.first().innerText(),/仅原两端站点步行，不代表乘车或全程/);assert.match(await cards.first().innerText(),/原站标记（非原乘车站台）/);assert.match(await cards.first().innerText(),/65\.97/);assert.match(await cards.first().innerText(),/实际运营、票价、座位、车次、乘车、ETA及到场均未知/);assert.match(await results.innerText(),/本范围最低总价：未知/);
 await cards.first().getByRole('button',{name:'选择',exact:true}).click();assert(await page.getByRole('button',{name:'重新核验价格与资格'}).isDisabled());assert(await page.getByRole('button',{name:'确认并交给原业务入口'}).isDisabled());
 const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.equal(layout.width,layout.scroll);assert(requests.every(x=>x[0]==='GET'));assert.deepEqual(errors,[]);
 console.log(JSON.stringify({browser:browser.version(),viewport:{width:390,height:844},registryDigest:registryPin.registryDigest,lineId,originId,destinationId,fromStation:p.sourceStations.origin.id,toStation:p.sourceStations.destination.id,originWalk:p.originWalk.distanceMetres,destinationWalk:p.destinationWalk.distanceMetres,totalStationAccess:p.localWalkingMetres,proofDigest:p.proofDigest,actualCompleteJourney:p.completeJourneyPath,originalSourcePaths:coverage.knownSourcePathCount,missingPaths:coverage.unknownSourcePathCount,missingExactLine:missing.lineId,privateReads,traffic:requests.length,layout,verified:'real station marker access, current-only no route, station-access view only, complete source path or booking never inferred'}));
}finally{await browser?.close();await new Promise(r=>fixture.server.close(r))}
