import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createAccessMap,districtAccessInventory} from './xl-map-02-b-access.mjs';
import {surveyRoadShadowCandidates,roadShadowVisualPackage} from './xl-map-02-b-road-shadow.mjs';
import {surveyAdministrativeRoads} from './xl-map-02-b-admin-road.mjs';
import {buildTransitDependencies} from './xl-map-02-b-transit-dependencies.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,localFootwaySpan,onRoad,layout,roadCenter,throughLane} from '../../site/city2d-streets.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {transitSize} from '../../site/city2d-vehicles.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm,metre} from '../../site/city2d-grid.js';
const w=createAccessMap(),before=districtAccessInventory(w);
let report;
function getReport(){return report??=surveyRoadShadowCandidates(w)}
const model=transitSize['公交'].slice(0,2).map(v=>v/2);
const district=p=>districtAtKm(p.map(v=>v/pixelsPerKm));
function sweep(a,b,visit){const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]));for(let k=0;k<=n;k++)visit(a.map((v,i)=>n?v+(b[i]-v)*k/n:v))}
test('actual 34 stone-blocked facades and 65 road-review seams yield explicit checked candidate geometry or remain blocked',t=>{
 const r=getReport(),facades=r.facades,crossings=r.crossings;
 assert.equal(facades.length,34);assert.equal(crossings.length,65);
 let f=0,p=0,e=0;
 for(const x of facades){
  assert.equal(x.activationEligible,false);
  const tile=w.at(...x.prior);
  assert.deepEqual(tile.stops[x.id].slice(0,2),x.prior);
  if(!x.geometry){assert.equal(x.status,'blocked');continue}
  f++;
  assert.equal(x.status,'alternate-facade-review-required');assert.equal(x.originalBuildingApertureVerified,false);
  const [u,v,width,height]=x.geometry.rectangle;
  assert(width>0&&height>0&&Math.min(width,height)<=2*metre);
  for(let i=0;i<=width;i+=1)for(let j=0;j<=height;j+=1){
   const q=[u+i,v+j];
   assert.equal(w.at(...q).key,tile.key);assert.equal(district(q),x.districtId);assert.equal(blocker('street',...q,w,true),undefined);
  }
  assert.equal(x.roadAccess.status,'local-road-edge');
 }
 for(const x of crossings){
  assert.equal(x.activationEligible,false);
  const {from,to}=x.originalEndpoints;
  assert.deepEqual(w.at(...from.point).stops[from.id].slice(0,2),from.point);
  assert.deepEqual(w.at(...to.point).stops[to.id].slice(0,2),to.point);
  if(x.status==='existing-marked-route-candidate'){
   e++;assert.equal(x.geometry,null);assert.deepEqual(x.route.path[0],from.point);assert.deepEqual(x.route.path.at(-1),to.point);
   for(let i=1;i<x.route.path.length;i++)sweep(x.route.path[i-1],x.route.path[i],q=>{assert.equal(blocker('street',...q,w,true),undefined);assert.notEqual(pedestrianRoadPlace(w.at(...q),...q),'road')});
   continue;
  }
  if(!x.geometry){assert.equal(x.status,'blocked');continue}
  p++;
  const g=x.geometry,[u,v,width,height]=g.rectangle,horizontal=g.axis==='horizontal',tile=w.at(u+width/2,v+height/2),L=layout(tile);
  assert.equal(g.proposedNetWidthMetres,2);assert.equal(horizontal?width:height,48);
  assert.equal(g.retainsExistingRoadGeometry,true);assert.equal(g.retainsStaticBusWidthMetres,2*model[1]/metre);
  assert(g.existingRoadWidthMetres>=5&&g.existingRoadWidthMetres<=12.5);
  for(let i=0;i<=width;i+=2)for(let j=0;j<=height;j+=2){
   const q=[u+i,v+j];assert.equal(w.at(...q).key,g.tileKey);assert.equal(district(q),g.districtId);assert.equal(blocker('street',...q,w,true),undefined);
  }
  for(const q of g.footwayEnds){assert.equal(pedestrianRoadPlace(tile,...q),null);assert.equal(blocker('street',...q,w,true),undefined)}
  assert(localFootwaySpan(tile,g.axis,g.along,-1)&&localFootwaySpan(tile,g.axis,g.along,1));
  const offsets=g.existingRoadWidthMetres*metre>240?[-108,-36,36,108]:[-36,36],heading=horizontal?0:Math.PI/2;
  for(const offset of offsets)for(let s=-48;s<=48;s+=2){
   const a=g.along+s,across=horizontal?(Math.abs(offset)===36?throughLane(tile,a,Math.sign(offset)):L.cy+offset):roadCenter(tile,a)+offset;
   const q=horizontal?[tile.x+a,tile.y+across]:[tile.x+across,tile.y+a];
   assert(onRoad(w.at(...q),...q));assert(clearDriveHull(w,model,...q,offset>0?heading:heading+Math.PI));
  }
  if(!x.route)assert.equal(x.status,'shadow-crossing-only-route-unverified');
 }
 assert(f>0&&p>0&&e>0);assert.deepEqual(districtAccessInventory(w),before);
 t.diagnostic(`${f}/34 same-facade exterior alternatives; ${e} existing finer-grid routes, ${p} exact paint geometry candidates only among 65; none changes original stop or gives rights`);
});
const supplied=process.env.XL_MAP_A_SEAM_MODULE?pathToFileURL(process.env.XL_MAP_A_SEAM_MODULE):new URL('./xl-map-02-a-manifest.mjs',import.meta.url);
test('actual A object delta stages only isolated paint preview dependencies, not existing physical objects',{skip:!existsSync(new URL('./xl-map-02-a-object-delta.mjs',supplied))&&!process.env.XL_MAP_A_SEAM_MODULE},async t=>{
 const A=await import(supplied.href),B=await import(new URL('./xl-map-02-a-boundary.mjs',supplied).href),D=await import(new URL('./xl-map-02-a-object-delta.mjs',supplied).href),F=await import(new URL('./xl-map-02-a-object-delta-fixture.mjs',supplied).href),manifest=F.manifest;
 const index=A.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest}),locator=B.createCandidateBoundaryLocator(manifest);
 const boundaries=JSON.parse(readFileSync(new URL('../../design/world/administrative-boundaries.geojson',import.meta.url)));
 const transit=buildTransitDependencies(w,{boundaries,seams:manifest.seams,index,roadEvidence:surveyAdministrativeRoads(w,manifest.seams)});
 const pack=roadShadowVisualPackage(w,getReport(),{index,locator,transit});
 assert(pack.operations.length>0);assert(pack.operations.every(o=>o.operation==='add-visual'&&o.record.layer==='visual'&&!o.record.appearance.activationEligible));
 const expected=new Map(pack.operations.map(o=>[o.id,JSON.stringify(o.record)]));
 const owner=(record,ctx)=>ctx.operation==='add-visual'?expected.get(record.id)===JSON.stringify(record):F.owner(record,ctx);
 const store=D.createShadowObjectStore({manifest,baseSnapshot:F.base,verifyOwnerRecord:owner});
 const request={expectedBaseDigest:F.base.snapshotDigest,requestId:'B-isolated-only-shadow-road-paint',operations:pack.operations,declaredDistricts:pack.declaredDistricts};
 const receipt=store.stageObjectDelta(request);
 assert.equal(receipt.activationEligible,false);assert(receipt.changes.every(c=>!c.physicalChanged&&c.visualChanged));
 assert.equal(receipt.unchangedDistricts.length,296-pack.declaredDistricts.length);
 for(const p of F.base.objects)assert.deepEqual(store.readObject({snapshotDigest:receipt.candidateSnapshotDigest,id:p.id}),p);
 for(const op of pack.operations){
  const created=store.readObject({snapshotDigest:receipt.candidateSnapshotDigest,id:op.id});
  assert.deepEqual(created.geometry,op.record.geometry);assert.deepEqual(created.appearance,op.record.appearance);
  assert.equal(store.readObject({snapshotDigest:receipt.rollbackSnapshotDigest,id:op.id}),null);
 }
 const bad=structuredClone(index);bad.pin.manifestDigest='stale';
 assert.throws(()=>roadShadowVisualPackage(w,getReport(),{index:bad,locator,transit}),/pin mismatch/);
 t.diagnostic(`${pack.operations.length} local visual review overlays, ${pack.declaredDistricts.length} exact declared shards, ${F.base.objects.length} original physical records unchanged`);
});
