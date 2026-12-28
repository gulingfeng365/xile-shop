// Expansion planning after a real completed first pilot. This does not
// register a job or turn a plan into an approval or formal activity.
import {isVerifiedFirstPilotCompletion} from './world63-pop-first-pilot-completion-read.mjs';
import {firstContinuousNationalSQL} from './world63-pop-first-continuous-national-plan.mjs';
import {planFrozenContinuationRows} from './world63-pop-frozen-continuation-preflight.mjs';
export const remainingContinuousPlanAuthority=Symbol('private verified post-pilot national plan');
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const oldWriters=['WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE','WORLD63_POP_INITIAL_SIMULATION_SCOPE','WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE','WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE'];
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const flags={writes:0,simulationOnly:true,rightsAuthority:false,authorizesRegistration:false,authorizesNewApproval:false,actualActivity:null,requiresSeparatelyVerifiedNationalApproval:true};
const fail=code=>({ok:false,code,...flags});
const actualReadPlans=new WeakSet();
export const isActualVerifiedRemainingPlan=value=>actualReadPlans.has(value);
export async function planRemainingFirstContinuation(rows,pilot,{realMs,maxPartitions=24}={}){
 if(!isVerifiedFirstPilotCompletion(pilot)||pilot.approvedCount!==1536||pilot.partitions!==3||!Array.isArray(pilot.privateEntries)||pilot.privateEntries.length!==3||!N(realMs)||!N(maxPartitions,1)||maxPartitions>24)return fail('first-pilot-proof-required');
 if(!Array.isArray(rows)||rows.length!==1319)return fail('not-exact-remaining-1319');
 const first=rows[0],target=pilot.completedThroughWorldMs;
 if(!N(first?.processedWorldMs,target)||target<=first.throughWorldMs)return fail('target-not-current-or-behind');
 const coveredReceipts=new Set(pilot.privateEntries.map(x=>x.receiptId)),coveredStates=new Set(pilot.privateEntries.map(x=>x.stateId));
 const spans=pilot.privateEntries.map(x=>[x.firstOrdinal,x.lastOrdinal]),by=new Map();let initialized=0,reserved=0,remaining=0,last=0;
 for(const r of rows){
  if(!same(r,pilot,[...pins,'initializationApprovalId','priorActivityApprovalId'])||!same(r,first,['worldVersion','processedWorldMs','priorExpiresRealMs'])||!H(r.receiptId)||!H(r.stateId)||coveredReceipts.has(r.receiptId)||coveredStates.has(r.stateId)||!N(r.firstOrdinal,last+1)||!N(r.lastOrdinal,r.firstOrdinal)||r.lastOrdinal-r.firstOrdinal>=512||r.throughWorldMs>=target)return fail('remaining-range-or-head-conflict');
  if(spans.some(([a,b])=>r.firstOrdinal<=b&&r.lastOrdinal>=a))return fail('pilot-overlap');
  coveredReceipts.add(r.receiptId);coveredStates.add(r.stateId);last=r.lastOrdinal;remaining+=r.lastOrdinal-r.firstOrdinal+1;initialized+=r.initializedCount;reserved+=r.reservedCount;
  const a=by.get(r.originDistrict)??[];a.push(r);by.set(r.originDistrict,a);
 }
 if(coveredReceipts.size!==1322||coveredStates.size!==1322||remaining!==598464||remaining+pilot.approvedCount!==600000||initialized+reserved!==remaining||initialized+pilot.initialized+reserved+pilot.reserved!==600000)return fail('national-pilot-remainder-conservation-failed');
 const jobs=[];let plannedClaims=0,plannedWaves=0;
 for(const [originDistrict,rs] of [...by].sort(([a],[b])=>a<b?-1:a>b?1:0)){
  for(let i=0;i<rs.length;i+=maxPartitions){
   const selected=rs.slice(i,i+maxPartitions),p=planFrozenContinuationRows(selected,{originDistrict,afterOrdinal:selected[0].firstOrdinal-1,limit:maxPartitions,realMs});if(!p.ok||p.entries.length!==selected.length)return fail('remaining-district-preview-invalid');
   const steps=selected.map(r=>Math.ceil((target-r.throughWorldMs)/7200000)),claims=steps.reduce((a,b)=>a+b,0),waves=Math.ceil(selected.length/3)*Math.max(...steps);
   const record={originDistrict,chunk:i/maxPartitions,approvedCount:p.approvedCount,entryCount:p.entries.length,startWorldMs:p.startWorldMs,endWorldMs:target,entries:p.entries,expectedHeads:p.expectedHeads,plannedClaims:claims,plannedWavesUpper:waves};
   record.planDigest=await sha([record.originDistrict,record.chunk,record.startWorldMs,record.endWorldMs,record.entries,record.expectedHeads]);jobs.push(record);plannedClaims+=claims;plannedWaves+=waves;
  }
 }
 if(jobs.reduce((n,j)=>n+j.approvedCount,0)!==remaining||new Set(jobs.map(j=>j.planDigest)).size!==jobs.length)return fail('remaining-job-count-invalid');
 const manifestDigest=await sha(['post-pilot-frozen-continuation-plan-v1',pilot.scopeDigest,pilot.privateEntries.map(x=>[x.receiptId,x.sequence,x.tickHash]),...pins.map(k=>first[k]),first.worldVersion,first.processedWorldMs,target,maxPartitions,jobs.map(j=>j.planDigest)]);
 return {ok:true,code:'unsigned-remainder-after-verified-pilot',...flags,manifestDigest,formalDatabaseHash:pilot.formalDatabaseHash,sourcePlanDigest:pilot.sourcePlanDigest,initializationApprovalId:pilot.initializationApprovalId,priorActivityApprovalId:pilot.priorActivityApprovalId,pilotScopeDigest:pilot.scopeDigest,...Object.fromEntries(pins.map(k=>[k,pilot[k]])),completedPilotPeople:1536,remainingPeople:remaining,totalApprovedPeople:600000,completedPilotPartitions:3,remainingPartitions:1319,remainingDistricts:by.size,targetWorldMs:target,observedWorldVersion:first.worldVersion,observedProcessedWorldMs:first.processedWorldMs,jobCount:jobs.length,plannedClaims,plannedWavesUpper:plannedWaves,privateJobs:jobs};
}
export async function readRemainingFirstContinuationPlan(env,pilot,{maxPartitions=24}={},authority,{now=Date.now}={}){
 if(authority!==remainingContinuousPlanAuthority||!isVerifiedFirstPilotCompletion(pilot)||!env?.XILE_DB?.prepare||env.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||oldWriters.some(k=>!!env[k]&&env[k]!=='disabled'))return fail('remaining-read-unavailable');
 try{const a=await env.XILE_DB.prepare(firstContinuousNationalSQL).bind(0,1323).all();if(a?.success!==true||oldWriters.some(k=>!!env[k]&&env[k]!=='disabled'))return fail('remaining-read-unconfirmed');const result=await planRemainingFirstContinuation(a.results,pilot,{realMs:now(),maxPartitions});if(result.ok){for(const j of result.privateJobs){j.entries.forEach(Object.freeze);j.expectedHeads.forEach(Object.freeze);Object.freeze(j.entries);Object.freeze(j.expectedHeads);Object.freeze(j)}Object.freeze(result.privateJobs);Object.freeze(result);actualReadPlans.add(result)}return result}catch{return fail('remaining-read-failed')}
}
