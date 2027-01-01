import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccessMap,districtAccessInventory} from './xl-map-02-b-access.mjs';
import {scanWalkingSeams,proveWalkingSeam} from './xl-map-02-b-seams.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm,metre} from '../../site/city2d-grid.js';
test('all 12 states, 63 cities and 296 district sample blocks get four actual neighboring walking-seam outcomes',t=>{
 const w=createAccessMap(),prior=districtAccessInventory(w),rows=scanWalkingSeams(w),counts={};
 assert.equal(rows.length,296);assert.equal(new Set(rows.map(r=>r.cityId)).size,63);assert.equal(new Set(rows.map(r=>r.stateId)).size,12);
 for(const row of rows){
  assert.equal(row.edges.length,4);
  for(const e of row.edges){
   const key=e.status==='unverified'?e.reason:e.status;
   counts[key]=(counts[key]??0)+1;
   assert.equal(e.formalArrival,false);assert.equal(e.operatingTransit,null);
   if(e.status==='unverified'){assert.equal(e.path,null);continue}
   assert.deepEqual(e.path[0],e.from.point);assert.deepEqual(e.path.at(-1),e.to.point);
   assert.equal(e.from.tileKey,row.sample.key);assert.equal(e.to.tileKey,e.targetTile);
   assert.deepEqual(w.at(...e.from.point).stops[e.from.id].slice(0,2),e.from.point);
   assert.deepEqual(w.at(...e.to.point).stops[e.to.id].slice(0,2),e.to.point);
   const seen=new Set(),districts=new Set([e.from.districtId,e.to.districtId]);let road=0,length=0;
   for(let i=1;i<e.path.length;i++){
    const a=e.path[i-1],b=e.path[i],d=Math.hypot(a[0]-b[0],a[1]-b[1]),n=Math.ceil(d);
    length+=d;
    for(let k=0;k<=n;k++){
     const p=a.map((v,j)=>v+(b[j]-v)*k/n),tile=w.at(...p);
     assert([e.from.tileKey,e.to.tileKey].includes(tile.key));
     assert(districts.has(districtAtKm(p.map(v=>v/pixelsPerKm))));
     assert.equal(blocker('street',...p,w,true),undefined);
     if(pedestrianRoadPlace(tile,...p)==='road')road++;
     seen.add(tile.key);
    }
   }
   assert.equal(seen.size,2);
   assert.equal(e.distanceMetres,length/metre);
   assert.equal(e.unmarkedRoadSamples,road);
   assert.equal(e.status,e.unmarkedRoadSamples?'static-geometry-seam-road-approval-required':'static-walking-seam');
  }
 }
 assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),296*4);
 assert(counts['static-walking-seam']>0);assert(counts['static-geometry-seam-road-approval-required']>0);
 assert.deepEqual(districtAccessInventory(w),prior,'old mapped doors unchanged');
 t.diagnostic(JSON.stringify(counts));
});
test('stale/mismatched/remote exact doors and too-small search budgets do not advertise a walking seam',()=>{
 const w=createAccessMap(),r=scanWalkingSeams(w,{maxDirections:1}),e=r.flatMap(x=>x.edges).find(x=>x.status==='static-walking-seam');
 assert(e);
 const failed=[{from:{...e.from,id:'__proto__'},to:e.to},{from:{...e.from,point:[e.from.point[0]+1,e.from.point[1]]},to:e.to},{from:{...e.from,districtId:'YD'},to:e.to},
  {from:e.from,to:e.from},{from:e.from,to:e.to,maxNodes:1}];
 for(const f of failed){const q=proveWalkingSeam(w,f);assert.equal(q.status,'unverified');assert.equal(q.path,null)}
 assert.throws(()=>proveWalkingSeam(w,{...e,maxNodes:Infinity}),RangeError);
 assert.throws(()=>scanWalkingSeams(w,{maxDirections:5}),RangeError);
});
