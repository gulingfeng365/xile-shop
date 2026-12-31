// Internal READ-ONLY nationwide work list. Never grants approval or registers
// a queue; first pilot must pass actual owner verification before expansion.
import {frozenContinuationSQL,planFrozenContinuationRows} from './world63-pop-frozen-continuation-preflight.mjs';
export const firstContinuousNationalPlanAuthority=Symbol('private initial continuous district plan');
const oldWriters=['WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE','WORLD63_POP_INITIAL_SIMULATION_SCOPE','WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE','WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE'];
const anchor='WHERE r.origin_district=?1 AND r.first_ordinal>?2',tail='ORDER BY r.first_ordinal LIMIT ?3';
if(frozenContinuationSQL.split(anchor).length!==2||frozenContinuationSQL.split(tail).length!==2)throw Error('canonical district query changed');
export const firstContinuousNationalSQL=frozenContinuationSQL.replace(anchor,'WHERE r.first_ordinal>?1').replace(tail,'ORDER BY r.first_ordinal LIMIT ?2');
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const flags={writes:0,simulationOnly:true,actualActivity:null,rightsAuthority:false,authorizesMigration:false,authorizesRegistration:false,authorizesNewApproval:false,requiresFirstPilotActualAcceptance:true};
const fail=code=>({ok:false,code,...flags});
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
export async function makeNationwideFirstContinuationPlan(rows,{realMs,throughWorldMs,maxPartitions=24}={}){
 if(!Array.isArray(rows)||rows.length!==1322||!N(realMs)||!N(throughWorldMs,1)||!N(maxPartitions,1)||maxPartitions>24)return fail('not-exact-frozen-600k');
 const first=rows[0],receipts=new Set(),states=new Set(),by=new Map();
 if(!N(first?.processedWorldMs,throughWorldMs)||throughWorldMs<=first?.throughWorldMs)return fail('clock-bound-invalid');
 let last=0,total=0,initialized=0,reserved=0;
 for(const row of rows){
  if(!same(row,first,[...pins,'worldVersion','processedWorldMs','initializationApprovalId','priorActivityApprovalId','priorExpiresRealMs'])||!N(row.firstOrdinal,last+1)||!N(row.lastOrdinal,row.firstOrdinal)||row.lastOrdinal-row.firstOrdinal>=512||!H(row.receiptId)||!H(row.stateId)||receipts.has(row.receiptId)||states.has(row.stateId)||row.throughWorldMs>=throughWorldMs)return fail('ambiguous-national-range-or-head');
  receipts.add(row.receiptId);states.add(row.stateId);last=row.lastOrdinal;total+=row.lastOrdinal-row.firstOrdinal+1;initialized+=row.initializedCount;reserved+=row.reservedCount;
  const a=by.get(row.originDistrict)??[];a.push(row);by.set(row.originDistrict,a);
 }
 if(by.size!==296||total!==600000||initialized+reserved!==600000)return fail('national-count-mismatch');
 const jobs=[];let plannedClaims=0,plannedWaves=0;
 for(const [originDistrict,rs] of [...by].sort(([a],[b])=>a.localeCompare(b))){
  for(let i=0;i<rs.length;i+=maxPartitions){
   const selected=rs.slice(i,i+maxPartitions),p=planFrozenContinuationRows(selected,{originDistrict,afterOrdinal:selected[0].firstOrdinal-1,limit:maxPartitions,realMs});
   if(!p.ok||p.nextAfterOrdinal!==null||p.entries.length!==selected.length)return fail('district-preview-invalid');
   const steps=selected.map(r=>Math.ceil((throughWorldMs-r.throughWorldMs)/7200000)),claims=steps.reduce((a,b)=>a+b,0),waves=Math.ceil(selected.length/3)*Math.max(...steps);
   const record={originDistrict,chunk:i/maxPartitions,approvedCount:p.approvedCount,entryCount:p.entries.length,startWorldMs:p.startWorldMs,endWorldMs:throughWorldMs,entries:p.entries,expectedHeads:p.expectedHeads,plannedClaims:claims,plannedWavesUpper:waves};
   // Stable scope proposal fingerprint; not the final approved #1021 scopeDigest.
   record.planDigest=await sha([record.originDistrict,record.chunk,record.startWorldMs,record.endWorldMs,record.entries,record.expectedHeads]);
   jobs.push(record);plannedClaims+=claims;plannedWaves+=waves;
  }
 }
 if(jobs.reduce((n,j)=>n+j.approvedCount,0)!==600000||new Set(jobs.map(j=>j.planDigest)).size!==jobs.length)return fail('job-plan-nonconserving');
 const manifestDigest=await sha(['frozen-first-continuation-plan-v1',...pins.map(k=>first[k]),first.worldVersion,first.processedWorldMs,throughWorldMs,maxPartitions,jobs.map(x=>x.planDigest)]);
 return {ok:true,code:'unsigned-first-continuation-national-plan',...flags,manifestDigest,worldVersion:first.worldVersion,processedWorldMs:first.processedWorldMs,throughWorldMs,partitions:1322,districts:296,approvedCount:600000,initialized,reserved,jobCount:jobs.length,plannedClaims,plannedWavesUpper:plannedWaves,requiresRevalidationAfterPilot:true,actualJobsRegistered:0,privateJobs:jobs};
}
export async function readNationwideFirstContinuationPlan(env,{throughWorldMs,maxPartitions=24}={},authority,{now=Date.now}={}){
 if(authority!==firstContinuousNationalPlanAuthority||!env?.XILE_DB?.prepare||env.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||oldWriters.some(k=>!!env[k]&&env[k]!=='disabled'))return fail('national-read-unavailable');
 try{const q=await env.XILE_DB.prepare(firstContinuousNationalSQL).bind(0,1323).all();if(q?.success!==true||oldWriters.some(k=>!!env[k]&&env[k]!=='disabled'))return fail('national-read-unconfirmed');
 return makeNationwideFirstContinuationPlan(q.results,{realMs:now(),throughWorldMs,maxPartitions});
 }catch{return fail('national-read-unavailable')}
}
