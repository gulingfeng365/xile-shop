import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccessMap} from './xl-map-02-b-access.mjs';
import {scanTransferFootwayCandidates} from './xl-map-02-b-transit-footway.mjs';
import {pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';

test('original station road points may have authored apron access but no automatic transfer is granted',t=>{
 const w=createAccessMap(),rows=scanTransferFootwayCandidates(w);
 assert.equal(rows.length,63);assert.equal(new Set(rows.map(r=>r.stateId)).size,12);
 let bus=0,metro=0,full=0,unknown=0,curb=0,lip=0,zebra=0;
 for(const r of rows){
  assert.equal(r.automaticTransfer,false);
  if(r.formalArrival!==undefined)assert.equal(r.formalArrival,false);
  if(!r.bus){unknown++;continue}
  bus+=Number(r.source.length>0);metro+=Number(r.target.length>0);
  for(const [endpoint,choices] of [[r.bus,r.source],[r.metro,r.target]]){
   const tile=w.at(...endpoint.point);
   for(const x of choices){
    assert.equal(x.requiresDynamicTrafficReview,true);
    assert.deepEqual(x.path[0],endpoint.point);assert.deepEqual(x.path.at(-1),x.point);
    assert.equal(pedestrianRoadPlace(tile,...x.point),null);
    assert.equal(blocker('street',...x.point,w,true),undefined);
    let ordinaryLength=0,road=0;
    for(let i=1;i<x.path.length;i++){
     const a=x.path[i-1],b=x.path[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(len));
     for(let k=0;k<=n;k++){
      const p=a.map((v,j)=>v+(b[j]-v)*k/n);
      assert.equal(w.at(...p).key,tile.key);assert.equal(blocker('street',...p,w,true),undefined);
      if(pedestrianRoadPlace(tile,...p)==='road'){road++;if(k)ordinaryLength+=len/n}
     }
    }
    assert.equal(x.roadSamples,road);
    if(x.kind==='original-painted-apron-short-lip-review'){lip++;assert(ordinaryLength<=24);assert.equal(pedestrianWalkingPenalty(tile,...x.point),0)}
    if(x.kind==='original-surveyed-curb-exit')curb++;
    if(x.kind==='original-surveyed-zebra-exit')zebra++;
   }
  }
  if(!r.proof){unknown++;assert.equal(r.status,'unverified');continue}
  full++;
  assert.equal(r.status,'footway-candidate-review-required');
  const p=r.proof;
  assert.deepEqual(p.path[0],p.from.point);assert.deepEqual(p.path.at(-1),p.to.point);
  for(let i=1;i<p.path.length;i++){
    const a=p.path[i-1],b=p.path[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));
    for(let k=0;k<=n;k++){
      const q=a.map((v,j)=>v+(b[j]-v)*k/n);
      assert.equal(blocker('street',...q,w,true),undefined);
      assert.notEqual(pedestrianRoadPlace(w.at(...q),...q),'road');
    }
  }
 }
 assert.equal(full+unknown,63);assert(bus>0&&metro>0&&lip>0);
 t.diagnostic(`${bus} bus and ${metro} metro endpoint apron candidates; ${full} bounded between-footway connections, ${unknown} unknown; ${lip} short-lip, ${curb} curb, ${zebra} marked-zebra helper candidates (none is approval)`);
});
