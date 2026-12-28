import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccessMap,districtAccessInventory} from './xl-map-02-b-access.mjs';
import {scanCityTransfers,readTransferEndpoints,proveStaticTransfer} from './xl-map-02-b-transit-transfer.mjs';
import {stops} from '../../site/city2d-transit.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {territories} from '../../site/city2d-territories.js';
import {pixelsPerKm,metre} from '../../site/city2d-grid.js';
test('all 63 city samples use exact existing source bus berth and metro gate, checked static geometry only',t=>{
  const w=createAccessMap(),before=districtAccessInventory(w),known=[...stops.entries()],rows=scanCityTransfers(w),parents=new Map(territories.filter(t=>t.tier==='district').map(t=>[t.id,t.parentId]));
  assert.equal(rows.length,63);assert.equal(new Set(rows.map(r=>r.stateId)).size,12);
  let strict=0,roadOnly=0,unknown=0,blocks=0;
  for(const row of rows){
    assert(row.busSpecCandidates>0&&row.mappedMetroCandidates>0&&row.attempts.length<=4);
    if(!row.transfer){unknown++;assert.equal(row.status,'unverified');continue}
    const r=row.transfer;
    assert.equal(r.formalArrival,false);assert.equal(r.busOperation,null);assert.equal(r.metroOperation,null);assert.equal(r.boardingPermission,null);assert.equal(r.fares,null);
    const ends=readTransferEndpoints(w,row.city,r.bus.routeKey,r.bus.name,r.metro.name);
    assert.deepEqual({cityId:r.cityId,bus:r.bus,metro:r.metro},ends);
    assert.deepEqual(r.path[0],r.bus.point);assert.deepEqual(r.path.at(-1),r.metro.point);
    assert.deepEqual(w.at(...r.metro.point).stops[r.metro.id].slice(0,2),r.metro.point);
    assert.equal(w.at(...r.bus.point).key,r.bus.tileKey);
    let road=0,length=0;const trace=[];
    for(let j=1;j<r.path.length;j++){
      const a=r.path[j-1],b=r.path[j],d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(d);length+=d;
      for(let k=0;k<=n;k++){
        const p=a.map((v,i)=>v+(b[i]-v)*k/n),tile=w.at(...p);
        assert.equal(parents.get(districtAtKm(p.map(v=>v/pixelsPerKm))),row.cityId);
        assert.equal(blocker('street',...p,w,true),undefined);
        if(trace.at(-1)!==tile.key)trace.push(tile.key);
        if(pedestrianRoadPlace(tile,...p)==='road')road++;
      }
    }
    assert.deepEqual(trace,r.tileTrace);assert.equal(road,r.roadSamples);assert.equal(length/metre,r.distanceMetres);
    if(road){roadOnly++;assert.equal(row.status,'static-transfer-geometry-road-review-required')}
    else {strict++;assert.equal(row.status,'static-transfer-walking')}
    if(r.bus.tileKey!==r.metro.tileKey)blocks++;
  }
  assert.equal(strict+roadOnly+unknown,63);assert(roadOnly>0&&blocks>0);
  assert.deepEqual([...stops.entries()],known,'original stop registry untouched');
  assert.deepEqual(districtAccessInventory(w),before,'original map door data untouched');
  t.diagnostic(`63 cities: ${strict} strict off-road, ${roadOnly} static geometry requiring roadway review, ${unknown} unknown; ${blocks} cross-block transfers`);
});
test('fake bus/metro names, wrong city, tiny budgets never grant a transfer or service',()=>{
 const w=createAccessMap(),r=scanCityTransfers(w).find(row=>row.transfer),q=r.transfer;
 const base={city:r.city,routeKey:q.bus.routeKey,stopName:q.bus.name,metroName:q.metro.name};
 for(const changed of [{...base,city:(r.city+1)%63},{...base,routeKey:'invented-route'},{...base,stopName:'invented-stop'},{...base,metroName:'fake'},{...base,maxNodes:1}]){
  const f=proveStaticTransfer(w,changed);assert.equal(f.status,'unverified');assert.equal(f.path,null);assert.equal(f.boardingPermission,null);
 }
 assert.throws(()=>proveStaticTransfer(w,{...base,maxNodes:Infinity}),RangeError);
});
