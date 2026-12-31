import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {mobilityOverlayAuthority as auth,openSealedMobilityOverlay,projectSealedMobilityDistrict,closeSealedMobilityOverlay} from './world63-national-life-mobility-overlay.mjs';
const [sourceDir,archiveDir,indexFile,outputFile,day1ArchiveDir,day1ProofFile]=process.argv.slice(2);
import {unpackMobilityLifeDay} from './world63-national-life-mobility-checkpoint.mjs';
import {child} from './offline-district-cycle/national-roster.mjs';
const root='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',closureHash='3d0c472f6c42fd2a69e8eb0d84c16bb26fc8b8ae0d651cf00264f69805aa2820',reportHash='9912ee6c982c1a6e065117d303d3d5dcf1018df94de57d31d8103cfa2d3bda2f';
const digest=b=>createHash('sha256').update(b).digest('hex'),read=p=>new Uint8Array(fs.readFileSync(p)),parse=b=>JSON.parse(new TextDecoder().decode(b));
const checked=(p,h)=>{const b=read(p);assert.equal(digest(b),h,p);return b};
const start=Date.now(),catalogueBytes=checked(path.join(sourceDir,'catalogue.json'),root),closureBytes=checked(path.join(archiveDir,closureHash),closureHash),reportBytes=checked(path.join(archiveDir,reportHash),reportHash);
const catalogue=parse(catalogueBytes),closure=parse(closureBytes),report=parse(reportBytes),index=parse(read(indexFile));
const pointer=index.find(([k])=>k.endsWith('/progress'));assert(pointer);
const progressBytes=checked(path.join(archiveDir,pointer[1].etag),pointer[1].etag),progress=parse(progressBytes);
assert.equal(progress.closedHash,closureHash);assert.equal(progress.reportHash,reportHash);assert.equal(progress.day,3);assert.equal(progress.epochId,'national-initial-world.formal.v2');assert.equal(progress.epochAt,1802479753842);
const scope={root,epochId:progress.epochId,epochAt:progress.epochAt,worldVersion:progress.worldVersion,processedWorldMs:progress.processedWorldMs};
const pin=await openSealedMobilityOverlay({scope,catalogueBytes,progressBytes,reportBytes,closureBytes},auth);assert(pin);
assert.equal(closure.entries.length,296);assert.equal(catalogue.rows.length,296);
const day1Seal='8a69ac003878232aa9f9386f5a3b501233d09073060150865f0401bf22c582d4',day1= parse(checked(path.join(day1ArchiveDir,day1Seal),day1Seal)),prior=parse(read(day1ProofFile)).aggregate;
assert.equal(prior.overlayDigest,'af7be65642a196e3aa868b051e6f071576198028fdd5e66eaea61d63b0423ef9');assert.equal(prior.completeMonth,false);assert.equal(pin.completeMonth,false);
let checkpointBytes=0,inputBytes=0,checkedStablePersons=0;const checkpointProof=createHash('sha256'),rosterProof=createHash('sha256');
for(const [i,entry] of closure.entries.entries()){const c=catalogue.rows[i];assert.equal(c.district,entry.district);const cp=checked(path.join(archiveDir,entry.hash),entry.hash),input=checked(path.join(sourceDir,'districts',entry.district+'.json'),c.digest);checkpointBytes+=cp.length;inputBytes+=input.length;checkpointProof.update(JSON.stringify([entry.district,entry.hash,c.digest])+'\n')}
const verifyMs=Date.now()-start;console.log(JSON.stringify({verifiedCheckpoints:296,verifiedDistrictInputs:296,checkpointBytes,inputBytes,verifyMs}));
const rows=[];
for(const [i,e] of closure.entries.entries()){
 const row=catalogue.rows[i],p1=day1.entries[i];assert.equal(p1.district,e.district);
 const priorState=await unpackMobilityLifeDay(checked(path.join(day1ArchiveDir,p1.hash),p1.hash),{root,day:1,plan:day1.plan},row);
 const currentBytes=read(path.join(archiveDir,e.hash)),nextState=await unpackMobilityLifeDay(currentBytes,{root,day:2,plan:closure.plan},row);
 // Original pre-month stock depends only on source catalogue, original opening bands,
 // immutable household ordinal/size/dwelling/settlement and child membership.
 // Verify every original resident's child flag did not change; no daily resampling.
 assert.equal(priorState.flags.length,row.population);assert.equal(nextState.flags.length,row.population);
 const bitHash=createHash('sha256'),mask=new Uint8Array(row.population);for(let j=0;j<row.population;j++){const b=priorState.flags[j]&child;assert.equal(nextState.flags[j]&child,b,'changed immutable adult/child composition');mask[j]=b}
 bitHash.update(mask);rosterProof.update(JSON.stringify([e.district,row.digest,bitHash.digest('hex')])+'\n');checkedStablePersons+=row.population;
 const v=await projectSealedMobilityDistrict(pin,{district:e.district,sourceBytes:read(path.join(sourceDir,'districts',e.district+'.json')),checkpointBytes:currentBytes},auth);assert(v,'project '+i);rows.push(v);if((i+1)%50===0)console.log('projected and stable roster checked',i+1)
}
const aggregate=await closeSealedMobilityOverlay(pin,rows,auth);assert(aggregate);assert.equal(aggregate.people,25000000);assert.equal(aggregate.households,13227834);assert.equal(aggregate.formalDebit,0);assert.equal(aggregate.writes,0);assert.equal(aggregate.authorizesMovement,false);assert.equal(aggregate.originalCommuteLegs,aggregate.scenarioCarLegs+aggregate.scenarioBusLegs+aggregate.scenarioWalkLegs);assert.equal(aggregate.originalClosingCash,aggregate.protectedCash+aggregate.scenarioTransportAllocation+aggregate.hypotheticalUnallocatedCash);
const stockKeys=['households','people','adults','tenureUnknownHouseholds','noCarHouseholds','oneCarHouseholds','twoCarHouseholds','scenarioVehicles','assumedCapitalValue'];for(const k of stockKeys)assert.equal(aggregate[k],prior[k],k);for(const [i,v] of aggregate.byIncome.entries())for(const k of stockKeys)assert.equal(v[k],prior.byIncome[i][k],v.group+' '+k);for(const kind of ['byHousing','bySettlement'])for(const name of Object.keys(aggregate[kind]))for(const k of stockKeys)assert.equal(aggregate[kind][name][k],prior[kind][name][k],kind+' '+name+' '+k);assert.equal(checkedStablePersons,25000000);
const proof={sourceRoot:root,productionDay2ClosureHash:closureHash,productionDay2ReportHash:reportHash,priorDay1Overlay:prior.overlayDigest,modelStockStable:true,stableRosterPersons:checkedStablePersons,stableRosterManifestDigest:rosterProof.digest('hex'),replayPointerHash:pointer[1].etag,verifiedCheckpoints:296,verifiedDistrictInputs:296,checkpointInputManifestDigest:checkpointProof.digest('hex'),checkpointBytes,inputBytes,verifyMs,projectionMs:Date.now()-start-verifyMs,modelOnly:true,unsigned:true,formalWrites:0,formalCarsRegistered:null,formalSales:null,formalPurchases:null,aggregate};
fs.writeFileSync(outputFile,JSON.stringify(proof));console.log(JSON.stringify({overlayDigest:aggregate.overlayDigest,cars:aggregate.scenarioVehicles,carLegs:aggregate.scenarioCarLegs,aggregationMs:Date.now()-start,aggregateBytes:fs.statSync(outputFile).size}));