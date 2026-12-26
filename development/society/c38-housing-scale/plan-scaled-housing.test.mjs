import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {fromApprovedSelection,planHousingScope,planBothHousingScopes} from './plan-scaled-housing.mjs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const a=read('/tmp/c38-historical-eligible-housing.json'),inputs={mapStock:read('/tmp/c38-actual-housing-stock-map.json'),formalStock:read('/tmp/c38-formal-housing-market-stock.json'),geo:read('/tmp/r535-housing-next-sites.json'),largeSiteProof:read('/tmp/c38-urban-superblock-proof.json'),designLoads:read('/tmp/c38-district-design-service-load.json'),candidateRoadBuildings:read('/tmp/c38-road-preserved-housing-proof.json')};
test('verified complete historical and separately admitted households, existing capacity and legal stock distinctly counted',()=>{
 const p=planBothHousingScopes(a,inputs);
 assert.equal(p.historical.stat.populationInScope,24379202);assert.equal(p.historical.stat.historicalHouseholds,12728581);
 assert.equal(p.admitted600k.stat.populationInScope,600000);assert.equal(p.admitted600k.stat.historicalHouseholds,317487);
 assert.equal(p.historical.stat.minimumIndependentNewUnitsIfAllFormalOffersLawfullyAssigned,12726692);assert.equal(p.admitted600k.stat.minimumIndependentNewUnitsIfAllFormalOffersLawfullyAssigned,315598);
 for(const r of [p.historical,p.admitted600k]){assert.equal(r.records.length,296);assert.equal(r.stat.knownFormalOfferedListings,1889);assert.equal(r.stat.existingPhysicalModelRooms,30544);assert.equal(r.stat.formalHousingRightsAssigned,0);assert.equal(r.stat.formalWrites,0);assert.equal(r.stat.actualLegalDeficit,null);assert.ok(r.records.every(d=>d.existing.availableToThisPopulation===null&&d.legalActualDeficit===null&&d.actualServiceCapacity===null));assert.ok(r.stat.mixedDensityLandKm2<r.stat.lowRiseLandKm2);}
});
test('separately verified future selection reuses same capacity algorithm and rejects unverified scope or invented formal availability',()=>{
 const newSelection={source:'verified-historical-c38-selected-households',selectionHash:'a'.repeat(64),sourceHash:a.sourceHash,people:600000,households:317487,districts:a.districts.map(d=>({district:d.district,people:d.admitted600k.people,households:d.admitted600k.households,bySize:d.admitted600k.bySize})),actualResidenceAssigned:false,sourceHouseholdsAreHistorical:true,addedPopulation:0,writes:0};
 assert.throws(()=>fromApprovedSelection(newSelection,{expectedSelectionHash:'b'.repeat(64),expectedPeople:600000}));
 const scope=fromApprovedSelection(newSelection,{expectedSelectionHash:'a'.repeat(64),expectedPeople:600000});const p=planHousingScope(scope,inputs);assert.equal(p.stat.grossIndependentUnitDemand,317487);
 assert.throws(()=>planHousingScope(scope,{...inputs,mapStock:{...inputs.mapStock,additionalMapModels:[{...inputs.mapStock.additionalMapModels[0],geometryRoomCapacity:20}]}}),/falsely registered/);
 assert.throws(()=>planHousingScope({...scope,people:600001},inputs),/conservation/);
 assert.throws(()=>planHousingScope(scope,{...inputs,formalStock:{...inputs.formalStock,rows:inputs.formalStock.rows.map((r,i)=>i?r:{...r,offered:r.catalogue+1})}}),/catalogue mismatch/);
});
