import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccessMap,districtAccessInventory,localDoorAccess,compareDoorAccess} from './xl-map-02-b-access.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {width,originY} from '../../site/city2d-region.js';

test('all 296 actual district sample blocks have explicit road-access status; proved paths never cross obstacles',t=>{
  const w=createAccessMap(),rows=districtAccessInventory(w);
  assert.equal(rows.length,296);
  assert.equal(new Set(rows.map(r=>r.cityId)).size,63);
  assert.equal(new Set(rows.map(r=>r.stateId)).size,12);
  assert(rows.every(r=>r.coverage==='one-mapped-block'&&r.doors.length>0));
  const ids=new Set();
  for(const row of rows){
    const {i,j}=row.sample,tile=w.at(i*width+300,originY(j)+200);
    for(const d of row.doors){
      assert(!ids.has(d.id));ids.add(d.id);
      assert.deepEqual(d.origin,tile.stops[d.id].slice(0,2));
      if(d.status==='unverified'){assert.equal(d.path,null);continue}
      let start=d.origin;
      assert.equal(pedestrianRoadPlace(tile,...start),null);
      let length=0;
      for(let k=0;k<d.path.length;k++){
        const end=d.path[k],n=Math.hypot(end[0]-start[0],end[1]-start[1]);
        assert(n>0&&Number.isInteger(n));
        assert(end[0]===start[0]||end[1]===start[1]);
        for(let step=1;step<=n;step++){
          const p=start.map((v,j)=>v+(end[j]-v)*step/n);
          assert.equal(w.at(...p).key,tile.key);
          assert.equal(blocker('street',...p,w,true),undefined);
          if(step===n&&k===d.path.length-1)assert(pedestrianRoadPlace(tile,...p));
          else assert.equal(pedestrianRoadPlace(tile,...p),null);
        }
        length+=n;start=end;
      }
      assert.equal(d.distanceMetres,length/24);
    }
  }
  t.diagnostic(`${ids.size} distinct doors; ${rows.reduce((n,r)=>n+r.verifiedDoors,0)} local proofs; no claim of full building, network, or legal availability coverage`);
});
test('fresh map exact identities and evidence survive cache rebuild; changed checkpoints fail closed',()=>{
  const a=districtAccessInventory(createAccessMap()),b=districtAccessInventory(createAccessMap());
  assert.deepEqual(a,b);
  const before=a.flatMap(r=>r.doors),after=b.flatMap(r=>r.doors);
  assert.deepEqual(compareDoorAccess(before,after),[]);
  const d=after.find(d=>d.status==='local-road-edge');
  assert.deepEqual(compareDoorAccess([d],[{...d,origin:[d.origin[0]+1,d.origin[1]]}]),[{id:d.id,reason:'changed-origin-review-required'}]);
  assert.deepEqual(compareDoorAccess([d],[{...d,status:'unverified',path:null}]),[{id:d.id,reason:'lost-local-road-access'}]);
  assert.deepEqual(compareDoorAccess([d],[]),[{id:d.id,reason:'removed-door'}]);
  assert.throws(()=>compareDoorAccess([d],[d,d]),/duplicate/);
  const w=createAccessMap(),r=a[0],tile=w.at(r.sample.i*width+300,originY(r.sample.j)+200);
  assert.equal(localDoorAccess(w,tile,'unknown').status,'unverified');
  assert.throws(()=>localDoorAccess(w,tile,d.id,{nodeBudget:Infinity}),RangeError);
});
