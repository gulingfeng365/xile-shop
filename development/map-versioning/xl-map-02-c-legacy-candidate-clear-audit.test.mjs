import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';import {tmpdir} from 'node:os';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {collectResidentialSurveyRecords} from './xl-map-02-c-national-source.mjs';
import {createResidentialCandidateArchive,createCandidateCapacityExport} from './xl-map-02-c-candidate-archive.mjs';
import {auditLegacyCompactCandidateFloor,auditLegacyCompactCandidateArchive,verifyLegacyCompactCandidateClearAudit} from './xl-map-02-c-legacy-candidate-clear-audit.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const oldPins={mapRevision:'df9f7d64ef055fa51ee71226381734b749f8b79e',fixtureScope:'shared-national-source',A:'43b524e5efba81c25aa181e002cfb50ec9cb4c84',B:'9c1d5e1ff7685e0d3f44a3f0d31f9aa52f3bc278',D:'025961aeeabdd789c3e0b16f415252e9f1035378',C:'a6a58d4d0e904c27b651549a89ad652ca7d179cb'};
const regions=read('regions.json'),designRows=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url)));
const archiveDigest='81fee65c28b1ad0c0b8bf0e9820b94649224a27faf98a6161a2e69dda9794faa',capacityDigest='5131774ffa0f39260f1333b97b94a58a645efde523b84f0b26cbfda11411e822';
test('historical worldwide compact candidate clear reference uses actual original geometry and exact owner archive pins',{skip:!process.env.CITY_NATIONAL},async()=>{
 const A=await import('./xl-map-02-a-manifest.mjs'),AB=await import('./xl-map-02-a-boundary.mjs'),B=await import('./xl-map-02-b-access.mjs'),D=await import('./xl-map-02-d-survey.mjs');
 const map=expand(region(simulate(0)),0,()=>{}),manifest=A.createMapManifest({regions,boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:oldPins.mapRevision});
 const records=collectResidentialSurveyRecords(map,regions,D.enumerateSurveySampleTiles(designRows).samples).records;
 const archive=createResidentialCandidateArchive(map,regions,records,{sourcePins:oldPins,boundaryLocator:AB.createCandidateBoundaryLocator(manifest),localDoorAccess:B.localDoorAccess});
 assert.equal(archive.manifest.digest,archiveDigest);
 const cap=createCandidateCapacityExport(archive);assert.equal(cap.exportDigest,capacityDigest);
 if(process.env.XL_MAP_C_OLD_CAPACITY_EXPORT)assert.deepEqual(cap,JSON.parse(readFileSync(process.env.XL_MAP_C_OLD_CAPACITY_EXPORT)));
 const f=archive.districts.find(d=>d.district==='YD-SY-02-D01').data.buildings.find(b=>b.door==='road-947021813').floors[0],one=auditLegacyCompactCandidateFloor(f,A.measurePolygon);
 assert.equal(one.counts.shortfallRooms,4);assert.ok(one.referenceAreaEvidence.every(r=>r.clearReferenceM2===14.625));assert.equal(one.actualRights,null);
 const bad=structuredClone(f);bad.worldGeometry.parts.find(p=>p.kind==='private-studio').geometry.coordinates[0][1][0]+=1;
 assert.equal(auditLegacyCompactCandidateFloor(bad,A.measurePolygon).counts.unknownRooms,4);
 assert.throws(()=>auditLegacyCompactCandidateFloor({...f,sourceCandidateBedPlaces:5},A.measurePolygon),/mapping/);
 const report=auditLegacyCompactCandidateArchive(archive,{measurePolygon:A.measurePolygon,expectedArchiveDigest:archiveDigest});
 assert.equal(report.totals.referenceFloors,1716);assert.equal(report.totals.referenceRooms,6864);assert.equal(report.totals.referenceBeds,6864);
 assert.equal(report.totals.shortfallRooms+report.totals.qualifiedRooms+report.totals.unknownRooms,6864);
 assert.equal(report.totals.historicalObservedConflictFloors,1714);assert.ok(verifyLegacyCompactCandidateClearAudit(report,report.summaryDigest,archiveDigest));
 assert.equal(verifyLegacyCompactCandidateClearAudit({...report,actualAvailable:0},report.summaryDigest,archiveDigest),false);
 assert.equal(verifyLegacyCompactCandidateClearAudit(report,'0'.repeat(64),archiveDigest),false);
 assert.ok(!JSON.stringify(report).includes('homeId')&&!JSON.stringify(report).includes('road-947021813'));
 // Optional private isolated handoff to follow-on mathematical candidate test.
 // Never write private old keys/polygons into the repository or a serving index.
 if(process.env.XL_MAP_C_HISTORICAL_CANDIDATE_ARCHIVE_EXPORT){const p=resolve(process.env.XL_MAP_C_HISTORICAL_CANDIDATE_ARCHIVE_EXPORT);if(dirname(p)!==resolve(tmpdir()))throw Error('private archive must be isolated temporary file');writeFileSync(p,JSON.stringify(archive),{flag:'wx',mode:0o600});}
 if(process.env.XL_MAP_C_LEGACY_CLEAR_EXPORT)writeFileSync(process.env.XL_MAP_C_LEGACY_CLEAR_EXPORT,JSON.stringify(report,null,2));
 console.log({summaryDigest:report.summaryDigest,archiveDigest,totals:report.totals});
});
