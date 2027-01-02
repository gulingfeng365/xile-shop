import assert from 'node:assert/strict';
import test from 'node:test';
import {buildQinglanPlan,validateVisualCandidate,renderQinglanPreview} from './xl-map-02-f-qinglan.mjs';
const a=buildQinglanPlan();
test('all Qinglan districts, original hub IDs and model population are retained',()=>{
 assert.equal(a.rows.length,6);assert.equal(a.planningPopulation,1000000);
 assert.equal(new Set(a.rows.map(r=>r.hub.id)).size,6);
 assert.equal(a.rows.reduce((n,r)=>n+r.planningPopulation,0),a.planningPopulation);
 assert.equal(a.rows.reduce((n,r)=>n+r.plannedSettlementIds.length,0),436);
 assert.equal(a.rows.flatMap(r=>r.settlementCoverage).length,436);
 assert.equal(a.rows.flatMap(r=>r.settlementCoverage).filter(s=>s.requiresSurvey).length,431);
 for(const r of a.rows)assert.deepEqual(r.settlementCoverage.map(s=>s.settlementId),r.plannedSettlementIds);
 assert.equal(a.formalPopulation,null);assert.equal(a.formalCapacity,null);
});
test('actual map witnesses and candidate colors keep geometry/door identity unchanged',()=>{
 assert.deepEqual(a.scope,{districts:6,streetWitnesses:6,settlementCentres:436,exactSettlementBindings:5,mappedDoorCount:14});
 assert.equal(new Set(a.rows.map(r=>r.witness.geometry.key)).size,6);
 assert.equal(new Set(a.rows.flatMap(r=>r.witness.geometry.lots.map(q=>q.id))).size,14);
 for(const row of a.rows){assert.ok(validateVisualCandidate(row));assert.ok(row.witness.geometry.roadSamples.every(x=>x==='road'));
   assert.ok(row.witness.geometry.lots.every(q=>q.widthM>0&&q.depthM>0&&q.door.every(Number.isFinite)));
   const tampered=structuredClone(row);tampered.witness.geometry.lots[0].door[0]++;assert.equal(validateVisualCandidate(tampered),false);
   const changed=structuredClone(row);changed.visualCandidate.formalRightsChanged=true;assert.equal(validateVisualCandidate(changed),false);
 }
});
test('district-specific proposals, deterministic report and local plan SVG',()=>{
 assert.equal(a.rows[0].visualCandidate.role,'old-centre-mixed-use');
 assert.equal(a.rows[4].visualCandidate.role,'modern-subcentre');
 assert.ok(a.rows.some(r=>r.visualCandidate.role==='wetland-service-town'));
 assert.ok(a.rows.some(r=>r.visualCandidate.role==='industry-and-logistics-town'));
 assert.deepEqual(buildQinglanPlan(),a);
 const svg=renderQinglanPreview(a); assert.equal((svg.match(/<circle /g)||[]).length,126);
 assert.equal((svg.match(/block \d+/g)||[]).length,6);
});

test('all six actual adjacent 3x3 windows have independent geometry seam witnesses',()=>{
 const n=a.rows.map(r=>r.localNeighborhood);
 const blocks=n.flatMap(x=>x.blocks);
 assert.equal(blocks.length,54);assert.equal(new Set(blocks.map(b=>b.geometry.key)).size,54);
 const edges=n.flatMap(x=>x.edges);
 assert.equal(edges.length,72);
 assert.ok(edges.every(e=>e.roadGeometryContinuous&&e.witness.length===2&&!e.serviceVerified));
 const lots=blocks.flatMap(b=>b.geometry.lots);
 assert.equal(lots.length,126);assert.ok(lots.every(l=>l.collisionAreaM2>0&&l.collisionFootprint));
 assert.equal(lots.filter(l=>l.approachClear===true).length,90);
 assert.equal(lots.filter(l=>l.approachClear===null).length,36); // no authority fabricated
});
