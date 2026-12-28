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
import {generateSpecializedDistrictPlans} from './xl-map-02-d-specialized-programmes.mjs';
import {exportSpecializedPlanArchives} from './xl-map-02-d-specialized-archive.mjs';
import {createCandidatePlanReader} from './xl-map-02-d-plan-reader.mjs';
const revision='df9f7d64ef055fa51ee71226381734b749f8b79e',sha=s=>createHash('sha256').update(s).digest('hex'),manifestDigest=sha('isolated-A-pin');
const map=expand(region(simulate(0)),0,()=>{}),design=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url),'utf8'));
const result=generateSpecializedDistrictPlans(map,surveyNonresidential(map,design));
const refs=new Map(districtScenePolygons.map(([districtId,cityId,type,coordinates])=>{
 const p={shardId:districtId,districtId,cityId,boundary:{type,coordinates}};
 return [districtId,{p,digest:sha(JSON.stringify(p))}];
}));
const readMapManifest=q=>{const r=refs.get(q.districtId);return r&&q.manifestDigest===manifestDigest?{schema:'xl-map-02-shadow-index-v1',scope:'candidate-admin-index-only',world:'YD',districtId:q.districtId,pin:{sourceRevision:revision,manifestDigest},selectedCount:1,shards:[{...r.p,digest:r.digest}]}:null};
const readMapShard=q=>refs.get(q.shardId)?.digest===q.digest?refs.get(q.shardId).p:null;
// Explicit fixture A boundary checker; actual A integration is separate.
const boundaryLocator={world:'YD',revision,manifestDigest,checkRectangle:q=>({strictContainmentVerified:true,areaSumMatchesRectangle:true,activationEligible:false,districtIds:q.declaredDistricts}),
 locatePoint:()=>({status:'unique-candidate-district',districtId:'YD-XL-XLC-YX'})};
