import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {roads,routes} from '../../site/city2d-nation-data.js';
import {railAxes} from '../../site/city2d-hubs.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {createAccessMap} from './xl-map-02-b-access.mjs';
import {surveyAdministrativeRoads} from './xl-map-02-b-admin-road.mjs';
import {crossCitySourceCatalogue,buildTransitDependencies,compareTransitDependencies} from './xl-map-02-b-transit-dependencies.mjs';
const read=n=>JSON.parse(readFileSync(new URL('../../design/world/'+n,import.meta.url)));
test('existing cross-city line catalogue has original route IDs and shared rail alignment; no invented legacy path',()=>{
 const r=crossCitySourceCatalogue();
 assert.equal(r.lines.length,199);
 assert.equal(new Set(r.lines.map(l=>l.lineId)).size,199);
 const bus=r.lines.filter(l=>l.source==='runtime-national-road-polyline'),rail=r.lines.filter(l=>l.railAxis),unknown=r.lines.filter(l=>!l.path);
 assert.equal(bus.length,182);assert.equal(bus.length,roads.length);assert.equal(rail.length,11);assert.equal(unknown.length,6);
 assert.equal(new Set(r.lines.flatMap(l=>l.cityIds.filter(Boolean))).size,63);
 for(const l of bus)assert.deepEqual(l.path,routes.find(q=>q[3]===l.physicalId)[2]);
 for(const l of rail){
  const a=railAxes.find(x=>x.name===l.railAxis);
  assert(l.path.length>=Math.ceil(a.length/240));
  assert.deepEqual(l.path[0],[a.x/24000,a.y/24000]);
 }
 assert.equal(r.lines.find(l=>l.name==='G102').pathDigest,r.lines.find(l=>l.name==='K102').pathDigest);
 assert(unknown.every(l=>l.source==='catalogue-no-exact-path'&&l.pathDigest===null));
});
const supplied=process.env.XL_MAP_A_SEAM_MODULE?pathToFileURL(process.env.XL_MAP_A_SEAM_MODULE):new URL('./xl-map-02-a-manifest.mjs',import.meta.url);
test('actual lines trace original district boundaries/physical candidates and only changed local dependency fails preservation',{skip:!existsSync(supplied)&&!process.env.XL_MAP_A_SEAM_MODULE},async t=>{
 const a=await import(supplied.href),boundaries=read('administrative-boundaries.geojson'),manifest=a.createMapManifest({regions:read('regions.json'),boundaries,spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:'df9f7d64ef055fa51ee71226381734b749f8b79e'}),index=a.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest});
 const w=createAccessMap(),roadEvidence=surveyAdministrativeRoads(w,manifest.seams),args={boundaries,seams:manifest.seams,index,roadEvidence,designNetwork:read('transport-network.json')};
 const before=buildTransitDependencies(w,args),byShard=new Map(index.shards.map(x=>[x.districtId,x]));
 assert.equal(before.lines.length,199);assert.equal(before.designRail.length,93);assert(before.designRail.every(l=>l.source==='separate-design-rail-only'&&l.physicalId===null));
 const changedDistrict=before.lines.find(l=>l.pathDigest).districtIds[0];
 let matched=0,unknownCrossings=0,railProfiles=0,knownStations=0;
 for(const line of before.lines){
  assert.equal(line.operatingTransit,null);assert.equal(line.seatAvailability,null);assert.equal(line.fares,null);assert.equal(line.activationEligible,false);
  assert.equal(line.shardPins.length,line.districtIds.length);
  for(const pin of line.shardPins){
   const s=byShard.get(pin.districtId);assert.equal(s.digest,pin.digest);assert.equal(s.geometryRevision,pin.geometryRevision);assert.equal(s.navRevision,pin.navRevision);
  }
  for(const t of line.transitions){
   if(t.seamId)assert(line.seamPins.some(p=>p.seamId===t.seamId&&p.revision===t.seamRevision));
   if(t.status==='matching-local-road-hull-candidate'){matched++;assert.equal(t.physicalProof.routeId,line.physicalId);assert.equal(t.physicalProof.doorConnectionVerified,null)}
   if(t.status==='local-original-rail-profile'){railProfiles++;assert.equal(t.physicalProof.alignment,line.railAxis??line.physicalId);assert.equal(t.physicalProof.continuousPhysicalTrackVerified,false)}
   if(!t.seamId)unknownCrossings++;
  }
  for(const st of line.stops)if(st.point){
   knownStations++;assert.deepEqual(w.at(...st.point).stops[st.id].slice(0,2),st.point);
   assert.equal(st.boardingPermission,null);
  }
 }
 assert(matched>0&&unknownCrossings>0&&railProfiles>0&&knownStations>0);
 const change=structuredClone(index);change.pin.manifestDigest='candidate-local-edit-fixture';change.shards.find(s=>s.districtId===changedDistrict).navRevision='candidate-nav-changed';
 const after=buildTransitDependencies(w,{...args,index:change}),result=compareTransitDependencies(before,after);
 const affected=before.lines.filter(l=>l.pathDigest&&l.districtIds.includes(changedDistrict)).map(l=>l.lineId).sort();
 assert.deepEqual(result.changed.map(r=>r.lineId).sort(),affected);assert.equal(result.unknown.length,6);
 assert.equal(result.preserved.length,193-affected.length);assert.equal(result.activationEligible,false);
 const designDelta=compareTransitDependencies({lines:before.designRail},{lines:after.designRail});
 assert.equal(designDelta.changed.length,before.designRail.filter(l=>l.districtIds.includes(changedDistrict)).length);
 const stale=[{...roadEvidence[0],boundaryRevision:'old'},...roadEvidence.slice(1)];
 assert.throws(()=>buildTransitDependencies(w,{...args,roadEvidence:stale}),/stale/);
 t.diagnostic(`199 catalogue lines: ${matched} matching local road hull candidates, ${railProfiles} local rail profiles, ${unknownCrossings} unknown shared-edge transitions; ${knownStations} static stop points. ${affected.length} runtime path records invalidated by exact single-shard nav fixture, ${result.preserved.length} unchanged partial evidence, ${result.unknown.length} no exact path. 93 design-only rail records separate.`);
});
