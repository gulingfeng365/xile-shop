import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildQinglanOverview} from './xl-map-02-f-overview.mjs';
const o=buildQinglanOverview(),raw=JSON.parse(readFileSync(new URL('../../design/world/administrative-boundaries.geojson',import.meta.url)));
test('actual six candidate administrative polygons, full source centers, water and route catalogue',()=>{
 assert.deepEqual(o.coverage,{districts:6,settlementCentres:436,exactSettlementBindings:5,mappedBlockWitnesses:54,rivers:2,transportRoutes:33});
 for(const d of o.districts){
  const geo=raw.features.find(f=>f.id===d.id).geometry;
  assert.deepEqual(d.boundaryParts,geo.type==='Polygon'?[geo.coordinates]:geo.coordinates);
  assert.ok(d.settlements.every(s=>s.districtSampleMatch&&!s.formalAddress));
  assert.equal(d.blocks.length,9);
 }
 assert.equal(new Set(o.districts.flatMap(d=>d.settlements.map(s=>s.id))).size,436);
 assert.ok([...o.rivers,...o.routes].every(r=>!r.verifiedOperational));
 assert.equal(o.formalTransportCapacity,null);assert.equal(o.activationEligible,false);
});
