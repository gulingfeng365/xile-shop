// Actual B22 same original-home graph and Chromium; no actual dynamic or business evidence.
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
const [AM,AF,AA,BA,BW,BR,BG,BC,BM]=await Promise.all([
 load(ADir,'xl-map-02-a-manifest.mjs'),load(ADir,'xl-map-02-a-object-delta-fixture.mjs'),load(ADir,'xl-map-02-a-registry-archive.mjs'),
 load(BDir,'xl-map-02-b-access.mjs'),load(BDir,'xl-map-02-b-commute-walking.mjs'),load(BDir,'xl-map-02-b-route-graph.mjs'),load(BDir,'xl-map-02-b-cross-graph.mjs'),load(BDir,'xl-map-02-b-cross-district-commute.mjs'),load(BDir,'xl-map-02-b-multihop-commute.mjs')]);
const world=BA.createAccessMap(),manifest=AF.manifest,index=AM.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest});
const registry=AA.openPublicRegistryArchive({directory:archiveDirectory,expectedArchiveDigest,maxCachedBlobs:8,maxCachedBytes:4*1024*1024}),registryPin=registry.pin(),baseDigest=AF.base.snapshotDigest;
const pins={index,registry,registryPin,expectedBaseDigest:baseDigest,readCurrentPins:()=>({index,registryPin,baseDigest})};
const local=BW.createCommuteWalkingProof(world,{...pins,seams:manifest.seams});

const districtId='YD-HT-01-D01',originId='road-126379274',targetIds=['road-126379275','road-126379273','road-126462589','road-126379272'];
const baseRows=BR.scanDistrictWalkingGraphs(world),sourceDirectory=BC.collectOriginalBoundaryDoorSources({index,registry,registryPin});
const graphRows=BM.attachOriginalOwnerDoorsToWalkingGraphs(world,{graphRows:baseRows,sourceDirectory,registry,registryPin,localService:local}),graphById=new Map(graphRows.map(r=>[r.districtId,r]));
const graph=BM.createMultiHopCommuteChoices(world,{...pins,localService:local,graphRows,readCurrentGraph:id=>graphById.get(id)});
const proofs=targetIds.map(id=>graph.prove(graph.query(originId,id,districtId)));
assert(proofs.every((p,i)=>p.status==='static-original-graph-commute-candidate'&&p.from.id===originId&&p.to.id===targetIds[i]&&p.actualTravelTime===null&&p.formalArrival===false));
assert(proofs.every((p,i)=>!i||p.distanceMetres>proofs[i-1].distanceMetres));
const origin=proofs[0].from,targets=new Map(proofs.map(p=>[p.to.id,p.to]));
let pinStale=false,privateReads=0,detailReads=0;
const scope=()=>({epochId:'explicit-graph-fixture',worldVersion:7,worldMs:3600000,regionId:districtId,actorScope:'isolated-original-position-role'});
const validScope=s=>Object.entries(scope()).every(([k,v])=>s?.[k]===v);
const route=createBChoiceRouteReader({localService:local,graphService:graph,
 readCurrentOriginalPosition:async({scope,originId:asked})=>projectBPositionFromOriginalScene({scope,actor:{authorized:validScope(scope)&&asked===origin.id,scope,id:'synthetic-role',cid:'synthetic-cid',generation:1},
 scene:{source:'authoritative-scene',id:'synthetic-role',cid:'synthetic-cid',generation:1,epochId:scope.epochId,worldVersion:scope.worldVersion,sampleWorldMs:scope.worldMs,sceneRevision:1,room:'street',position:origin.point},
 footing:{authorityVerified:true,scope,id:'synthetic-role',cid:'synthetic-cid',generation:1,sceneRevision:1,mode:'walk',vehicle:false,outdoorGroundVerified:true,position:origin.point},
 entrance:{authorityVerified:true,...origin}},B),
 readCurrentOriginalDestination:async({scope,optionId,optionVersion,destinationId})=>({authorityVerified:validScope(scope)&&optionId===destinationId&&optionVersion==='fixture-v1'&&targets.has(destinationId),scope,...targets.get(destinationId),optionId,optionVersion}),
 readCurrentMapPins:async({scope,districtIds})=>({authorityVerified:validScope(scope),scope,candidateBaseDigest:baseDigest,registryDigest:registryPin.registryDigest,sourcePin:index.pin,
 shardPins:districtIds.map(id=>({districtId:id,shardDigest:index.shards.find(s=>s.districtId===id).digest})),
 districtPagePins:districtIds.map(id=>({districtId:id,districtDigest:registry.readDistrictPin({...registryPin,districtId:id}).districtDigest})),
 graphPins:districtIds.map(id=>({districtId:id,graphDigest:pinStale?'0'.repeat(64):BM.originalWalkingGraphDigest(graphById.get(id))}))})},B);
