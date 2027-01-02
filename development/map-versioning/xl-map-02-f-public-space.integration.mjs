import test from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';
import {readFileSync} from 'node:fs';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {hydrateScenePaths,scenePathReferences} from './xl-map-02-f-path-catalogue.mjs';
import {buildPublicSpaceReview,renderPublicSpaceReviewHTML,createPublicSpaceReader} from './xl-map-02-f-public-space.mjs';
import {createVisualLayerPackage,reviseDistrictVisualStyle} from './xl-map-02-f-visual-layer.mjs';
const vars=['XL_MAP_A_MODULE','XL_MAP_A_BOUNDARY_MODULE','XL_MAP_A_OBJECTS_MODULE','XL_MAP_A_HTTP_MODULE','XL_MAP_B_MODULE'];
const paths=['./xl-map-02-a-manifest.mjs','./xl-map-02-a-boundary.mjs','./xl-map-02-a-objects.mjs','./xl-map-02-a-http.mjs','./xl-map-02-b-access.mjs'];
const [a,aBoundary,aObjects,aHttp,b]=await Promise.all(vars.map((n,i)=>import(process.env[n]??paths[i])));
const review=buildPublicSpaceReview({a,b,aBoundary,aObjects}),pack=createVisualLayerPackage({a,b});
const read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const manifest=a.createMapManifest({regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),
 spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:pack.aPin.sourceRevision});