test('all 296 specialized sidecars serialize separately and single-building queries retain source kind; cache invalidates only changed district',async()=>{
 const out=mkdtempSync(join(tmpdir(),'xl-d-specialized-reader-'));
 try{
  const m=exportSpecializedPlanArchives({result,mapRevision:revision,outputDir:out}),json=readFileSync(join(out,'manifest.json'),'utf8');
  assert.equal(m.districtCount,296);assert.equal(m.districts.reduce((n,r)=>n+r.baselineSampledBuildings,0),12262);assert.equal(m.districts.reduce((n,r)=>n+r.buildingCount,0),1954);
  assert.equal(m.districts.reduce((n,r)=>n+r.legacyInteractionCount,0),1);
  const overlay=new Map(),readArchive=q=>overlay.get(q.digest)??readFileSync(join(out,q.districtId+'.json'),'utf8');
  const reader=createCandidatePlanReader({archiveManifestJson:json,archiveManifestDigest:m.digest,readMapManifest,readMapShard,boundaryLocator,readArchive,maxCachedDistricts:2});
  const q=districtId=>({world:'YD',revision,manifestDigest,archiveManifestDigest:m.digest,mapShardDigest:refs.get(districtId).digest,districtId});
  const firstId='YD-XL-XLC-YX',otherId='YD-QL-01-D01',first=q(firstId),other=q(otherId);
  const a=await reader.readDistrictIndex(first),b=await reader.readDistrictIndex(other);
  assert.equal(a.archiveKind,'specialized-additive');assert.ok(b);
  assert.equal(a.legacyInteractions[0].objectId,'shop');assert.equal(a.legacyInteractions[0].physicalFootprintM2,null);
  const school=await reader.readBuildingPlan({...first,buildingId:'road-964043736',placement:'unplaced-alternative'});
  assert.equal(school.plan.classification.key,'primary-school');
  assert.equal(school.plan.sourceKind,'baseline-specialization');assert.equal(school.actualWalkabilityVerified,false);
  const legacy={...first,buildingId:'shop',placement:'unplaced-alternative',level:1,format:'svg'};
  assert.equal(await reader.readBuildingFloor(legacy),null);
  assert.ok((await reader.readLegacyInteractionFloor(legacy)).payload.startsWith('<svg'));
  assert.equal(await reader.readLegacyInteractionFloor({...legacy,districtId:otherId,mapShardDigest:other.mapShardDigest}),null);
  assert.equal(await reader.readBuildingPlan({...other,buildingId:'road-964043736',placement:'unplaced-alternative'}),null);
  const before=reader.stats();assert.equal(before.archiveReads,2);
  // Modify one isolated archive candidate label only. This proves cache
  // invalidation behavior, not a changed formal map or construction.
  const next=JSON.parse(json),entry=next.districts.find(r=>r.districtId===firstId),archive=JSON.parse(readFileSync(join(out,firstId+'.json'),'utf8'));
  archive.plans.find(p=>p.id==='road-964043736').classification.source='isolated-refresh-test';
  const changedJson=JSON.stringify(archive),changedDigest=sha(changedJson);
  overlay.set(changedDigest,changedJson);entry.digest=changedDigest;
  const nextJson=JSON.stringify(next),nextDigest=sha(nextJson);
  const refresh=reader.refreshArchiveManifest({json:nextJson,digest:nextDigest,expectedPriorDigest:m.digest});
  assert.deepEqual(refresh.changedDistricts,[firstId]);assert.equal(refresh.unchangedDistricts,295);
  assert.equal(reader.stats().invalidations,1);
  assert.equal(await reader.readDistrictIndex(first),null);
  assert.ok(await reader.readDistrictIndex({...other,archiveManifestDigest:nextDigest}));
  assert.equal(reader.stats().archiveReads,2);
  assert.ok(await reader.readDistrictIndex({...first,archiveManifestDigest:nextDigest}));
  assert.equal(reader.stats().archiveReads,3);
  assert.throws(()=>reader.refreshArchiveManifest({json,digest:m.digest,expectedPriorDigest:m.digest}),/stale/);
  console.log(JSON.stringify({specializedPhysical:1954,legacy:1,manifestDigest:m.digest,cold:before,afterOneDistrictRefresh:reader.stats()}));
 }finally{rmSync(out,{recursive:true,force:true})}
});
test('simultaneous cold reads of one exact archive coalesce; refresh pin change during I/O is rejected',async()=>{
 const d=result.districts.find(d=>d.districtId==='YD-XL-XLC-YX');
 const out=mkdtempSync(join(tmpdir(),'xl-d-specialized-concurrent-'));
 try{
  const m=exportSpecializedPlanArchives({result,mapRevision:revision,outputDir:out,districtId:d.districtId}),json=readFileSync(join(out,'manifest.json'),'utf8');
  let reads=0;const reader=createCandidatePlanReader({archiveManifestJson:json,archiveManifestDigest:m.digest,readMapManifest,readMapShard,boundaryLocator,
    readArchive:async q=>{reads++;await new Promise(r=>setTimeout(r,10));return readFileSync(join(out,q.districtId+'.json'),'utf8')}});
  const q={world:'YD',revision,manifestDigest,archiveManifestDigest:m.digest,mapShardDigest:refs.get(d.districtId).digest,districtId:d.districtId};
  const all=await Promise.all(Array.from({length:8},()=>reader.readDistrictIndex(q)));
  assert.ok(all.every(Boolean));assert.equal(reads,1);assert.equal(reader.stats().coalescedArchiveReads,7);
  assert.equal(reader.stats().cachedArchiveBytes,Buffer.byteLength(readFileSync(join(out,d.districtId+'.json'),'utf8')));
  const next=JSON.parse(json);next.districts[0].genericFallbackBuildings++;const raw=JSON.stringify(next),digest=sha(raw);
  const first=reader.refreshArchiveManifest({json:raw,digest,expectedPriorDigest:m.digest});assert.equal(first.changedDistricts.length,1);
  const inflight=reader.readDistrictIndex({...q,archiveManifestDigest:digest});
  await new Promise(r=>setTimeout(r,1));
  reader.refreshArchiveManifest({json,digest:m.digest,expectedPriorDigest:digest});
  assert.equal(await inflight,null);
 }finally{rmSync(out,{recursive:true,force:true})}
});
