// Exact A HTTP owner + native loopback; no production access.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {readFileSync} from 'node:fs';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {createVisualLayerPackage,reviseDistrictVisualStyle,readDistrictVisualLayer,renderPinnedVisualPreview} from './xl-map-02-f-visual-layer.mjs';
const a=await import(process.env.XL_MAP_A_MODULE??'./xl-map-02-a-manifest.mjs');
const h=await import(process.env.XL_MAP_A_HTTP_MODULE??'./xl-map-02-a-http.mjs');
const b=await import(process.env.XL_MAP_B_MODULE??'./xl-map-02-b-access.mjs');
const source=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const pack=createVisualLayerPackage({a,b});
const base=a.createMapManifest({regions:source('regions.json'),boundaries:source('administrative-boundaries.geojson'),
 spatialIndex:source('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:pack.aPin.sourceRevision});
const target=pack.layers[0],ids=pack.layers.flatMap(l=>l.objects.map(o=>o.id));
const next=reviseDistrictVisualStyle(pack,{expectedPackageDigest:pack.packageDigest,districtId:target.districtId,
 expectedLayerDigest:target.layerDigest,style:{pavingColor:'#517d65'}});
test('679 paving,65 review object identities stable through one district style revision',()=>{
 assert.equal(ids.length,744);assert.equal(new Set(ids).size,744);
 const segmentIds=pack.layers.flatMap(l=>l.segments.map(s=>s.id));assert.equal(segmentIds.length,18);assert.equal(new Set(segmentIds).size,18);assert.deepEqual(next.layers.flatMap(l=>l.segments.map(s=>s.id)),segmentIds);
 assert.deepEqual(next.layers.flatMap(l=>l.objects.map(o=>o.id)),ids);
 assert.equal(next.layers[0].revision,2);assert.equal(next.layers[0].previousLayerDigest,target.layerDigest);
 assert.equal(next.layers[0].shardDigest,target.shardDigest);assert.equal(next.layers[0].sourceDigest,target.sourceDigest);
 assert.deepEqual(next.layers.slice(1),pack.layers.slice(1));
 assert.notEqual(next.packageDigest,pack.packageDigest);
 assert.throws(()=>reviseDistrictVisualStyle(next,{expectedPackageDigest:pack.packageDigest,districtId:target.districtId,expectedLayerDigest:target.layerDigest,style:{pavingColor:'#ff0000'}}),/stale visual package/);
 assert.throws(()=>reviseDistrictVisualStyle(next,{expectedPackageDigest:next.packageDigest,districtId:target.districtId,expectedLayerDigest:target.layerDigest,style:{pavingColor:'#ff0000'}}),/stale district/);
 assert.throws(()=>reviseDistrictVisualStyle(pack,{expectedPackageDigest:pack.packageDigest,districtId:target.districtId,expectedLayerDigest:target.layerDigest,style:{geometryChanged:true}}),/unsupported/);
});
test('six district actual authorized loopback A manifest/shard reads, off restores original and stale denied',async()=>{
 let enabled=true,calls=0;
 const handler=h.createShadowMapHttpHandler(base,{authorize:(req,scope)=>{calls++;return enabled&&req.headers.get('authorization')==='Bearer local-f-fixture'&&pack.layers.some(l=>l.districtId===scope.districtId);}});
 const server=http.createServer(async(req,res)=>{
  try{const out=await handler(new Request('http://127.0.0.1'+req.url,{headers:req.headers,method:req.method}));res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));}
  catch{res.writeHead(500);res.end();}
 });
 await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r)});
 try{
  const origin='http://127.0.0.1:'+server.address().port;
  const readA=path=>fetch(origin+path,{headers:{authorization:'Bearer local-f-fixture',connection:'close'}});
  for(const l of next.layers){
   const opts={readA,expectedPackageDigest:next.packageDigest,districtId:l.districtId,expectedLayerDigest:l.layerDigest};
   const on=await readDistrictVisualLayer(next,opts),off=await readDistrictVisualLayer(next,{...opts,visible:false});
   assert.deepEqual(on.sourceBlocks,off.sourceBlocks);assert.deepEqual(on.retainedDoorIds,off.retainedDoorIds);
   assert.deepEqual(on.visual.objects,l.objects);assert.deepEqual(on.visual.segments,l.segments);assert.equal(off.visual,null);assert.equal(off.sourceGeometryRestored,true);
   assert.equal(on.activationEligible,false);
  }
  assert.equal(calls,24);
  const html=await renderPinnedVisualPreview(next,{a,b,readA,expectedPackageDigest:next.packageDigest,hiddenDistrictIds:[target.districtId]});
  assert.equal(calls,36);assert.ok(html.includes(next.layers[0].layerDigest));assert.ok(html.includes('"visible":false'));
  await assert.rejects(readDistrictVisualLayer(next,{readA,expectedPackageDigest:pack.packageDigest,districtId:target.districtId,expectedLayerDigest:target.layerDigest}),/stale visual package/);
  const current={expectedPackageDigest:next.packageDigest,districtId:target.districtId,expectedLayerDigest:next.layers[0].layerDigest};
  await assert.rejects(readDistrictVisualLayer(pack,{...current,readA}),/stale visual package/);
  const malformed=async path=>{
   const response=await readA(path);
   if(path.startsWith('/shadow-map/shard?')){const body=await response.json();body.districtId='foreign';return Response.json(body);}
   return response;
  };
  await assert.rejects(readDistrictVisualLayer(next,{...current,readA:malformed}),/A stale district shard/);
  enabled=false;
  await assert.rejects(readDistrictVisualLayer(next,{readA,expectedPackageDigest:next.packageDigest,districtId:target.districtId,expectedLayerDigest:next.layers[0].layerDigest}),/403/);
 }finally{await new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()));}
});
