import assert from 'node:assert/strict';


import {reviewOriginalNpcRentEvents,npcOriginalRentReadAuthority as A} from './xl-choice-01-npc-rent-owner.mjs';
import {homeMarketView,homeTerm} from '../society/home-market.mjs';
import catalogue from '../society/housing-supply/housing-supply-catalogue.json' with {type:'json'};
export const direct=(f,{city=0,revision=2,weights={totalCost:100},incomeAmount=600,householdSize=2,whoQ=null,eventPrefix='rent-event',hasHomeRight=false}={})=>{
 const q=whoQ??f.rows[0].q,tick=100,scope={epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,tick},auth={authorityVerified:true,...scope},cid=q.cid;
 const state={now:q.worldMs,tick,people:{synthetic0:{homeRevision:2},other:{}},firms:{[city*12+9]:{open:true,cash:0}}};
 const actor={...auth,kind:'autonomous-synthetic-npc',approvalScope:'isolated-rental-planning',cid,generation:1},household={...auth,actorCid:cid,actorGeneration:1,householdId:'isolated-household-'+q.ordinal,memberCount:householdSize,membersVerified:true};
 const income={...auth,householdId:household.householdId,actorCid:cid,source:'settled-household-net-income',completePeriod:true,periodShifts:homeTerm,currency:'联邦币',amount:incomeAmount};
 const account={...auth,cid,generation:1,currency:'联邦币',nativeMarketAccount:true,personKey:'synthetic0',availableBalance:100};
 const quotes=homeMarketView(state,account.personKey).quotes.filter(r=>catalogue.cities[city].listings.some(x=>x[0]===r[0])).sort((a,b)=>a[1]-b[1]);
 // Use actual distinct cheapest and most expensive original market units;
 // capacity comes solely from independent isolated rights/geometry proof.
 const chosen=[quotes[0],quotes.at(-1)];
 assert.equal(quotes.length,30);assert.deepEqual(new Set(quotes.map(r=>r[0])),new Set(catalogue.cities[city].listings.map(r=>r[0])));assert(chosen[0][1]<chosen[1][1]);
 const candidates=chosen.map((quote,i)=>{
  const [nativeMarketUnit,doorNumber,floor]=catalogue.cities[city].listings.find(x=>x[0]===quote[0]),door='road-'+doorNumber,homeId=door+'#'+floor+'01',floorKey=door+':'+floor;
  const unit={...auth,nativeMarketUnit,nativeMarketListingExact:true,door,homeId,floorKey,independentlyRegistered:true,currentGeometryVerified:true,verifiedBeds:householdSize+i*2};
  const rights={...auth,actorCid:cid,actorGeneration:1,homeId,floorKey,currentHousingRight:hasHomeRight?'rented':'none',existingPopResidents:0,existingNativeRights:0,formalPublicOccupancy:0,conflictingRecords:0};
  return {scope,state,actor,household,income,account,unit,rights,expiresAt:q.worldMs+30000};
 });
 const event=n=>({eventId:eventPrefix+'-'+n,actorKey:cid,domain:'housing',trigger:'housing-right-changed',epochId:q.epochId,worldVersion:q.worldVersion,worldMs:q.worldMs,revision:n});
 let checkpoint={...event(revision),committed:true,q,ownerReceipt:'existing-rent-event',processedRevision:0,cooldownUntilWorldMs:0,memberRevision:2,memberEventRequestId:'fixture-original-pop-event-'+q.ordinal,candidateScopeVersion:'fixture-rent-source',regionId:'fixture-city-'+city,city,tick,preferences:weights};
 let active=true,complete=true,ownerReads=0,needReads=0,candidateReads=0,sqlReads=0,sourceRows=0;
 const deps={db:{prepare(sql){assert.match(sql,/^\s*(SELECT|WITH|PRAGMA)/i);sqlReads++;return f.db.prepare(sql)}},readOwnedEvent:async e=>{ownerReads++;return e.eventId===checkpoint.eventId?checkpoint:null},readRentNeed:async q=>{needReads++;return {...q,committed:true,source:'isolated-original-npc-rent-need-owner',receiptId:'isolated-rent-need',tick,seekingRental:active,householdSize}},readCandidateScope:async p=>{candidateReads++;sourceRows+=candidates.length;return {authorized:true,complete,version:checkpoint.candidateScopeVersion,q:p.q,ownerReceipt:p.ownerReceipt,needReceipt:p.needReceipt,regionId:p.regionId,city,state,actor,household,income,account,candidates}}};
 return {event,deps,candidates,state,chosen,checkpoint:patch=>checkpoint={...checkpoint,...patch},inactive:()=>active=false,incomplete:()=>complete=false,counts:()=>({ownerReads,needReads,candidateReads,sqlReads,sourceRows})};
};
