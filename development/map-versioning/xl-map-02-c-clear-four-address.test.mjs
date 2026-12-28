import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createServer} from 'node:http';import {createRequire} from 'node:module';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';import {blockCoords} from '../../site/city2d-grid.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';
import {reviewClearFourAddressBuilding} from './xl-map-02-c-clear-four-address.mjs';
import {renderResidentialFloorSvg} from './xl-map-02-c-floor-layout.mjs';
const revision='df9f7d64ef055fa51ee71226381734b749f8b79e',sourcePins={sourceRevision:revision,geometryOwner:'0338ecf57fc49577f5ffe0bc197eb32e21195dc3',roadOwner:'4b8f33c3957f60819e7477afdea5645c94e131cc',hullOwner:'cfa603f4f37878c37ddefbf2bd7a68be81ccebc9'};
const read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url)));
async function sourceReview(t){
 let A,AB,B,BG,BH;try{[A,AB,B,BG,BH]=await Promise.all(['a-manifest','a-boundary','b-access','b-component-ground-screen','b-component-margin-review'].map(f=>import('./xl-map-02-'+f+'.mjs')));}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'){t.skip('exact external map owners not composed');return null;}throw e;}
 const map=expand(region(simulate(0)),0,()=>{}),manifest=A.createMapManifest({regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision});
 const options={measurePolygon:A.measurePolygon,boundaryLocator:AB.createCandidateBoundaryLocator(manifest),localDoorAccess:B.localDoorAccess,screenRoadGround:BG.screenOriginalComponentRoadGround,screenBusHull:BH.screenOriginalComponentBusHull,sourcePins};
 const get=id=>{const c=blockCoords(Math.floor(Number(id.slice(5))/4)),tile=map.at(c.i*width+420,originY(c.j)+220),r=reviewResidentialLot(tile.lots.find(l=>l.plotId===id));assert.ok(r);return {source:r,review:reviewClearFourAddressBuilding(map,r,options)};};
 return {get,map,options};
}
test('actual old 2/3-floor source and all four stable addresses per floor, new net-qualified fixture layouts stay unplaced',{skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const x=await sourceReview(t);if(!x)return;
 const rows=['road-947021813','road-946022165','road-1529179957'].map(x.get);
 for(const {source,review} of rows){
  assert.equal(review.status,'unplaced-clear-qualified-reference-alternatives');assert.ok(review.alternatives.length>0);assert.equal(review.actualAvailable,null);
  for(const a of review.alternatives){assert.equal(a.floors.length,source.floors.length);assert.equal(a.qualifiedReferenceRooms,source.floors.length*4);assert.equal(a.mayActivate,false);assert.equal(a.ownerPlacementRequired,true);
   for(const {floor,plan,placement} of a.floors){assert.deepEqual(placement.oldKeys,source.floors.find(f=>f.floor===floor).legacyRoomKeys);assert.deepEqual(placement.originalDoorPoint,a.originalDoor);assert.deepEqual(placement.candidateRect,a.candidateRect);assert.deepEqual(placement.floorWorld.parts.find(p=>p.kind==='candidate-vertical-core').geometry,a.commonCoreWorld);assert.ok(plan.candidatePrivateClearM2.every(n=>n>=plan.minimumClearReferenceM2));assert.equal(plan.overlays.filter(p=>p.kind==='candidate-kitchen').length,4);assert.equal(plan.candidateFixturePaths.length,4);assert.ok(plan.candidateFixturePaths.every(p=>p.bed?.length&&p['private-sanitary-zone']?.length&&p['candidate-kitchen']?.length&&p.returnToSameDoor&&p.opening[0][0]===p.door[0]));assert.ok(Math.abs(plan.partitionSumM2-plan.sourceRectangleM2)<1e-7);}
   if(a.road.status!=='no-conflict-in-bounded-ground-samples')assert.equal(a.hull,null);assert.equal(a.actualLandRights,null);
  }
 }
 const stale=structuredClone(rows[0].source);stale.floors[0].legacyRoomKeys[0]='wrong-old-key';const negative=reviewClearFourAddressBuilding(x.map,stale,x.options);assert.equal(negative.status,'source-floor-template-unavailable');assert.equal(negative.mayActivate,false);
 const publicEvidence=rows.map(({source,review})=>({sourceBuildingId:source.door,dwellingFloors:source.floors.length,alternatives:review.alternatives.map(a=>({candidateRect:a.candidateRect,originalDoor:a.originalDoor,roomClearReferenceM2:a.floors[0].plan.candidatePrivateClearM2,qualifiedReferenceRooms:a.qualifiedReferenceRooms,roadStatus:a.road.status,footway:a.road.footway??null,hullStatus:a.hull?.status??null,observedOrUnknownBlocking:a.observedOrUnknownBlocking,alternativeDigest:a.alternativeDigest})),actualAvailable:null}));
 if(process.env.XL_MAP_C_CLEAR_FOUR_EXPORT)writeFileSync(process.env.XL_MAP_C_CLEAR_FOUR_EXPORT,JSON.stringify(publicEvidence,null,2));
 console.log(JSON.stringify(publicEvidence));
});
test('actual Chromium source floor selection, candidate fixture/door overlays and reload remain candidate-only',{skip:!process.env.CHROMIUM_PATH||process.env.CITY_NATIONAL!=='1'},async t=>{
 const x=await sourceReview(t);if(!x)return;const row=x.get('road-947021813'),a=row.review.alternatives[0];assert.ok(a);
 const svg=a.floors.map(f=>renderResidentialFloorSvg({door:a.buildingId,floor:f.floor,alternatives:[f.plan]},0));
 const server=createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),i=u.searchParams.get('floor')==='2'?1:0;res.setHeader('content-type','text/html;charset=utf-8');res.end('<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:14px sans-serif;margin:12px}svg{width:100%;max-width:650px;height:auto}a{padding:8px}</style><h1>未安放候选 · 不授予权利</h1><a href="?floor=1">1F</a><a href="?floor=2">2F</a><p id="floor">'+(i+1)+'F · 4个旧号候选 · 净规划参考'+a.floors[i].plan.candidatePrivateClearM2[0].toFixed(2)+'㎡</p>'+svg[i]+'<p>原门、楼层与旧号不变；地权、结构、消防和正式通行未知。</p></html>');});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const {chromium}=createRequire(import.meta.url)('playwright');
 let b;try{b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});for(const [w,h] of [[1100,850],[390,700]]){const page=await b.newPage({viewport:{width:w,height:h}});await page.goto('http://127.0.0.1:'+server.address().port);assert.equal(await page.locator('svg title').filter({hasText:'candidate-kitchen'}).count(),4);assert.equal(await page.locator('svg title').filter({hasText:'private-sanitary-zone'}).count(),4);assert.equal(await page.locator('svg title').filter({hasText:/^bed /}).count(),4);assert.equal(await page.locator('svg title').filter({hasText:'candidate-vertical-core'}).count(),1);await page.getByText('2F',{exact:true}).click();assert.match(await page.locator('#floor').innerText(),/^2F/);await page.reload();assert.match(await page.locator('#floor').innerText(),/^2F/);await page.getByText('1F',{exact:true}).click();assert.match(await page.locator('#floor').innerText(),/^1F/);assert.ok(await page.getByText('未安放候选 · 不授予权利').isVisible());await page.close();}}finally{await b?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
});
