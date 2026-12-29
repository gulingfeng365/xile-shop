import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {collectResidentialSurveyRecords} from './xl-map-02-c-national-source.mjs';
import {classifyNationalClearFourAddressHistoricalArchive,verifyNationalClearFourAddressHistoricalClassification} from './xl-map-02-c-clear-four-address-national.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url))),regions=read('regions.json');
const archiveDigest='81fee65c28b1ad0c0b8bf0e9820b94649224a27faf98a6161a2e69dda9794faa',owner='a77463e878875481d845e6e4afd225aa474b090f';
test('actual 296 district historic source archive, new independent clear geometry, no external road qualification asserted',{skip:process.env.CITY_NATIONAL!=='1'||!process.env.XL_MAP_C_HISTORICAL_CANDIDATE_ARCHIVE},async()=>{
 const sourcePath=process.env.XL_MAP_C_HISTORICAL_CANDIDATE_ARCHIVE;assert.equal(statSync(sourcePath).mode&0o777,0o600,'private old-key archive mode required');
 const archive=JSON.parse(readFileSync(sourcePath)),A=await import('./xl-map-02-a-manifest.mjs'),D=await import('./xl-map-02-d-survey.mjs');
 const map=expand(region(simulate(0)),0,()=>{}),design=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url))),records=collectResidentialSurveyRecords(map,regions,D.enumerateSurveySampleTiles(design).samples).records;
 const report=classifyNationalClearFourAddressHistoricalArchive(map,archive,records,{measurePolygon:A.measurePolygon,expectedArchiveDigest:archiveDigest,c42OwnerCommit:owner});
 assert.equal(report.rows.length,296);assert.equal(report.totals.historicalCandidateFloors,1716);assert.equal(report.totals.historicalReferenceRooms,6864);assert.equal(report.totals.historicalReferenceBeds,6864);assert.equal(report.totals.historicalObservedConflictFloors,1714);
 assert.ok(report.totals.newMathCandidateFloors>0);assert.ok(report.totals.commonEnvelopeCandidateBuildings>0);assert.equal(report.actualExternalRoadClearance,null);assert.equal(report.actualAvailable,null);assert.equal(report.actualActivationCount,0);
 assert.ok(verifyNationalClearFourAddressHistoricalClassification(report,report.summaryDigest,archiveDigest));assert.equal(verifyNationalClearFourAddressHistoricalClassification({...report,actualAvailable:0},report.summaryDigest,archiveDigest),false);
 assert.equal(verifyNationalClearFourAddressHistoricalClassification(report,'0'.repeat(64),archiveDigest),false);
 const raw=JSON.stringify(report);assert.ok(!raw.includes('homeId')&&!raw.includes('road-947021813')&&!raw.includes('candidateRect'));
 if(process.env.XL_MAP_C_CLEAR_FOUR_NATIONAL_EXPORT)writeFileSync(process.env.XL_MAP_C_CLEAR_FOUR_NATIONAL_EXPORT,JSON.stringify(report,null,2));
 console.log({summaryDigest:report.summaryDigest,totals:report.totals,actualRoadClearance:null,actualAvailable:null});
});
