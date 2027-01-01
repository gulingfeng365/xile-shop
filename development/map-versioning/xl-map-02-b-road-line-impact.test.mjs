import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createAccessMap} from './xl-map-02-b-access.mjs';
import {surveyRoadShadowCandidates,roadShadowVisualPackage} from './xl-map-02-b-road-shadow.mjs';
import {surveyAdministrativeRoads} from './xl-map-02-b-admin-road.mjs';
import {buildTransitDependencies,crossCitySourceCatalogue,compareTransitDependencies} from './xl-map-02-b-transit-dependencies.mjs';
import {reviewRoadShadowLineImpact} from './xl-map-02-b-road-line-impact.mjs';
import {pixelsPerKm} from '../../site/city2d-grid.js';
const supplied=process.env.XL_MAP_A_SEAM_MODULE?pathToFileURL(process.env.XL_MAP_A_SEAM_MODULE):new URL('./xl-map-02-a-manifest.mjs',import.meta.url);
test('actual existing route catalogue includes original source geometry for local review',()=>{
 const c=crossCitySourceCatalogue();
 assert.equal(c.lines.filter(l=>l.pathDigest).length,193);assert.equal(c.lines.filter(l=>!l.pathDigest).length,6);
});
test('actual five shadow paint boxes trace exact original route/near-corridor impacts without changing source route pins',{skip:!existsSync(supplied)&&!process.env.XL_MAP_A_SEAM_MODULE},async t=>{
 const A=await import(supplied.href),B=await import(new URL('./xl-map-02-a-boundary.mjs',supplied).href),F=await import(new URL('./xl-map-02-a-object-delta-fixture.mjs',supplied).href),D=await import(new URL('./xl-map-02-a-object-delta.mjs',supplied).href),manifest=F.manifest;
 const index=A.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest}),locator=B.createCandidateBoundaryLocator(manifest);
 const w=createAccessMap(),boundaries=JSON.parse(readFileSync(new URL('../../design/world/administrative-boundaries.geojson',import.meta.url))),roadEvidence=surveyAdministrativeRoads(w,manifest.seams);
 const args={boundaries,seams:manifest.seams,index,roadEvidence},transit=buildTransitDependencies(w,args),pack=roadShadowVisualPackage(w,surveyRoadShadowCandidates(w),{index,locator,transit});
 const reports=reviewRoadShadowLineImpact(w,{operations:pack.operations,transit,index});
 assert.equal(reports.length,5);
 const source=new Map(crossCitySourceCatalogue().lines.map(l=>[l.lineId,l])),stats={};let shardOnly=0;
 for(const row of reports){
  assert.equal(row.activationEligible,false);assert.equal(row.physicalGeometryChanged,false);assert.equal(row.sourceOperationsChanged,false);
  assert.equal(row.unknownPath.length,6);
  assert.equal(row.impacted.length+row.shardOnly.length+row.unknownPath.length+row.outsideSourceEvidenceCount,199);
  shardOnly+=row.shardOnly.length;
  for(const i of row.impacted){
   assert.equal(i.actualVehicleConflictVerified,false);
   const s=source.get(i.lineId);assert.equal(s.pathDigest,i.sourcePathDigest);
   stats[i.relation]=(stats[i.relation]??0)+1;
   if(i.relation==='source-polyline-crosses-shadow-rectangle'){
    const [a,b]=s.path.slice(i.sourceSegmentIndex,i.sourceSegmentIndex+2).map(p=>p.map(v=>v*pixelsPerKm)),[x,y,width,height]=row.rectangle;
    assert(Math.min(a[0],b[0])<=x+width&&Math.max(a[0],b[0])>=x&&Math.min(a[1],b[1])<=y+height&&Math.max(a[1],b[1])>=y);
   }
  }
 }
 assert(Object.values(stats).reduce((a,b)=>a+b,0)>0&&shardOnly>0);
 // Actually stage the preview through A's existing object owner fixture.
 // The original physical objects and route source paths remain identical.
 const records=new Map(pack.operations.map(o=>[o.id,JSON.stringify(o.record)])),owner=(record,ctx)=>ctx.operation==='add-visual'?records.get(record.id)===JSON.stringify(record):F.owner(record,ctx);
 const store=D.createShadowObjectStore({manifest,baseSnapshot:F.base,verifyOwnerRecord:owner});
 const receipt=store.stageObjectDelta({expectedBaseDigest:F.base.snapshotDigest,requestId:'B-shadow-line-impact',operations:pack.operations,declaredDistricts:pack.declaredDistricts});
 assert(receipt.changes.every(c=>!c.physicalChanged&&c.visualChanged));
 const after=buildTransitDependencies(w,args),delta=compareTransitDependencies(transit,after);
 assert.equal(delta.changed.length,0);assert.equal(delta.preserved.length,193);assert.equal(delta.unknown.length,6);
 const stale=structuredClone(index);stale.shards.find(s=>s.districtId===pack.declaredDistricts[0]).digest='stale';
 assert.throws(()=>reviewRoadShadowLineImpact(w,{operations:pack.operations,transit,index:stale}),/stale overlay dependency/);
 t.diagnostic(JSON.stringify({relationCounts:stats,shardOnlyAcrossOverlays:shardOnly,unchangedStaticPathRecords:delta.preserved.length,unknownPathRecords:delta.unknown.length}));
});
