import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
if(!process.env.BASELINE_SITE)throw Error('BASELINE_SITE must reference exact R530 public site checkout');
const baseline=name=>import(pathToFileURL(resolve(process.env.BASELINE_SITE,name)));
const {expand}=await baseline('city2d-roam.js');const {region,simulate}=await baseline('city2d-region.js');
import {districtAtKm,surveyDistrictSettlements} from './world63-pop-district-place-survey.mjs';
import {seats} from '../../site/city2d-nation-data.js';
const rows=JSON.parse(readFileSync(new URL('world63-pop-district-settlement-candidate.json',import.meta.url),'utf8'));
test('formal R530 map exact public topology vs all 296 district design hubs and five largest samples',()=>{
 const map=expand(region(simulate(0)),0,()=>{});
 for(const seat of seats){const d=districtAtKm(seat.center);assert.ok(d,seat.id);assert.ok(rows.some(r=>r[0]===d&&r[1]===seat.id))}
 const report=surveyDistrictSettlements(map,rows),ds=report.districts;
 assert.equal(ds.length,296);assert.equal(ds.reduce((n,d)=>n+d.population,0),25000000);assert.equal(ds.filter(d=>d.existingAtlasCenters>0).length,63);assert.equal(ds.reduce((n,d)=>n+d.existingAtlasCenters,0),4410);
 const missing=ds.filter(d=>d.existingAtlasCenters===0),existing=missing.filter(d=>d.actualSamples.some(s=>s.residences.length)),road=missing.filter(d=>d.designExpansion.some(s=>s.roadHint));
 assert.equal(missing.length,233);assert.equal(report.formalPopulationWrites,0);assert.equal(report.formalTitleWrites,0);assert.ok(ds.every(d=>d.designExpansion.every(x=>x.proposedHousingCapacity==null)));
 const stats={districts:ds.length,atlasDistricts:63,existingAtlasCenters:4410,modelPopulation:25000000,formalListedHousingUnits:ds.reduce((n,d)=>n+d.listedUnits.length,0),
 listedVisibleResidential:ds.reduce((n,d)=>n+d.listedUnits.filter(x=>x.visibleResidential).length,0),listedDoorApproaches:ds.reduce((n,d)=>n+d.listedUnits.filter(x=>x.approachVerified).length,0),
 listedDistricts:ds.filter(d=>d.listedUnits.length).length,missingDistricts:missing.length,missingDistrictsWithPhysicalResidentialSample:existing.length,
 missingDistrictsWithVerifiedLocalFacilityRoute:missing.filter(d=>d.actualSamples.some(s=>s.reachable.length)).length,missingDistrictsWithDesignRoadHint:road.length,
 modelPointSamples:ds.reduce((n,d)=>n+d.designExpansion.length,0),invalidOrWater:ds.reduce((n,d)=>n+d.designExpansion.filter(s=>s.status==='invalid-or-water-candidate').length,0),sampledDryTiles:ds.reduce((n,d)=>n+d.actualSamples.length,0)};
 console.log(JSON.stringify(stats));if(process.env.SETTLEMENT_SURVEY_OUTPUT)writeFileSync(process.env.SETTLEMENT_SURVEY_OUTPUT,JSON.stringify({stats,...report}));
});
