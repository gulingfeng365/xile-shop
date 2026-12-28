// Real original B/A static source proof and actual Chromium over same G UI.
// Current role/position/business availability and optional dynamic proof are
// EXPLICIT isolated synthetic owner fixtures; not actual movement or service.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {territories} from '../../site/city2d-territories.js';
import {choiceBRouteAuthority as B,createBChoiceRouteReader,applyBRouteChoice,projectBPositionFromOriginalScene} from './xl-choice-01-b-route.mjs';
import {choiceDirectoryAuthority as D,originalRegionChildren} from './xl-choice-01-public-directory.mjs';
import {choiceReadAuthority as C,createChoiceReader} from './xl-choice-01-core.mjs';
import {createChoicePreview} from './xl-choice-01-preview-server.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const ADir=process.env.XL_MAP_A_DIRECTORY,BDir=process.env.XL_MAP_B_DIRECTORY,archiveDirectory=process.env.XL_MAP_A_ARCHIVE_DIRECTORY,expectedArchiveDigest=process.env.XL_MAP_A_ARCHIVE_DIGEST;
if(!ADir||!BDir||!archiveDirectory||!expectedArchiveDigest)throw Error('Exact A/B candidate combined source and A full archive required');
const load=(root,file)=>import(pathToFileURL(path.resolve(root,file)).href);
const [AM,AF,AA,BA,BW,BR,BG,BC]=await Promise.all([
 load(ADir,'xl-map-02-a-manifest.mjs'),load(ADir,'xl-map-02-a-object-delta-fixture.mjs'),load(ADir,'xl-map-02-a-registry-archive.mjs'),
 load(BDir,'xl-map-02-b-access.mjs'),load(BDir,'xl-map-02-b-commute-walking.mjs'),load(BDir,'xl-map-02-b-admin-road.mjs'),load(BDir,'xl-map-02-b-cross-graph.mjs'),load(BDir,'xl-map-02-b-cross-district-commute.mjs')]);
const world=BA.createAccessMap(),manifest=AF.manifest,index=AM.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest});
const registry=AA.openPublicRegistryArchive({directory:archiveDirectory,expectedArchiveDigest,maxCachedBlobs:8,maxCachedBytes:4*1024*1024}),registryPin=registry.pin(),baseDigest=AF.base.snapshotDigest;
const pins={index,registry,registryPin,expectedBaseDigest:baseDigest,readCurrentPins:()=>({index,registryPin,baseDigest})};
const local=BW.createCommuteWalkingProof(world,{...pins,seams:manifest.seams});
const originId='road-620478026',goodId='road-620478024',qGood=local.query(originId,goodId),localProof=qGood&&local.prove(qGood);
assert.equal(localProof?.status,'static-original-commute-candidate');const origin=localProof.from,good=localProof.to;
assert.equal(origin.id,originId);assert.equal(good.id,goodId);assert.equal(origin.districtId,good.districtId);
const roads=BR.surveyAdministrativeRoads(world,manifest.seams),graph=BG.createCrossDistrictGraph(roads,index),cross=BC.createCrossDistrictCommuteProof(world,{...pins,graph,localService:local});
// B's original owner independently checked the exact current-origin
// neighborhood and found NO second readable local D destination. Do not
// substitute another home, invented local target or an inferred distance.
const edgeId=process.env.XL_MAP_B_CROSS_EDGE_ID??JSON.stringify([JSON.stringify(['YD-BC-01-D01','YD-BC-01-D04']),0]);
const crossId=process.env.XL_MAP_B_CROSS_DESTINATION_ID??'road-599901168';
const crossEndpointQuery=local.query(originId,crossId),crossTarget=crossEndpointQuery&&local.sourceEndpoint(crossEndpointQuery.to,'destination');
assert(crossTarget&&crossTarget.districtId!==origin.districtId,'actual original cross target required');
const crossQuery=cross.query(originId,crossTarget.id,edgeId),crossProof=crossQuery&&cross.prove(crossQuery);assert(crossQuery);assert.equal(crossProof.path,null);
const chain=cross.readBoundaryChain(local.query(originId,crossTarget.id));assert.equal(chain.path,null);assert.equal(chain.status,'source-boundary-edge-chain-only');assert(chain.missingConnectors.length>0);
console.log(JSON.stringify({sourcePins:{registryDigest:registryPin.registryDigest,originId,originDistrict:origin.districtId,goodId,goodStaticMetres:localProof.distanceMetres,secondExactLocalPositive:null,crossId:crossTarget.id,crossDistrict:crossTarget.districtId,edgeId,crossReason:crossProof.reason,missingConnectors:chain.missingConnectors.length}}));
const scope=regionId=>({epochId:'explicit-route-fixture',worldVersion:7,worldMs:3600000,regionId,actorScope:'isolated-original-position-role'}),areas=[origin.districtId,crossTarget.districtId],targets=new Map([[good.id,good],[crossTarget.id,crossTarget]]);
let dynamic=false,version=1,privateReads=0,detailReads=0;
const validScope=s=>s?.actorScope===scope(s.regionId).actorScope&&areas.includes(s.regionId)&&s.worldVersion===7&&s.worldMs===3600000&&s.epochId==='explicit-route-fixture';
const route=createBChoiceRouteReader({localService:local,crossService:cross,
 readCurrentOriginalPosition:async({scope,originId:asked})=>projectBPositionFromOriginalScene({scope,actor:{authorized:validScope(scope)&&asked===origin.id,scope,id:'synthetic-role',cid:'synthetic-cid',generation:1},
  scene:{source:'authoritative-scene',id:'synthetic-role',cid:'synthetic-cid',generation:1,epochId:scope.epochId,worldVersion:scope.worldVersion,sampleWorldMs:scope.worldMs,sceneRevision:1,room:'street',position:origin.point},
  footing:{authorityVerified:true,scope,id:'synthetic-role',cid:'synthetic-cid',generation:1,sceneRevision:1,mode:'walk',vehicle:false,outdoorGroundVerified:true,position:origin.point},
  entrance:{authorityVerified:true,...origin}},B),
 readCurrentOriginalDestination:async({scope,optionId,optionVersion,destinationId})=>({authorityVerified:validScope(scope)&&optionId===destinationId&&optionVersion==='fixture-'+version&&targets.get(destinationId)?.districtId===scope.regionId,scope,...targets.get(destinationId),optionId,optionVersion}),
 readCurrentMapPins:async({scope,districtIds})=>({authorityVerified:validScope(scope),scope,candidateBaseDigest:baseDigest,registryDigest:registryPin.registryDigest,sourcePin:index.pin,
  shardPins:districtIds.map(id=>({districtId:id,shardDigest:index.shards.find(s=>s.districtId===id).digest})),districtPagePins:districtIds.map(id=>{const p=registry.readDistrictPin({...registryPin,districtId:id});return {districtId:id,districtDigest:p.districtDigest}})}),
 readCurrentDynamicWalkingRoute:async p=>dynamic&&p.destinationId===good.id?{...p,authorityVerified:true,currentTraversalVerified:true,dynamicSignalCompliance:true,routeMetres:localProof.distanceMetres,estimatedDurationMs:15000}:null},B);
