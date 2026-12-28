import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {resolve} from 'node:path';
import {mobilityOverlayAuthority as auth,mobilityOverlayPolicy,openSealedMobilityOverlay,projectSealedMobilityDistrict,closeSealedMobilityOverlay} from './world63-national-life-mobility-overlay.mjs';
const catalogue=process.env.WORLD63_MOBILITY_CATALOGUE,sources=process.env.WORLD63_MOBILITY_SOURCE_DIR,archive=process.env.WORLD63_MOBILITY_ARCHIVE_DIR,pointer=process.env.WORLD63_MOBILITY_PROGRESS_SHA;
const enabled=Boolean(catalogue&&sources&&archive&&pointer);
const read=path=>new Uint8Array(fs.readFileSync(path)),parse=bytes=>JSON.parse(new TextDecoder().decode(bytes));
test('policy immutable and private owner gate',async()=>{
 assert.ok(Object.isFrozen(mobilityOverlayPolicy.incomeOwnershipPermille));
 assert.ok(Object.isFrozen(mobilityOverlayPolicy.settlementAdjustment));
 assert.equal(await openSealedMobilityOverlay({},Symbol()),null);
 assert.equal(await closeSealedMobilityOverlay({},[],auth),null);
});
test('actual complete sealed original day: all 296 districts; exact ownership assumptions, budget/trips and authority boundaries',{skip:!enabled},async()=>{
 const progressBytes=read(resolve(archive,pointer)),progress=parse(progressBytes),scope={root:progress.root,epochId:progress.epochId,epochAt:progress.epochAt,worldVersion:progress.worldVersion,processedWorldMs:progress.processedWorldMs};
 const input={scope,catalogueBytes:read(catalogue),progressBytes,reportBytes:read(resolve(archive,progress.reportHash)),closureBytes:read(resolve(archive,progress.closedHash))};
 assert.equal(await openSealedMobilityOverlay({...input,scope:{...scope,root:'f'.repeat(64)}},auth),null);
 const pin=await openSealedMobilityOverlay(input,auth);assert.ok(pin);
 const {entries}=parse(input.closureBytes);
 const rowInput=entry=>({district:entry.district,sourceBytes:read(resolve(sources,entry.district+'.json')),checkpointBytes:read(resolve(archive,entry.hash))});
 const first=rowInput(entries[0]),bad=first.sourceBytes.slice();bad[0]^=1;
 assert.equal(await projectSealedMobilityDistrict(pin,{...first,sourceBytes:bad},auth),null);
 assert.equal(await projectSealedMobilityDistrict(pin,{...first,checkpointBytes:read(resolve(archive,entries[1].hash))},auth),null);
 assert.equal(await projectSealedMobilityDistrict({...pin},first,auth),null);
 const result=await projectSealedMobilityDistrict(pin,first,auth);assert.ok(result);
 assert.deepEqual(await projectSealedMobilityDistrict(pin,first,auth),result);
 const rows=[result];
 for(const entry of entries.slice(1)){const v=await projectSealedMobilityDistrict(pin,rowInput(entry),auth);assert.ok(v,entry.district);rows.push(v)}
 assert.equal(await closeSealedMobilityOverlay(pin,[{...rows[0]},...rows.slice(1)],auth),null);
 assert.equal(await closeSealedMobilityOverlay(pin,[rows[0],...rows.slice(0,-1)],auth),null);
 const report=await closeSealedMobilityOverlay(pin,rows,auth);assert.ok(report);
 assert.equal(report.people,25000000);assert.equal(report.households,13227834);assert.equal(report.tenureUnknownHouseholds,13227834);
 assert.equal(report.originalCommuteLegs,report.scenarioCarLegs+report.scenarioBusLegs+report.scenarioWalkLegs);
 assert.equal(report.originalClosingCash,report.protectedCash+report.scenarioTransportAllocation+report.hypotheticalUnallocatedCash);
 assert.equal(report.formalDebit,0);assert.equal(report.writes,0);assert.equal(report.actualRegisteredVehicles,null);assert.equal(report.actualDriverLicences,null);assert.equal(report.authorizesMovement,false);
 assert.equal(report.completeMonth,pin.sourceDay%30===0);
 console.log(JSON.stringify({root:report.sourceRoot,day:report.sourceDay,seal:report.sourceSeal,digest:report.overlayDigest,households:report.households,people:report.people,cars:report.scenarioVehicles,carLegs:report.scenarioCarLegs,allocation:report.scenarioTransportAllocation}));
});
