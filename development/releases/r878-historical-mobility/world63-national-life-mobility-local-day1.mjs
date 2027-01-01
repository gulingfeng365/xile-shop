import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {mobilityOverlayAuthority as auth,openSealedMobilityOverlay,projectSealedMobilityDistrict,closeSealedMobilityOverlay} from './world63-national-life-mobility-overlay.mjs';
const [sourceDir,archiveDir,indexFile,outputFile]=process.argv.slice(2);
const root='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',closureHash='8a69ac003878232aa9f9386f5a3b501233d09073060150865f0401bf22c582d4',reportHash='7dab0384e6ae7940e564c8f70a3998db34ed48714d3e85b7d649d4436be0d1b2';
const digest=b=>createHash('sha256').update(b).digest('hex'),read=p=>new Uint8Array(fs.readFileSync(p)),parse=b=>JSON.parse(new TextDecoder().decode(b));
const checked=(p,h)=>{const b=read(p);assert.equal(digest(b),h,p);return b};
const start=Date.now(),catalogueBytes=checked(path.join(sourceDir,'catalogue.json'),root),closureBytes=checked(path.join(archiveDir,closureHash),closureHash),reportBytes=checked(path.join(archiveDir,reportHash),reportHash);
const catalogue=parse(catalogueBytes),closure=parse(closureBytes),report=parse(reportBytes),index=parse(read(indexFile));
const pointer=index.find(([k])=>k.endsWith('/progress'));assert(pointer);
const progressBytes=checked(path.join(archiveDir,pointer[1].etag),pointer[1].etag),progress=parse(progressBytes);
assert.equal(progress.closedHash,closureHash);assert.equal(progress.reportHash,reportHash);assert.equal(progress.day,2);assert.equal(progress.epochId,'national-initial-world.formal.v2');assert.equal(progress.epochAt,1802479753842);
const scope={root,epochId:progress.epochId,epochAt:progress.epochAt,worldVersion:progress.worldVersion,processedWorldMs:progress.processedWorldMs};
const pin=await openSealedMobilityOverlay({scope,catalogueBytes,progressBytes,reportBytes,closureBytes},auth);assert(pin);
assert.equal(closure.entries.length,296);assert.equal(catalogue.rows.length,296);
let checkpointBytes=0,inputBytes=0;const checkpointProof=createHash('sha256');
for(const [i,entry] of closure.entries.entries()){const c=catalogue.rows[i];assert.equal(c.district,entry.district);const cp=checked(path.join(archiveDir,entry.hash),entry.hash),input=checked(path.join(sourceDir,'districts',entry.district+'.json'),c.digest);checkpointBytes+=cp.length;inputBytes+=input.length;checkpointProof.update(JSON.stringify([entry.district,entry.hash,c.digest])+'\n')}
const verifyMs=Date.now()-start;console.log(JSON.stringify({verifiedCheckpoints:296,verifiedDistrictInputs:296,checkpointBytes,inputBytes,verifyMs}));
const rows=[];for(const [i,e] of closure.entries.entries()){const v=await projectSealedMobilityDistrict(pin,{district:e.district,sourceBytes:read(path.join(sourceDir,'districts',e.district+'.json')),checkpointBytes:read(path.join(archiveDir,e.hash))},auth);assert(v,'project '+i);rows.push(v);if((i+1)%50===0)console.log('projected',i+1)}
const aggregate=await closeSealedMobilityOverlay(pin,rows,auth);assert(aggregate);assert.equal(aggregate.people,25000000);assert.equal(aggregate.households,13227834);assert.equal(aggregate.formalDebit,0);assert.equal(aggregate.writes,0);assert.equal(aggregate.authorizesMovement,false);assert.equal(aggregate.originalCommuteLegs,aggregate.scenarioCarLegs+aggregate.scenarioBusLegs+aggregate.scenarioWalkLegs);assert.equal(aggregate.originalClosingCash,aggregate.protectedCash+aggregate.scenarioTransportAllocation+aggregate.hypotheticalUnallocatedCash);
const proof={sourceRoot:root,productionDay1ClosureHash:closureHash,productionDay1ReportHash:reportHash,replayPointerHash:pointer[1].etag,verifiedCheckpoints:296,verifiedDistrictInputs:296,checkpointInputManifestDigest:checkpointProof.digest('hex'),checkpointBytes,inputBytes,verifyMs,projectionMs:Date.now()-start-verifyMs,modelOnly:true,unsigned:true,formalWrites:0,aggregate};
fs.writeFileSync(outputFile,JSON.stringify(proof));console.log(JSON.stringify({overlayDigest:aggregate.overlayDigest,cars:aggregate.scenarioVehicles,carLegs:aggregate.scenarioCarLegs,aggregationMs:Date.now()-start,aggregateBytes:fs.statSync(outputFile).size}));