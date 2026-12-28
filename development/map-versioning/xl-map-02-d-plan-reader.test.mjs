import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {districtScenePolygons} from '../../site/city2d-district-infill-polygons.js';
import {surveyNonresidential} from './xl-map-02-d-survey.mjs';
import {exportNationalPlanArchives,createDistrictArchive} from './xl-map-02-d-plan-archive.mjs';
import {createCandidatePlanReader} from './xl-map-02-d-plan-reader.mjs';
const revision='df9f7d64ef055fa51ee71226381734b749f8b79e',sha=s=>createHash('sha256').update(s).digest('hex');
const map=expand(region(simulate(0)),0,()=>{});
const survey=surveyNonresidential(map,JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url),'utf8')));
const district=survey.districts.find(d=>d.buildings.some(b=>b.id==='road-964043736'));
// Dependency injection fixture for A reader contract; A actual integration is
// separately exercised against its exact branch. Disk archive is real map data.
const [, ,type,coordinates]=districtScenePolygons.find(d=>d[0]===district.district);
const payload={shardId:district.district,districtId:district.district,cityId:district.city,boundary:{type,coordinates}},mapShardDigest=sha(JSON.stringify(payload)),manifestDigest=sha('isolated-A-pin');
const readMapManifest=q=>q.districtId===district.district&&q.revision===revision&&q.manifestDigest===manifestDigest?{schema:'xl-map-02-shadow-index-v1',scope:'candidate-admin-index-only',world:'YD',districtId:q.districtId,pin:{sourceRevision:revision,manifestDigest},selectedCount:1,shards:[{...payload,digest:mapShardDigest}]}:null;
const boundaryLocator={world:'YD',revision,manifestDigest,checkRectangle:q=>({strictContainmentVerified:q.declaredDistricts[0]===district.district,areaSumMatchesRectangle:true,activationEligible:false,districtIds:q.declaredDistricts})};
const readMapShard=q=>q.shardId===district.district&&q.digest===mapShardDigest?payload:null;
test('actual map district disk archive cold read and hot cache; per-building SVG/JSON, cross-boundary and revision denied',async()=>{
 const out=mkdtempSync(join(tmpdir(),'xl-d-plan-reader-'));
 try{
  const m=exportNationalPlanArchives({map,survey,mapRevision:revision,outputDir:out,districtId:district.district}),json=readFileSync(join(out,'manifest.json'),'utf8');
  const reader=createCandidatePlanReader({archiveManifestJson:json,archiveManifestDigest:m.digest,readMapManifest,readMapShard,boundaryLocator,
   maxCachedDistricts:1,readArchive:({districtId})=>readFileSync(join(out,districtId+'.json'),'utf8')});
  const q={world:'YD',revision,manifestDigest,archiveManifestDigest:m.digest,mapShardDigest,districtId:district.district};
  const a=await reader.readDistrictIndex(q);assert.ok(a?.buildings.some(b=>b.buildingId==='road-964043736'));
  const first=reader.stats();assert.equal(first.archiveReads,1);assert.ok(first.archiveReadBytes>0);
  const b={...q,buildingId:'road-964043736',placement:'unplaced-alternative',level:1};
  const floor=await reader.readBuildingFloor({...b,format:'json'});assert.ok(floor?.payload.rooms.length);
  assert.equal(floor.placedInActualMap,false);assert.equal(floor.actualWalkabilityVerified,false);
  assert.ok((await reader.readBuildingFloor({...b,format:'svg'})).payload.startsWith('<svg'));
  const plan=await reader.readBuildingPlan(b);assert.equal(plan.plan.unplacedAlternative.levelPlans.length,2);assert.equal(plan.plan.existingPlateFloorPlans.length,0);assert.equal(plan.actualWalkabilityVerified,false);
  for(const bad of [{...b,revision:'stale'},{...b,mapShardDigest:sha('wrong')},{...b,districtId:'YD-FAKE'},{...b,placement:'existing-envelope'},{...b,buildingId:'another-building'},{...b,level:99}]){
   assert.equal(await reader.readBuildingFloor({...bad,format:'json'}),null);
  }
  const hot=reader.stats();assert.equal(hot.archiveReads,1);assert.ok(hot.cacheHits>=2);assert.equal(hot.mapShardReads,1);assert.equal(hot.rectangleChecks,first.rectangleChecks);assert.ok(hot.rectangleCacheHits>0);
  console.log(JSON.stringify({cold:first,hot}));
  const corrupt=createCandidatePlanReader({archiveManifestJson:json,archiveManifestDigest:m.digest,readMapManifest,readMapShard,boundaryLocator,
   readArchive:({districtId})=>readFileSync(join(out,districtId+'.json'),'utf8')+' '});
  assert.equal(await corrupt.readDistrictIndex(q),null);
 }finally{rmSync(out,{recursive:true,force:true})}
});
test('re-pinned archive still rejects a source building moved outside its district and fails changed A boundary',async()=>{
 const a=createDistrictArchive(map,district,revision);
 const target=a.archive.plans.find(p=>p.id==='road-964043736');
 // Deliberately adversarial isolated archive: recompute hashes after modifying
 // content; spatial scope must independently fail even with consistent hashes.
 target.sourceFootprintRectWorld=[0,0,100,100];
 const body=JSON.stringify(a.archive),digest=sha(body);
 const summary={...a.summary,digest};
 const raw=JSON.stringify({scope:'isolated-architecture-archive-manifest-v1',mapRevision:revision,completeNationalScope:false,districtCount:1,districts:[summary],formalWriteAuthorized:false});
 const reader=createCandidatePlanReader({archiveManifestJson:raw,archiveManifestDigest:sha(raw),readMapManifest,readMapShard,boundaryLocator,readArchive:()=>body});
 const q={world:'YD',revision,manifestDigest,archiveManifestDigest:sha(raw),mapShardDigest,districtId:district.district};
 assert.equal(await reader.readBuildingFloor({...q,buildingId:target.id,placement:'unplaced-alternative',level:1,format:'json'}),null);
 assert.ok((await reader.readDistrictIndex(q)).excludedBoundaryBuildings>0);
 const changed={...payload,boundary:{...payload.boundary,coordinates:[]}},changedDigest=sha(JSON.stringify(changed));
 const reader2=createCandidatePlanReader({archiveManifestJson:raw,archiveManifestDigest:sha(raw),
  readMapManifest:q=>{const r=readMapManifest(q);return r?{...r,shards:[{...r.shards[0],digest:changedDigest}]}:null},readMapShard:()=>changed,boundaryLocator,readArchive:()=>body});
 assert.equal(await reader2.readDistrictIndex({...q,mapShardDigest:changedDigest}),null);
});
