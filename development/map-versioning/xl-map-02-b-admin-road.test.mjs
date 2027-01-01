import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {createAccessMap} from './xl-map-02-b-access.mjs';
import {surveyAdministrativeRoads,pinCrossBoundaryDependency} from './xl-map-02-b-admin-road.mjs';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {routes} from '../../site/city2d-nation-data.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {inland,roadTier} from '../../site/city2d-nation.js';
import {onRoad,pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {transitSize} from '../../site/city2d-vehicles.js';

const read=name=>JSON.parse(readFileSync(new URL('../../design/world/'+name,import.meta.url)));
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const model=transitSize['公交'].slice(0,2).map(v=>v/2);
// Two exact A source seam examples for independent B-only checkout,
// one known source route intersection and one administrative-only boundary.
const fixtures=[
 {districtIds:['YD-BC-01-D01','YD-BC-01-D04'],segments:[[[589.957426714203,206.79341090596972],[606.3721487194446,236.96719871120968]]]},
 {districtIds:['YD-BC-01-D02','YD-BC-01-D05'],segments:[[[551.340314983794,230.63988527773702],[570.032291711216,232.89699018389703]]]}
].map(s=>({...s,seamId:JSON.stringify(s.districtIds),scope:'candidate-administrative-exact-edges',revision:digest(s.segments),navRevision:null}));
function verify(w,row,proof){
 assert(row.districtIds.includes(proof.fromDistrict)&&row.districtIds.includes(proof.toDistrict));
 assert.notEqual(proof.fromDistrict,proof.toDistrict);
 assert(routes.some(r=>r[3]===proof.routeId));
 assert.equal(proof.activationEligible,false);assert.equal(proof.doorConnectionVerified,null);assert.equal(proof.operatingTransit,null);
 const [a,b]=proof.path,dir=[Math.cos(proof.heading),Math.sin(proof.heading)];
 assert(Math.abs(Math.hypot(b[0]-a[0],b[1]-a[1])-144)<1e-5);
 for(let k=0;k<=144;k++){
   const p=a.map((v,i)=>v+k*dir[i]),q=p.map(v=>v/pixelsPerKm),d=districtAtKm(q),tile=w.at(...p);
   assert(inland(...q));assert(roadTier(...q)>=0);
   if(d!==null)assert(row.districtIds.includes(d));
   if(k===0)assert.equal(d,proof.fromDistrict);if(k===144)assert.equal(d,proof.toDistrict);
   if(proof.mode==='bus-hull-static'){
    assert(onRoad(tile,...p));if(k%2===0)assert(clearDriveHull(w,model,...p,proof.heading));
   }else{
    assert.notEqual(pedestrianRoadPlace(tile,...p),'road');assert.equal(blocker('street',...p,w,true),undefined);
   }
 }
}
test('exact existing source intersections have physical proofs; a boundary without a road is unknown',()=>{
 const w=createAccessMap(),r=surveyAdministrativeRoads(w,fixtures);
 assert.equal(r.length,2);assert.equal(r[0].status,'static-crossing-dependency-review-required');assert(r[0].road&&r[0].footway);
 verify(w,r[0],r[0].road);verify(w,r[0],r[0].footway);
 assert.equal(r[1].reason,'no-existing-source-road-intersection');assert.equal(r[1].road,null);
 assert.throws(()=>surveyAdministrativeRoads(w,[{...fixtures[0],revision:'stale'}]),/unverified/);
 assert.throws(()=>surveyAdministrativeRoads(w,[fixtures[0],fixtures[0]]),/duplicate/);
 // Negative proof is not an inferred activation or continuous network claim.
 assert(r.every(s=>!s.formalArrival&&!s.activationEligible));
});
test('road dependency pins both A shards and rejects stale or missing matching seam revision',()=>{
 const row=surveyAdministrativeRoads(createAccessMap(),fixtures)[0],idx={world:'YD',pin:{sourceRevision:'fixture',manifestDigest:'fixture-digest'},
 shards:row.districtIds.map(id=>({districtId:id,digest:id+'-digest',geometryRevision:id+'-geometry',navRevision:null,seamDependencies:[{seamId:row.seamId,revision:row.boundaryRevision}]}))};
 const a=pinCrossBoundaryDependency(row,idx);
 assert(a);assert.equal(a.activationEligible,false);assert.equal(a.shards.length,2);assert(a.shards.every(s=>s.navRevision===null));
 const changed=structuredClone(idx);changed.shards[0].seamDependencies[0].revision='changed';
 assert.equal(pinCrossBoundaryDependency(row,changed),null);idx.shards.pop();assert.equal(pinCrossBoundaryDependency(row,idx),null);
});
const supplied=process.env.XL_MAP_A_SEAM_MODULE?pathToFileURL(process.env.XL_MAP_A_SEAM_MODULE):new URL('./xl-map-02-a-manifest.mjs',import.meta.url);
test('all actual A administrative edges reported; A manifest road dependency pins cross-check', {skip:!existsSync(supplied)&&!process.env.XL_MAP_A_SEAM_MODULE},async t=>{
 const a=await import(supplied.href),inputs={regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:'df9f7d64ef055fa51ee71226381734b749f8b79e'};
 const seams=a.readAdministrativeSeams(inputs.boundaries),manifest=a.createMapManifest(inputs),index=a.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest});
 assert.equal(seams.reduce((n,s)=>n+s.segments.length,0),405);
 const w=createAccessMap(),rows=surveyAdministrativeRoads(w,seams);
 assert.equal(rows.length,405);assert.equal(new Set(rows.flatMap(r=>r.districtIds)).size,296);
 let road=0,foot=0,unknown=0;
 for(const r of rows){
  assert.equal(r.activationEligible,false);
  const pin=pinCrossBoundaryDependency(r,index);assert(pin);assert.equal(pin.shards.length,2);assert.equal(pin.activationEligible,false);
  if(r.road){road++;verify(w,r,r.road)}
  if(r.footway){foot++;verify(w,r,r.footway)}
  if(!r.road&&!r.footway){unknown++;assert.equal(r.status,'unverified')}
 }
 assert(road>0&&foot>0&&unknown>0);
 t.diagnostic(`${rows.length} actual A shared segments: ${road} static bus-hull, ${foot} painted-footway, ${unknown} unverified; both candidate shard dependencies pinned, zero activation`);
});
