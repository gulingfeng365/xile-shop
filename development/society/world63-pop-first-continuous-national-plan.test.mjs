import {test} from 'node:test';import assert from 'node:assert/strict';import {makeNationwideFirstContinuationPlan,readNationwideFirstContinuationPlan,firstContinuousNationalPlanAuthority as A} from './world63-pop-first-continuous-national-plan.mjs';
const H=n=>n.toString(16).padStart(64,'0'),req={realMs:100000,throughWorldMs:180010000,maxPartitions:24};
function rows(){const all=[];let ordinal=1,i=0;for(let d=0;d<296;d++)for(let j=0;j<(d<138?5:4);j++){
 const count=i<1134?454:453,reserved=i===1321?1:0,first=ordinal,last=ordinal+count-1;
 all.push({epochId:'fixture-epoch',epochAt:1,manifestId:H(1),sourceIdentityRoot:H(2),allocationHash:H(3),baseRangePlanHash:H(4),appendTrancheId:H(5),originDistrict:'fixture-'+String(d).padStart(3,'0'),firstOrdinal:first,lastOrdinal:last,receiptId:H(i+100),stateId:H(i+10000),stateHash:H(6),approvalHash:H(7),priorTickHash:H(8),initializationApprovalId:'fixture-init',priorActivityApprovalId:'fixture-prior',initializationWorldMs:1000,throughWorldMs:7201000,priorSequence:1,initializedCount:count-reserved,reservedCount:reserved,activeCount:count-reserved,overlayCount:reserved,worldVersion:7,processedWorldMs:180010000,priorExpiresRealMs:50000});ordinal=last+1;i++;
 }return all}
test('exact 600k conservation and deterministic per-district job plans, no approval',async()=>{
 const v=await makeNationwideFirstContinuationPlan(rows(),req),b=await makeNationwideFirstContinuationPlan(rows(),req);
 assert.equal(v.ok,true);assert.equal(v.manifestDigest,b.manifestDigest);assert.equal(v.approvedCount,600000);assert.equal(v.initialized,599999);assert.equal(v.reserved,1);assert.equal(v.partitions,1322);assert.equal(v.districts,296);
 assert.equal(v.privateJobs.reduce((n,j)=>n+j.approvedCount,0),600000);assert.equal(v.privateJobs.reduce((n,j)=>n+j.entryCount,0),1322);assert.equal(v.authorizesNewApproval,false);assert.equal(v.actualJobsRegistered,0);assert.equal(v.actualActivity,null);
});
test('smaller independent job chunk bound conserves all prior receipts',async()=>{const v=await makeNationwideFirstContinuationPlan(rows(),{...req,maxPartitions:3});assert.equal(v.ok,true);assert.equal(v.privateJobs.every(j=>j.entryCount<=3),true);assert.equal(v.privateJobs.reduce((n,j)=>n+j.entryCount,0),1322)});
test('never treat missing, superseded, duplicate or different head as complete national plan',async()=>{
 const as=rows();for(const bad of [as.slice(1),[as[0],{...as[1],receiptId:as[0].receiptId},...as.slice(2)],[as[0],{...as[1],worldVersion:8},...as.slice(2)],[{...as[0],priorSequence:2},...as.slice(1)]])assert.equal((await makeNationwideFirstContinuationPlan(bad,req)).ok,false);
});
test('read-only selector requires exact authority and refuses active prior writer',async()=>{
 let calls=0;const e={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB:{prepare(){calls++;throw Error('unexpected')}}};const p={throughWorldMs:req.throughWorldMs};
 assert.equal((await readNationwideFirstContinuationPlan(e,p,Symbol())).ok,false);assert.equal((await readNationwideFirstContinuationPlan({...e,WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE:'active'},p,A)).ok,false);assert.equal(calls,0);
});

test('calendar display 1999 versus 2009 does not change national elapsed work or scope digest',async()=>{const a=await makeNationwideFirstContinuationPlan(rows().map(r=>({...r,displayCalendar:{label:'1999-01-01'}})),req),b=await makeNationwideFirstContinuationPlan(rows().map(r=>({...r,displayCalendar:{label:'2009-01-01'}})),req);assert.equal(a.ok,true);assert.equal(b.ok,true);assert.equal(a.manifestDigest,b.manifestDigest);assert.equal(a.plannedClaims,b.plannedClaims);assert.equal(a.plannedWavesUpper,b.plannedWavesUpper);assert.equal(a.throughWorldMs,b.throughWorldMs)});
