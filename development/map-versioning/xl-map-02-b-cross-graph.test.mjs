import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {territories} from '../../site/city2d-territories.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {createAccessMap,districtAccessInventory} from './xl-map-02-b-access.mjs';
import {scanCityTransfers} from './xl-map-02-b-transit-transfer.mjs';
import {proveWithinBlock} from './xl-map-02-b-seams.mjs';
import {surveyAdministrativeRoads} from './xl-map-02-b-admin-road.mjs';
import {createCrossDistrictGraph,verifySameDistrictConnector,compileCrossDistrictCandidate} from './xl-map-02-b-cross-graph.mjs';

const read=name=>JSON.parse(readFileSync(new URL('../../design/world/'+name,import.meta.url)));
const supplied=process.env.XL_MAP_A_SEAM_MODULE?pathToFileURL(process.env.XL_MAP_A_SEAM_MODULE):new URL('./xl-map-02-a-manifest.mjs',import.meta.url);
test('actual same-district original doors accept a local static route only with matching current pin',()=>{
 const w=createAccessMap(),rows=districtAccessInventory(w);
 let sample;
 for(const row of rows){
   const ds=row.doors.filter(d=>d.status==='local-road-edge'&&districtAtKm(d.origin.map(v=>v/pixelsPerKm))===row.districtId).map(d=>({kind:'door',id:d.id,point:d.origin,tileKey:row.sample.key,districtId:row.districtId}));
   for(let i=0;i<ds.length&&!sample;i++)for(let j=i+1;j<ds.length;j++){
    const q=proveWithinBlock(w,{from:ds[i],to:ds[j]});
    if(q.status==='static-local-door-edge'){sample={from:ds[i],to:ds[j],districtId:row.districtId,path:q.path};break}
   }
   if(sample)break;
 }
 assert(sample,'real map same-district path');
 // Pins are an isolated fixture; path and door identities are from real map.
 const {from,to,districtId,path}=sample,snapshot={sourceRevision:'fixture-source',manifestDigest:'fixture-manifest'},shard={districtId,geometryRevision:'fixture-geometry',navRevision:null};
 const evidence={...snapshot,districtId,geometryRevision:shard.geometryRevision,navRevision:null,path};
 const request={from,to,districtId,shard,snapshot,evidence};
 const p=verifySameDistrictConnector(w,request);
 assert.equal(p.status,'static-same-district-connector');assert.equal(p.recommendationEligible,false);assert.equal(p.ownerAuthorityVerified,false);
 assert.equal(verifySameDistrictConnector(w,{...request,evidence:{...evidence,geometryRevision:'old'}}).reason,'connector-version-mismatch');
 assert.equal(verifySameDistrictConnector(w,{...request,from:{...from,id:'fake'}}).reason,'unverified-original-endpoint');
 assert.equal(verifySameDistrictConnector(w,{...request,evidence:{...evidence,path:[from.point,[0,0],to.point]}}).status,'unverified');
 assert.equal(verifySameDistrictConnector(w,{...request,evidence:{...evidence,path:[from.point,[from.point[0]+1,from.point[1]] ]}}).reason,'connector-path-missing-or-wrong-endpoint');
});
test('original surveyed berth and mapped metro gate cannot become a same-district connector through unmarked road',()=>{
 const w=createAccessMap(),rows=scanCityTransfers(w);
 const r=rows.find(r=>r.transfer&&districtAtKm(r.transfer.bus.point.map(v=>v/pixelsPerKm))===districtAtKm(r.transfer.metro.point.map(v=>v/pixelsPerKm)));
 assert(r);
 const p=r.transfer,districtId=districtAtKm(p.bus.point.map(v=>v/pixelsPerKm));
 const source={city:r.city,routeKey:p.bus.routeKey,stopName:p.bus.name,metroName:p.metro.name};
 const from={...source,kind:'bus',point:p.bus.point},to={...source,kind:'metro',point:p.metro.point};
 const snapshot={sourceRevision:'fixture',manifestDigest:'fixture'},shard={districtId,geometryRevision:'fixture',navRevision:null};
 const evidence={...snapshot,districtId,geometryRevision:shard.geometryRevision,navRevision:null,path:p.path};
 const request={from,to,districtId,shard,snapshot,evidence};
 assert.equal(verifySameDistrictConnector(w,request).reason,'connector-ground-unverified');
 assert.equal(verifySameDistrictConnector(w,{...request,from:{...from,routeKey:'invented'}}).reason,'unverified-original-endpoint');
});
test('actual 405 boundary graph pins, version changes and incomplete cross-district chains fail closed',{skip:!existsSync(supplied)&&!process.env.XL_MAP_A_SEAM_MODULE},async t=>{
 const a=await import(supplied.href),inputs={regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:'df9f7d64ef055fa51ee71226381734b749f8b79e'};
 const manifest=a.createMapManifest(inputs),index=a.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest});
 const w=createAccessMap(),rows=surveyAdministrativeRoads(w,manifest.seams),g=createCrossDistrictGraph(rows,index),s=g.summary(index);
 assert.throws(()=>createCrossDistrictGraph(rows.slice(1),index),/incomplete/);
 assert.throws(()=>createCrossDistrictGraph([{...rows[0],segment:[[0,0],[1,1]]},...rows.slice(1)],index),/stale/);
 assert.equal(s.districtCount,296);assert.equal(s.edgeCount,405);assert.equal(s.rows.filter(r=>!r.road&&!r.footway).length,133);
 assert.equal(s.rows.filter(r=>r.road).length,272);assert.equal(s.rows.filter(r=>r.footway).length,184);
 assert.equal(s.components.footway.reduce((a,b)=>a+b,0),296);assert(s.components.footway.length>1);
 const e=s.rows.find(x=>x.footway),proof=g.readEdge(e.id,index,e.digest);
 assert(proof&&proof.pin.shards.length===2);
 const changed=structuredClone(index);changed.shards.find(s=>s.districtId===proof.pin.shards[0].districtId).geometryRevision='changed';
 assert.equal(g.readEdge(e.id,changed,e.digest),null);
 const nav=structuredClone(index);nav.shards.find(s=>s.districtId===proof.pin.shards[0].districtId).navRevision='new';
 assert.equal(g.readEdge(e.id,nav,e.digest),null);
 const global=structuredClone(index);global.pin.manifestDigest='new';
 assert.equal(g.summary(global),null);assert.equal(g.readEdge(e.id,global,e.digest),null);
 assert.equal(g.readEdge(e.id,index,'wrong'),null);
 const rs=districtAccessInventory(w);
 let example;
 for(const row of rs){
  const door=row.doors.find(d=>d.status==='local-road-edge'&&districtAtKm(d.origin.map(v=>v/pixelsPerKm))===row.districtId);
  if(!door)continue;
  for(const destination of rs){
   if(row===destination)continue;
   const dest=destination.doors.find(d=>d.status==='local-road-edge'&&districtAtKm(d.origin.map(v=>v/pixelsPerKm))===destination.districtId);
   if(!dest)continue;
   const chain=g.chain(row.districtId,destination.districtId,'footway',index);
   if(chain.status==='boundary-evidence-only'&&chain.edges.length>=2){example={from:{kind:'door',id:door.id,point:door.origin},to:{kind:'door',id:dest.id,point:dest.origin},chain};break}
  }
  if(example)break;
 }
 assert(example);assert.equal(example.chain.path,null);assert.equal(example.chain.gaps.length,example.chain.edges.length+1);assert.equal(example.chain.recommendationEligible,false);
 const req={graph:g,index,from:example.from,to:example.to};
 const pending=compileCrossDistrictCandidate(w,req);
 assert.equal(pending.reason,'original-route-owner-connection-missing');assert.equal(pending.path,null);assert.equal(pending.recommendationEligible,false);
 const forged=compileCrossDistrictCandidate(w,{...req,ownerRead:()=>({sourceRevision:'stale',path:[]})});
 assert.equal(forged.reason,'connector-version-mismatch');assert.equal(forged.path,null);
 // Neither an administrative adjacency nor an isolated static hull creates
 // a connected route from an actual home/shop to the desired destination.
 assert.equal(compileCrossDistrictCandidate(w,{...req,from:{...req.from,id:'fake'}}).status,'unverified');
 t.diagnostic(`405 edges: 184 footway and 272 hull; footway dependency components ${s.components.footway.length}, largest ${s.components.footway[0]}; sample chain ${example.chain.edges.length} edges but ${example.chain.gaps.length} missing owner connectors`);
});
