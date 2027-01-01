import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccessMap,districtAccessInventory} from './xl-map-02-b-access.mjs';
import {reviewRoadFacingDoors} from './xl-map-02-b-door-review.mjs';
import {verifyRecoveryDependency,reviewRecoveryDependencies} from './xl-map-02-b-recovery.mjs';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';

test('every candidate has an independently checked local recovery dependency, not a migrated saved pose',t=>{
 const w=createAccessMap(),before=districtAccessInventory(w),r=reviewRecoveryDependencies(w),c=reviewRoadFacingDoors(w);
 assert.equal(r.recoveries.length,c.filter(d=>d.candidate).length);
 assert.equal(r.blocked.length,c.filter(d=>!d.candidate).length);
 const proved=r.recoveries.filter(d=>d.status==='geometry-only');
 assert(proved.length>0);
 for(const p of proved){
  assert.equal(p.formalArrival,false);
  assert(p.requires.includes('original-saved-pose-owner'));
  assert(p.requires.includes('dynamic-traffic-and-crossing'));
  let start=p.prior,left=false;
  const tile=w.at(...start);
  assert.deepEqual(tile.stops[p.id].slice(0,2),start);
  for(const end of p.path){
   assert(end[0]===start[0]||end[1]===start[1]);
   const n=Math.ceil(Math.hypot(end[0]-start[0],end[1]-start[1]));
   for(let j=1;j<=n;j++){
    const s=start.map((v,i)=>v+(end[i]-v)*j/n);
    assert.equal(w.at(...s).key,p.tileKey);
    assert.equal(districtAtKm(s.map(v=>v/pixelsPerKm)),p.districtId);
    assert.equal(blocker('street',...s,w,true),undefined);
    if(!pedestrianRoadPlace(tile,...s))left=true;else assert.equal(left,false);
   }
   start=end;
  }
  assert.deepEqual(start,p.candidate);
  assert.equal(left,true);
 }
 for(const d of r.blocked){
  assert.equal(d.reason,'stone');
  assert.equal(blocker('street',...d.point,w,true),d.reason);
  assert(d.unitOffset>=9&&d.unitOffset<=48);
 }
 assert.deepEqual(districtAccessInventory(w),before,'all old entrance coordinates remain unchanged');
 t.diagnostic(`${proved.length}/${r.recoveries.length} static egress paths, ${r.blocked.length} stone blockers; zero authorized relocations`);
});
test('untrusted stale/cross-domain/foreign candidate coordinates cannot grant recovery',()=>{
 const w=createAccessMap(),r=reviewRoadFacingDoors(w).find(x=>x.candidate);
 for(const forged of [{...r,id:'unknown-door'},{...r,districtId:'YD'},{...r,prior:[r.prior[0]+1,r.prior[1]]},{...r,candidate:[r.candidate[0]+700,r.candidate[1]]},{...r,wall:[0,0]}]){
  const a=verifyRecoveryDependency(w,forged);
  assert.equal(a.status,'unverified');assert.equal(a.path,null);assert.equal(a.formalArrival,false);
 }
});