async function option(s,target){
 const base={id:target.id,version:'fixture-'+version,scope:s,source:'isolated-original-walking-intent',label:'合成出行意图 · 原门 '+target.id,availability:'available',updatedAt:s.worldMs,expiresAt:s.worldMs+60000,metrics:{totalCost:null,durationMs:null}};
 const r=await route.readRoute({scope:s,domain:'transport',optionId:base.id,optionVersion:base.version,originId:origin.id,destinationId:target.id,edgeId:target.districtId===origin.districtId?null:edgeId},B);
 return applyBRouteChoice({domain:'transport',option:base,route:r},B);
}
const reader=createChoiceReader({readSnapshot:async({scope,query})=>{
 privateReads++;const rows=[...targets.values()].filter(t=>t.districtId===scope.regionId);return {authorized:validScope(scope),scope,query,complete:true,version:'fixture-'+version,options:await Promise.all(rows.map(t=>option(scope,t)))};
},readCurrentOption:async({scope,id})=>{detailReads++;const t=targets.get(id);return {authorized:validScope(scope)&&t?.districtId===scope.regionId,option:t?await option(scope,t):null}}},C);
const fixture=createChoicePreview({focusedReader:async(p,q,signal)=>{
 if(p==='/api/focus-b-regions')return originalRegionChildren(q.parentId,D);
 if(p==='/api/focus-b-scope')return q.domain==='transport'&&(q.regionId==null||areas.includes(q.regionId))?scope(q.regionId??origin.districtId):null;
 if(!validScope(q.scope)||q.domain!=='transport'||q.query!=='fixture-walk')return {ok:false,authorizesWrite:false};
 if(p==='/api/focus-b-search')return reader.search({...q,signal},C);
 if(p==='/api/focus-b-validate')return reader.validateSelection(q,C);
 return {ok:false,authorizesWrite:false};
}});
await new Promise(r=>fixture.server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+fixture.server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN??chromium.executablePath(),headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true}),traffic=[],errors=[];
 page.on('request',r=>traffic.push([r.method(),r.url()]));page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url+'/');await page.getByRole('region',{name:'检索结果'}).getByRole('article').first().waitFor();
 await page.evaluate(()=>{
  const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);
  return import('/xl-choice-01-panel.mjs').then(({mountChoicePanel})=>{
   const read=async(path,q,opts={})=>{const r=await fetch(path+'?q='+encodeURIComponent(JSON.stringify(q)),{signal:opts.signal,cache:'no-store'});if(!r.ok)throw Error('read');return r.json()};
   mountChoicePanel(root,{storageKey:'isolated-route-browser',initialQueries:{transport:'fixture-walk'},api:{
    readRegions:parentId=>read('/api/focus-b-regions',{parentId}),readScope:(domain,opts)=>read('/api/focus-b-scope',{domain,regionId:opts?.regionId},opts),
    searchOptions:(q,opts)=>read('/api/focus-b-search',q,opts),validateSelection:q=>read('/api/focus-b-validate',q)}});
  })
 });
 await page.getByRole('button',{name:'出行',exact:true}).click();
 const area=page.getByRole('region',{name:'原公开行政范围选择'}),results=page.getByRole('region',{name:'检索结果'}),cards=results.getByRole('article');
 const choose=async id=>{const d=territories.find(x=>x.id===id),c=territories.find(x=>x.id===d.parentId),s=territories.find(x=>x.id===c.parentId);
  await area.getByRole('button',{name:'选择全国行政区'}).click();await area.getByRole('button',{name:s.name,exact:true}).click();await area.getByRole('button',{name:c.name,exact:true}).click();await area.getByRole('button',{name:d.name,exact:true}).click()};
 const search=()=>page.getByRole('button',{name:'检索当前范围'}).click();
 await choose(origin.districtId);await page.locator('#choice-sort').selectOption('staticRouteMetres');
 await page.locator('#choice-route-filter').selectOption('current-verified');await search();await results.getByText('没有同时已核当前路线及原业务的候选。',{exact:false}).waitFor();assert.equal(await cards.count(),0);
 await page.locator('#choice-route-filter').selectOption('static-only');await search();await cards.first().waitFor();assert.equal(await cards.count(),1);
 assert.match(await cards.first().innerText(),new RegExp(goodId));assert.match(await cards.first().innerText(),/仅原静态完整路径，实际通行未知/);
 assert.match(await results.innerText(),/本范围最低总价：未知/);
 await cards.first().getByRole('button',{name:'选择',exact:true}).click();assert(await page.getByRole('button',{name:'重新核验价格与资格'}).isDisabled());
 // Independent CURRENT DYNAMIC OWNER is a clearly synthetic test proof.
 // Real B static route remains identical; ETA is not actual travel or arrival.
 dynamic=true;version++;await page.locator('#choice-route-filter').selectOption('current-verified');await search();await cards.first().getByText('路线证据：原当前动态通行已核，未实际到场').waitFor();await cards.first().getByRole('button',{name:'选择',exact:true}).click();
 await page.getByRole('button',{name:'重新核验价格与资格'}).click();await page.getByText('已重新核验；本预览不提供交易或申请').waitFor();assert.equal(detailReads,1);assert(await page.getByRole('button',{name:'确认并交给原业务入口'}).isDisabled());
 await choose(crossTarget.districtId);await search();await results.getByText('没有同时已核当前路线及原业务的候选。',{exact:false}).waitFor();assert.equal(await cards.count(),0);
 await page.locator('#choice-route-filter').selectOption('unverified');await search();await cards.first().waitFor();assert.match(await cards.first().innerText(),new RegExp(crossTarget.id));assert.match(await cards.first().innerText(),/跨区原完整连接未核/);assert.match(await cards.first().innerText(),/原静态路径（米，非当前通行）\s+未知/);
 assert.match(await results.innerText(),/本范围最低总价：未知/);await cards.first().getByRole('button',{name:'选择',exact:true}).click();assert(await page.getByRole('button',{name:'重新核验价格与资格'}).isDisabled());
 const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.equal(layout.width,layout.scroll);assert(traffic.every(x=>x[0]==='GET'));assert.deepEqual(errors,[]);
 console.log(JSON.stringify({browser:browser.version(),viewport:{width:390,height:844},actualStaticRouteMetres:localProof.distanceMetres,actualCrossPath:null,estimatedDurationMsSynthetic:15000,privateReads,detailReads,traffic:traffic.length,layout,verified:'same exact original home and two actual original targets local static/cross unknown; no second verified local target; synthetic current dynamic proof read-only original exact recheck; explicit current-only empty feedback; static-only visible; synthetic current-only confirmed read; adjacent current-only empty and explicit unknown view; no writes'}));
}finally{await browser?.close();await new Promise(r=>fixture.server.close(r))}
