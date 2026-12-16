import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditRuralCoverage} from './rural-coverage.mjs';
const input=JSON.parse(readFileSync(new URL('../../../design/world/regions.json',import.meta.url))).filter(r=>r.tier==='district').map(r=>({
 version:'v1',sourceRevision:'geo-reference-only',eventId:'coverage-'+r.id,worldMs:0,districtId:r.id,
 period:'fixture',residents:r.population,urban:r.urban,rural:r.rural,core:r.main,jobs:r.jobs,units:r.housingUnits
}));
test('candidate service graph conserves rural population without asserting capacity',()=>{
 const report=auditRuralCoverage(input,{diagnosticKm:{school:15}});
 assert.equal(report.districts.length,296);assert.equal(report.capacityKnown,false);
 const missed={school:0,clinic:0,busStop:0};
 for(const d of report.districts)for(const [kind,s] of Object.entries(d.services)){
  assert.equal(Object.values(s.counts).reduce((n,c)=>n+c.residents,0),d.ruralResidents);
  assert.equal(s.operationalCapacity,null);assert.equal(s.travelTime,null);
  assert.equal(s.counts.unmatchedProviderDistrict.settlements,0);
  assert.equal(s.counts.crossDistrict.settlements,0);
  missed[kind]+=s.counts.noRoadPath.settlements;
  if(kind==='school')assert.equal(s.threshold.within.residents+s.threshold.farther.residents+s.counts.noRoadPath.residents,d.ruralResidents);
  else assert.equal(s.threshold,null);
 }
 assert.deepEqual(missed,{school:468,clinic:1,busStop:1});
});
test('diagnostic thresholds are explicitly opt-in and validated',()=>{
 for(const bad of [null,{school:-1},{unknown:10},{school:'15'}])assert.throws(()=>auditRuralCoverage(input,{diagnosticKm:bad}),/diagnosticKm/);
});
