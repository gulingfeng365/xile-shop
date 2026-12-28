import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSurvey,assessFloorProposal} from './xl-map-02-d-survey.mjs';
import {programmes,assessProgramme,assessDistrictProgrammes} from './xl-map-02-d-programme.mjs';
test('functional rooms, circulation and equipment allocations conserve proposed floor area',()=>{
 for(const floors of Object.values(programmes)){
  const footprintM2=Math.max(...floors.map(f=>f.grossM2));
  const result=assessFloorProposal({footprintM2,floors});
  assert.ok(result);
  assert.equal(result.verifiedOperatingCapacity,null);
 }
});
test('explicit industrial and terminal programme needs cannot be satisfied by visual height',()=>{
 const industrial=assessProgramme({id:'fixture',use:'office',sector:7,footprintM2:137.5,mappedLevels:8});
 assert.equal(industrial.programme,'industrial');assert.ok(industrial.scenarioFootprintShortfallM2>0);
 assert.equal(industrial.crossParcelReviewNeeded,true);assert.equal(industrial.actualFunctionalFit,null);
 const airport=assessProgramme({id:'fixture',use:'civic',terminalMode:'航空',footprintM2:120});
 assert.equal(airport.programme,'airport');assert.equal(airport.actualOperatingCapacity,null);
});
test('Batched actual sampled map covers all districts and distinguishes mapped envelope vs candidate floor programmes',()=>{
 const rows=assessDistrictProgrammes(buildSurvey());
 assert.equal(rows.length,296);
 assert.equal(new Set(rows.map(row=>row.city)).size,63);
 const all=rows.flatMap(d=>d.programmeRows),by={};
 for(const r of all){assert.equal(r.actualOperatingCapacity,null);assert.equal(r.actualFunctionalFit,null);
   const s=by[r.programme]??={count:0,insufficient:0};s.count++;s.insufficient+=Number(r.candidateGroundEnvelopeInsufficient);}
 for(const k of ['school','clinic','hospital','industrial','logistics','terminal','airport'])assert.ok(by[k]?.insufficient>0,k);
 assert.ok(rows.every(d=>d.programmeRows.length));
 console.log(JSON.stringify({programmes:by,sampled:all.length,insufficient:rows.reduce((n,d)=>n+d.insufficientEnvelopeCount,0)}));
});
