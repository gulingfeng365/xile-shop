import assert from 'node:assert/strict';


import {reviewOriginalNpcJobEvents,npcOriginalJobReadAuthority as A} from './xl-choice-01-npc-job-owner.mjs';
const {round}=Math;
export const direct=(f,{weights={wage:100},revision=100,processedRevision=0,cooldown=0,calendarLabel='1999-01-01'}={})=>{
 const q=f.rows[0].q;
 const event=n=>({eventId:'owner-event-'+n,actorKey:q.cid,domain:'jobs',trigger:'unemployed',epochId:q.epochId,worldVersion:q.worldVersion,worldMs:q.worldMs,revision:n,calendarLabel});
 let checkpoint={...event(revision),committed:true,q:{...q,calendarLabel},ownerReceipt:'fixture-existing-applicant-event',processedRevision,cooldownUntilWorldMs:cooldown,memberRevision:2,memberEventRequestId:'fixture-original-pop-event-'+q.ordinal,candidateScopeVersion:'fixture-original-scope',regionId:f.scope.regionId,preferences:weights};
 let candidateComplete=true,active=true,ownerReads=0,applicantReads=0,candidateReads=0,sqlReads=0;
 const db={prepare(sql){assert.match(sql,/^\s*(SELECT|WITH|PRAGMA)/i);sqlReads++;return f.db.prepare(sql)}};
 const deps={db,readOwnedEvent:async e=>{ownerReads++;return e.eventId===checkpoint.eventId?checkpoint:null},
  readApplicantState:async current=>{applicantReads++;return {...current,source:'formal-npc-applicant-state-owner',receiptId:'existing-applicant-state-'+q.cid,committed:true,age:25,active:true,currentOccupation:null,available:true,seekingEmployment:active,minimumPay:12,preferredSectors:[7,6,8]}},
  readCandidateScope:async p=>{candidateReads++;return {authorized:true,complete:candidateComplete,q:p.q,ownerReceipt:p.ownerReceipt,applicantReceipt:p.applicantReceipt,regionId:p.regionId,version:'fixture-original-scope',candidates:f.rows.map(r=>({q:r.q,proofReferences:r.refs,expiresAt:q.worldMs+30000}))}},
  proofReaders:f.readers};
 return {event,deps,checkpoint:patch=>{checkpoint={...checkpoint,...patch}},partial:()=>candidateComplete=false,inactive:()=>active=false,counts:()=>({ownerReads,applicantReads,candidateReads,sqlReads})};
};
