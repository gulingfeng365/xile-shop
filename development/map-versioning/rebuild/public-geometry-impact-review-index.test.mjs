import assert from 'node:assert/strict';import {gunzipSync} from'node:zlib';
import{createPublicGeometryImpactReviewIndex}from'./public-geometry-impact-review-index.mjs';
const contained=(b,x,y)=>b!==null&&x>=b[0]&&y>=b[1]&&x<=b[0]+b[2]&&y<=b[1]+b[3];
const kind={B:0,D:1,P:2},cmp=(a,b)=>kind[a.kind]-kind[b.kind]||(a.publicId<b.publicId?-1:a.publicId>b.publicId?1:0);
export function verifyActualPublicGeometryImpactIndex(inputs){
 const idx=createPublicGeometryImpactReviewIndex(inputs),manifest=JSON.parse(inputs.ownerManifestBytes),s=idx.summary;
 assert.equal(s.publicDistricts,296);assert.equal(s.publicChangeRecords,23994);assert.equal(s.existingPublicObjectKeys,18568);assert.equal(s.newUnassignedParkingGeometry,5426);assert.equal(s.publicLotsWithExistingChange,3539);assert.equal(s.sourceRouteReferenceRecords,6043);assert(s.mayRejectPositionSave===false&&s.mayFreezeMovement===false&&s.mayRelocate===false&&s.actualPrivateOwnerCount===null);
 let actualCentreChecks=0,brutePointChecks=0,lotQueries=0,routeRows=0,originalKeys=0,planningKeys=0;
 for(const m of manifest.shards){const doc=JSON.parse(gunzipSync(inputs.readStateGzip(m.state)));
  for(const row of doc.districts){const d=row.district,byPlot=new Map(),sample=[];for(const x of row.changes){if(!byPlot.has(x[2]))byPlot.set(x[2],[]);byPlot.get(x[2]).push(x);
    for(const [bounds,old] of [[x[3],true],[x[4],false]]){if(bounds===null)continue;const [a,b,w,h]=bounds,px=Math.floor(a+w/2),py=Math.floor(b+h/2);const r=idx.publicCoordinate(d,px,py);assert(r.hits.some(v=>v.kind===x[0]&&v.publicId===x[1]&&(old?v.matchesOldConservativeBounds:v.matchesNewConservativeBounds)));assert(r.exactPhysicalClearanceProven===false&&r.mayRejectPositionSave===false);actualCentreChecks++;}
  }
  for(const [k,rows]of byPlot){const r=idx.publicLot(d,k);assert.equal(r.changes.length,rows.length);assert.deepEqual(new Set(r.existingPublicReviewKeys.map(v=>v.join('\0'))),new Set(rows.filter(x=>x[3]!==null).map(x=>x[0]+'\0'+x[1])));assert.deepEqual(new Set(r.newPlanningKeys),new Set(rows.filter(x=>x[3]===null).map(x=>x[1])));originalKeys+=r.existingPublicReviewKeys.length;planningKeys+=r.newPlanningKeys.length;lotQueries++;if(r.changes[0]?.oldConservativeBounds){r.changes[0].oldConservativeBounds[0]=-1;assert.notEqual(idx.publicLot(d,k).changes[0].oldConservativeBounds[0],-1);}}
  for(const j of new Set([0,Math.floor(row.changes.length/2),row.changes.length-1])){const x=row.changes[j];if(!x)continue;for(const q of [x[3],x[4]])if(q){sample.push([Math.ceil(q[0]),Math.ceil(q[1])],[Math.floor(q[0]+q[2]),Math.floor(q[1]+q[3])],[Math.floor(q[0]-1),Math.floor(q[1]-1)]);}}
  for(const [x,y]of sample){const actual=idx.publicCoordinate(d,x,y).hits,expect=row.changes.filter(r=>contained(r[3],x,y)||contained(r[4],x,y)).map(r=>({kind:r[0],publicId:r[1],originalPlotId:r[2],matchesOldConservativeBounds:contained(r[3],x,y),matchesNewConservativeBounds:contained(r[4],x,y),unassignedNewParkingGeometry:r[0]==='P'&&r[3]===null})).sort(cmp);assert.deepEqual(actual,expect);brutePointChecks++;}
  const rr=idx.districtRouteReview(d);assert.deepEqual(rr.originalSourceLocators,row.retainedReferenceLocators);assert.deepEqual(rr.originalStreetReviewIds,row.streetReviewIds);assert(rr.exactActualRouteClearanceProven===false);routeRows++;
 }}
 assert.equal(originalKeys,18568);assert.equal(planningKeys,5426);assert.equal(routeRows,296);
 const flip=x=>{const a=Buffer.from(x);a[0]^=1;return a};assert.throws(()=>createPublicGeometryImpactReviewIndex({...inputs,ownerManifestBytes:flip(inputs.ownerManifestBytes)}));assert.throws(()=>createPublicGeometryImpactReviewIndex({...inputs,readStateGzip:s=>flip(inputs.readStateGzip(s))}));
 assert.throws(()=>idx.publicCoordinate('nonexistent-district',0,0));assert.throws(()=>idx.publicCoordinate(manifest.shards[0].state,NaN,0));assert.throws(()=>idx.publicLot('nonexistent-district','public-key'));
 return {...s,originalAndNewBoundsCentreChecks:actualCentreChecks,independentBrutePointChecks:brutePointChecks,publicLotQueries:lotQueries,originalKeysReturned:originalKeys,unassignedPlanningKeysReturned:planningKeys,routeDistrictRows:routeRows,negativeChecks:5};
}