async function option(s,target){
 const base={id:target.id,version:'fixture-v1',scope:s,source:'isolated-original-walking-intent',label:'原门 '+target.id+' · '+target.category,availability:'available',updatedAt:s.worldMs,expiresAt:s.worldMs+60000,metrics:{totalCost:null,durationMs:null}};
 const r=await route.readRoute({scope:s,domain:'transport',optionId:base.id,optionVersion:base.version,originId,destinationId:target.id,graphRequired:true},B);
 if(!pinStale)assert.equal(r.ok,true,JSON.stringify(r));
 return applyBRouteChoice({domain:'transport',option:base,route:r},B);
}
const reader=createChoiceReader({readSnapshot:async({scope,query})=>{privateReads++;return {authorized:validScope(scope),scope,query,complete:true,version:'fixture-v1',options:await Promise.all([...targets.values()].map(t=>option(scope,t))) }},
 readCurrentOption:async({scope,id})=>{detailReads++;return {authorized:validScope(scope)&&targets.has(id),option:targets.has(id)?await option(scope,targets.get(id)):null}}},C);
const fixture=createChoicePreview({focusedReader:async(p,q,signal)=>{
 if(p==='/api/focus-b-graph-scope')return q.domain==='transport'?scope():null;
 if(!validScope(q.scope)||q.domain!=='transport'||q.query!=='fixture-graph')return {ok:false,authorizesWrite:false};
 if(p==='/api/focus-b-graph-search')return reader.search({...q,signal},C);
 if(p==='/api/focus-b-graph-details')return reader.getOptionDetails(q,C);
 if(p==='/api/focus-b-graph-validate')return reader.validateSelection(q,C);
 return {ok:false,authorizesWrite:false};
}});
await new Promise(r=>fixture.server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+fixture.server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN??chromium.executablePath(),headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true}),traffic=[],errors=[];
 page.on('request',r=>traffic.push([r.method(),r.url()]));page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url+'/');await page.getByRole('region',{name:'检索结果'}).getByRole('article').first().waitFor();
 await page.evaluate(()=>{const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);return import('/xl-choice-01-panel.mjs').then(({mountChoicePanel})=>{
 const read=async(path,q,opts={})=>{const r=await fetch(path+'?q='+encodeURIComponent(JSON.stringify(q)),{signal:opts.signal,cache:'no-store'});if(!r.ok)throw Error('read');return r.json()};
 mountChoicePanel(root,{storageKey:'isolated-graph-browser',initialQueries:{transport:'fixture-graph'},api:{
 readScope:(domain,opts)=>read('/api/focus-b-graph-scope',{domain},opts),searchOptions:(q,opts)=>read('/api/focus-b-graph-search',q,opts),getOptionDetails:q=>read('/api/focus-b-graph-details',q),validateSelection:q=>read('/api/focus-b-graph-validate',q)}})
 })});
 await page.getByRole('button',{name:'出行',exact:true}).click();
 const results=page.getByRole('region',{name:'检索结果'}),cards=results.getByRole('article'),search=()=>page.getByRole('button',{name:'检索当前范围'}).click();
 await page.locator('#choice-sort').selectOption('staticRouteMetres');await page.locator('#choice-route-filter').selectOption('static-only');await search();await cards.first().waitFor();
 assert.equal(await cards.count(),4);const rows=await cards.allTextContents();for(let i=0;i<4;i++){assert.match(rows[i],new RegExp(targetIds[i]));assert.match(rows[i],/原图静态/);assert.match(rows[i],/仅原静态完整路径/)}
 assert.match(await results.innerText(),/本范围最低总价：未知/);
 await cards.last().getByRole('button',{name:'选择',exact:true}).click();assert(await page.getByRole('button',{name:'重新核验价格与资格'}).isDisabled());
 const verify=page.getByRole('button',{name:'只读复核原路径证据（不确认业务）'});await verify.click();await page.getByText('原静态路径证据已复核；实际通行与业务资格仍未知，未确认业务').waitFor();
 assert.equal(detailReads,1);assert(await page.getByRole('region',{name:'重新核验与自主确认'}).getByText(new RegExp(targetIds[3])).count());assert(await page.getByRole('button',{name:'确认并交给原业务入口'}).isDisabled());
 pinStale=true;await verify.click();await page.getByRole('alert').filter({hasText:'原路径证据已变化'}).waitFor();assert.equal(detailReads,2);assert(await page.getByRole('button',{name:'确认并交给原业务入口'}).isDisabled());
 pinStale=false;await page.locator('#choice-route-filter').selectOption('current-verified');await search();await results.getByText('没有同时已核当前路线及原业务的候选。',{exact:false}).waitFor();assert.equal(await cards.count(),0);
 const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.equal(layout.width,layout.scroll);assert(traffic.every(x=>x[0]==='GET'));assert(!traffic.some(x=>x[1].includes('/api/focus-b-graph-validate')));assert.deepEqual(errors,[]);
 console.log(JSON.stringify({browser:browser.version(),layout,originId,districtId,targets:proofs.map(p=>({id:p.to.id,category:p.to.category,metres:p.distanceMetres,hops:p.hopCount,crossBlockHops:p.crossBlockHops,proofDigest:p.proofDigest})),privateReads,detailReads,traffic:traffic.length,actualDynamic:null,businessAuthorization:false}));
}finally{await browser?.close();await new Promise(r=>fixture.server.close(r))}
