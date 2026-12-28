// Explicit opt-in cross-owner regression; the ordinary A tests do not import
// unmerged C/D/B branches. Run with exact owner files from their current PRs in
// a temporary combined source tree. Never populate any real registry.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {manifest,map} from './xl-map-02-a-object-delta-fixture.mjs';
import {createDevelopmentMapObjectResolver} from './xl-map-02-a-objects.mjs';
import {districtSites} from '../../site/city2d-development.js';
import {capitals} from '../../site/city2d-cities.js';
import {federalAvenueBus} from '../../site/city2d-federal-bus.js';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {adaptResidentialPublicDirectory,adaptNonresidentialSurvey,adaptPublicAccessInventory,adaptSurveyedTransferEndpoints,
 readSourceRoadCatalogue,readSourceTransitMarkers,adaptDevelopmentObjects} from './xl-map-02-a-registry-sources.mjs';
const required=['XL_MAP_C_DIRECTORY','XL_MAP_C_NATIONAL_SOURCE','XL_MAP_C_COMMIT','XL_MAP_D_SURVEY','XL_MAP_D_COMMIT','XL_MAP_B_ACCESS','XL_MAP_B_TRANSFER','XL_MAP_B_COMMIT'];
for(const name of required)if(!process.env[name])throw Error('Exact owner input required: '+name);
const C=await import(process.env.XL_MAP_C_DIRECTORY),cn=await import(process.env.XL_MAP_C_NATIONAL_SOURCE);
const D=await import(process.env.XL_MAP_D_SURVEY),B=await import(process.env.XL_MAP_B_ACCESS),Bt=await import(process.env.XL_MAP_B_TRANSFER);
const regionRows=JSON.parse(fs.readFileSync(new URL('../../design/world/regions.json',import.meta.url)));
const designRows=JSON.parse(fs.readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url)));
const sourceRevision=manifest.sourceRevision;
test('exact original B/C/D public catalogue adapters, all 296 districts and source identity ambiguity',()=>{
 const samples=D.enumerateSurveySampleTiles(designRows).samples;
 const residentialRecords=cn.collectResidentialSurveyRecords(map,regionRows,samples).records;
 const directory=C.publicResidentialBuildingDirectory(map,residentialRecords);
 const survey=D.surveyNonresidential(map,designRows);
 const access=B.districtAccessInventory(map);
 assert.equal(directory.rows.length,11898);assert.equal(directory.unverified.length,0);
 assert.equal(survey.districts.flatMap(d=>d.buildings).length,12262);
 assert.equal(access.length,296);
 // Real published spec and metro gate endpoint; absent surveyed curb stable
 // ID is not invented. This intentionally does not run a second route proof.
 let endpoints=[];
 for(const s of federalAvenueBus.stops){
   const e=Bt.readTransferEndpoints(map,s.city,federalAvenueBus.key,s.name,capitals[s.city]?.name);
   if(e)endpoints.push(e);
 }
 const pin={world:manifest.world,revision:sourceRevision,manifestDigest:manifest.manifestDigest};
 const developmentResolver=createDevelopmentMapObjectResolver({manifest,map,ownerPin:{sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
 const development=adaptDevelopmentObjects(districtSites.map(x=>developmentResolver.resolveMapObject({...pin,id:x.id})),{sourceRevision,sourceCommit:sourceRevision});
 const cat=[
   adaptResidentialPublicDirectory(directory,{sourceRevision,sourceCommit:process.env.XL_MAP_C_COMMIT}),
   adaptNonresidentialSurvey(survey,{sourceRevision,sourceCommit:process.env.XL_MAP_D_COMMIT}),
   adaptPublicAccessInventory(access,{sourceRevision,sourceCommit:process.env.XL_MAP_B_COMMIT}),
   adaptSurveyedTransferEndpoints(endpoints,{sourceRevision,sourceCommit:process.env.XL_MAP_B_COMMIT}),
   readSourceRoadCatalogue(manifest),readSourceTransitMarkers(map,{sourceRevision}).catalogue,development
 ];
 const registry=createPublicMapRegistry({manifest,catalogues:cat,verifyCatalogue:c=>cat.includes(c)});
 const query=registry.pin(),summary=registry.summary(query);
 let sampledBuildings=0,sampledEntrances=0,conflicts=0;
 for(const c of [cat[0],cat[1],cat[2]])for(const r of c.records){
   const o=registry.readObject({...query,id:r.id,kind:r.kind});assert.ok(o);
   if(o.status==='ambiguous-owner-geometry-or-district'){conflicts++;assert.ok(!Object.hasOwn(o,'geometry'));continue;}
   assert.equal(o.activationEligible,false);assert.equal(o.formalRights,null);assert.equal(o.actualCapacity,null);
   assert.ok(!Object.hasOwn(o,'owner')&&!Object.hasOwn(o,'occupants')&&!Object.hasOwn(o,'room')&&!Object.hasOwn(o,'title'));
   if(r.kind==='building')sampledBuildings++;if(r.kind==='public-entrance')sampledEntrances++;
 }
 assert.ok(sampledBuildings>=24000);assert.ok(sampledEntrances>=23000);
 assert.equal(summary.counts['admin-district'],296);assert.equal(summary.counts['development-site'],252);
 for(const s of manifest.shards){
   const a=registry.readDistrict({...query,districtId:s.districtId,kind:'admin-district'}),b=registry.readDistrict({...query,districtId:s.districtId,kind:'building'});
   assert.equal(a.total,1);assert.ok(b.total>0,s.districtId);
 }
 assert.equal(registry.inspectId({...query,id:directory.rows[0].id}).status,'ambiguous-kind');
 console.log(JSON.stringify({ownerCommits:{C:process.env.XL_MAP_C_COMMIT,D:process.env.XL_MAP_D_COMMIT,B:process.env.XL_MAP_B_COMMIT},
   sourceResidential:directory.rows.length,sourceNonresidential:survey.districts.flatMap(d=>d.buildings).length,
   sourceAccessDistricts:access.length,sourceBTransferEndpoints:endpoints.length,counts:summary.counts,
   sourceClaimsReviewed:{sampledBuildings,sampledEntrances,conflicts},uniqueConflictCount:summary.conflictCount,registryDigest:query.registryDigest}));
});