const resolver=aObjects.createDevelopmentMapObjectResolver({manifest,map:expand(region(simulate(0)),0,()=>{}),
 ownerPin:{sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
let authorize=true,aReads=0;
const aHandler=aHttp.createShadowMapHttpHandler(manifest,{authorize:(req)=>{aReads++;return authorize&&req.headers.get('authorization')==='Bearer scene-fixture';},resolveMapObject:resolver.resolveMapObject});
const toA=(req,path)=>aHandler(new Request('http://a-fixture.invalid'+path,{headers:req.headers}));
const fAuth=req=>authorize&&req.headers.get('authorization')==='Bearer scene-fixture';
const auth={authorization:'Bearer scene-fixture'};
test('54 real source blocks, scenery/service and original A development registry kept separate from 11 static ground/path samples',async()=>{
 assert.deepEqual(review.coverage,{districts:6,blocks:54,sourceSceneryTagged:9,mappedServiceDoors:55,sourceDevelopmentSites:4,openGroundCandidates:11,doorLinks:11,streetLinks:11});
 assert.deepEqual(review.continuityCoverage,{hypotheticalClosures:11,alternativeSamples:43,alternativeUnverified:41,linkedNodes:10,linkedWithClosures:10});
 const safe=(path,excluded)=>{for(let j=1;j<path.length;j++){const u=path[j-1],v=path[j],n=Math.max(1,Math.ceil(Math.hypot(v[0]-u[0],v[1]-u[1])));for(let i=0;i<=n;i++){const point=[u[0]+(v[0]-u[0])*i/n,u[1]+(v[1]-u[1])*i/n];assert.ok(excluded.every(z=>Math.hypot(point[0]-z.point[0],point[1]-z.point[1])>z.radiusWorld));}}};
 for(const r of review.rows){
  assert.ok(r.candidates.length>=1&&r.candidates.length<=2);
  assert.equal(r.scenarioPlans.length,4);
  for(const p of r.scenarioPlans){
   assert.equal(p.districtId,r.districtId);assert.equal(p.sourceDigest,r.sourceDigest);assert.equal(p.actualClosure,null);assert.equal(p.formalServiceImpact,null);
   assert.equal(new Set(p.excluded.map(z=>z.doorId)).size,p.excluded.length);
   assert.equal(p.metrics.totalNodes,r.candidates.length);assert.equal(p.metrics.reachableNodeSamples+p.metrics.unknownNodeSamples,p.metrics.totalNodes);
   for(const node of p.nodes){
    const candidate=r.candidates.find(c=>c.id===node.candidateId);assert.ok(candidate);
    const eligible=[candidate.serviceDoor.id,...candidate.primaryClosure.alternatives.filter(a=>a.status==='original-static-pedestrian-sample').map(a=>a.serviceDoor.id)];
    assert.deepEqual(node.paths.map(x=>x.doorId),eligible);
    for(const x of node.paths){if(x.route.path)safe(x.route.path,p.excluded);else assert.notEqual(x.route.status,'original-static-pedestrian-sample');}
    if(node.best)assert.ok(node.paths.some(x=>x.doorId===node.best.doorId&&x.route.status==='original-static-pedestrian-sample'));
   }
   if(p.id==='all-verified-doors-stress'){assert.equal(p.metrics.reachableNodeSamples,0);assert.equal(p.metrics.knownDistanceSumM,null);assert.equal(p.metrics.unknownNodeSamples,r.candidates.length);}
   else assert.equal(p.metrics.reachableNodeSamples,r.candidates.length);
  }
  assert.ok(r.blocks.every(b=>b.services.every(s=>s.operatingStatus===null&&s.formalCapacity===null&&s.publicAccess===null)));
  for(const c of r.candidates){
   assert.equal(c.adminRectangle.strictContainmentVerified,true);assert.ok(c.groundAreaM2>0);
   assert.equal(c.doorPath.status,'original-static-pedestrian-sample');assert.equal(c.streetPath.status,'original-static-pedestrian-sample');
   assert.deepEqual(c.doorPath.path.at(-1),c.serviceDoor.door);
   assert.equal(c.primaryClosure.primaryRoute.status,'endpoint-unverified');assert.equal(c.primaryClosure.primaryRoute.path,null);
   assert.equal(c.primaryClosure.actualClosure,null);
   for(const a of c.primaryClosure.alternatives){
    assert.ok(r.blocks.flatMap(b=>b.services).some(s=>s.id===a.serviceDoor.id));assert.notEqual(a.serviceDoor.id,c.serviceDoor.id);
    if(a.status==='original-static-pedestrian-sample'){assert.deepEqual(a.route.path.at(-1),a.serviceDoor.door);safe(a.route.path,c.primaryClosure.excluded);}
    else assert.equal(a.route?.path??null,null);
   }
   for(const a of c.continuity){assert.ok(r.candidates.some(peer=>peer.id===a.targetCandidateId));if(a.bothPrimaryDoorsClosedRoute.path)safe(a.bothPrimaryDoorsClosedRoute.path,a.excluded);}
   assert.equal(c.lawfulPublicParcel,null);assert.equal(c.formalWaterfront,null);assert.equal(c.formalConstructionEligible,false);
  }
 }
 const sites=review.rows.flatMap(r=>r.sourceDevelopmentSites);
 const q=new URLSearchParams({world:'YD',revision:pack.aPin.sourceRevision,manifestDigest:pack.aPin.manifestDigest});
 for(const s of sites){
  const res=await aHandler(new Request('http://a-fixture.invalid/shadow-map/object?'+q+'&id='+s.id,{headers:auth}));assert.equal(res.status,200);
  const object=await res.json();assert.equal(object.id,s.id);assert.equal(object.geometryDigest,s.geometryDigest);assert.equal(object.actualCapacity,null);assert.equal(object.ownership,null);
 }
 const html=renderPublicSpaceReviewHTML(review);assert.equal((html.match(/data-open-node=/g)||[]).length,11);
});
test('actual selected district HTTP cold/hot, fresh auth, style-only version and visibility rollback without source change',async()=>{
 const base=createPublicSpaceReader({review,pack,authorize:fAuth,readA:toA});
 const target=pack.layers[0],next=reviseDistrictVisualStyle(pack,{expectedPackageDigest:pack.packageDigest,districtId:target.districtId,expectedLayerDigest:target.layerDigest,style:{pavingColor:'#517d65'}});
 const newer=createPublicSpaceReader({review,pack:next,authorize:fAuth,readA:toA});
 let handler=base;
 const server=http.createServer(async(req,res)=>{try{const r=await handler(new Request('http://127.0.0.1'+req.url,{headers:req.headers,method:req.method}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));}catch{res.writeHead(500);res.end();}});
 await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r)});
 try{
  const origin='http://127.0.0.1:'+server.address().port;
  const path=(p,l,visible=true)=>origin+'/f-public-space/district?'+new URLSearchParams({districtId:l.districtId,reviewDigest:review.reviewDigest,packageDigest:p.packageDigest,layerDigest:l.layerDigest,visible:visible?'1':'0'});
  const get=(u,headers=auth)=>fetch(u,{headers:{connection:'close',...headers}});
  const sizes=[];for(const l of pack.layers){
   const url=path(pack,l),r=await get(url);assert.equal(r.status,200);const etag=r.headers.get('etag'),body=await r.text(),obj=JSON.parse(body);
   sizes.push(Buffer.byteLength(body));assert.equal(obj.districtId,l.districtId);assert.equal(obj.originalGeometry.length,9);assert.ok(obj.candidateLayout.length>=1);
   const plans=review.rows.find(r=>r.districtId===l.districtId).scenarioPlans;
   for(const [i,p] of obj.scenarioPlans.entries()){
    assert.ok(!p.nodes.some(n=>n.paths));assert.equal(p.planDigest,plans[i].planDigest);assert.deepEqual(p.metrics,plans[i].metrics);
    const u=url.replace('/district?','/plan?')+'&'+new URLSearchParams({planId:p.id,planDigest:p.planDigest});
    const rr=await get(u);assert.equal(rr.status,200);const exact=await rr.json();const refs=scenePathReferences(exact.plan),points={};
    if(refs.length){const r=await get(u.replace('/plan?','/paths?')+'&'+new URLSearchParams({pathDigests:refs.join(',')}));assert.equal(r.status,200);Object.assign(points,(await r.json()).paths);}
    assert.deepEqual(hydrateScenePaths(exact.plan,points),plans[i]);assert.ok(!exact.originalGeometry);
    assert.equal((await get(u,{...auth,'if-none-match':rr.headers.get('etag')})).status,304);
   }
   const before=aReads,hot=await get(url,{...auth,'if-none-match':etag});assert.equal(hot.status,304);assert.equal(await hot.text(),'');assert.equal(aReads-before,2);
  }
  const original=await (await get(path(pack,target))).json();assert.equal((await get(path(pack,target).replace('/district?','/plan?')+'&planId=&planDigest=')).status,400);handler=newer;
  assert.equal((await get(path(pack,target))).status,409);
  const edited=await (await get(path(next,next.layers[0]))).json();
  assert.deepEqual(edited.originalGeometry,original.originalGeometry);assert.deepEqual(edited.candidateLayout,original.candidateLayout);assert.deepEqual(edited.scenarioPlans,original.scenarioPlans);
  const off=await (await get(path(next,next.layers[0],false))).json();assert.deepEqual(off.originalGeometry,original.originalGeometry);assert.equal(off.candidateLayout,null);assert.equal(off.scenarioPlans,null);
  handler=base;const rollback=await (await get(path(pack,target))).json();assert.deepEqual(rollback,original);
  authorize=false;const denied=await get(path(pack,target),{...auth,'if-none-match':'"x"'});assert.equal(denied.status,403);assert.equal(denied.headers.get('etag'),null);authorize=true;
  console.log(JSON.stringify({selectedColdBytes:sizes,sixHotBodies:0,sourceRollbackMatches:true}));
 }finally{await new Promise((r,j)=>server.close(err=>err?j(err):r()));}
});
