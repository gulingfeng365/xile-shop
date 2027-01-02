import assert from 'node:assert/strict';

import {reviewOriginalNpcShoppingEvents,npcOriginalShoppingReadAuthority as A} from './xl-choice-01-npc-shopping-owner.mjs';
import {quote} from '../society/model.mjs';import {firmFoodOffer} from '../commerce/household-shopping.mjs';
import {address,frontage} from '../../site/city2d-jobs.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
export const branchIndex=756;
export const seedFirms=[{city:0,sector:6,open:true,stock:1,cash:100,owner:'isolated-owner-a',sites:[],name:'原主店隔离报价'},
 {city:0,sector:6,open:true,stock:14,cash:7000,owner:'isolated-owner-b',sites:[0],name:'原临街隔离报价'}];
const cityCache=new Map();
export function shoppingSource(city=0){
 if(cityCache.has(city))return cityCache.get(city);
 const entries=[address(city,6),frontage(city,0)],canonicalIndex=city*12+6,cityFirms=seedFirms.map(f=>({...f,city}));
 const originalMap=expand(region(simulate(0)),0,()=>{}),firms=Array.from({length:branchIndex+1},()=>({sites:[]}));
 firms[canonicalIndex]=cityFirms[0];firms[branchIndex]=cityFirms[1];originalMap.syncFronts(firms);
 const doors=entries.map((entry,i)=>{
  const tile=originalMap.at(entry.i*width,originY(entry.j)),lot=tile.lots.find(l=>l.plotId===entry.id),door=tile.stops[entry.id];
  assert(lot&&Array.isArray(door));const idx=i?branchIndex:canonicalIndex,local=[];local[idx]={...cityFirms[i],price:quote(cityFirms[i])};
  assert.equal(firmFoodOffer(lot,entry.id,local)?.price,quote(cityFirms[i]));
  return {doorId:entry.id,kind:'firm-food',firmIndex:idx,city,lot,point:door.slice(0,2)};
 });
 const result={doors,cityFirms,canonicalIndex};cityCache.set(city,result);return result;
}
export const sourceDoors=shoppingSource(0).doors;
export const install=(f,city=0)=>{
 const {cityFirms,canonicalIndex}=shoppingSource(city);
 f.raw.prepare("INSERT INTO society_entities VALUES('firms',?,?,?) ON CONFLICT(kind,entity_id) DO UPDATE SET body=excluded.body,revision=excluded.revision").run(String(canonicalIndex),f.scope.worldVersion,JSON.stringify(cityFirms[0]));
 f.raw.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('firms',String(branchIndex),f.scope.worldVersion,JSON.stringify(cityFirms[1]));
};
export function direct(f,{revision=2,weights={totalCost:100},budget=100,mealsOnHand=1,city=0,originIdOverride=null}={}){
 const sourceDoors=shoppingSource(city).doors,q=f.rows[0].q,actor={ordinal:q.ordinal,cid:q.cid,generation:q.generation,revision:2},pin={epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,worldMs:q.worldMs,householdId:'fixture-hh',manifestId:'fixture-manifest'};
 const stateHash=f.raw.prepare('SELECT state_hash FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=?').get(q.epochId,q.epochAt,q.ordinal).state_hash;
 const event=n=>({eventId:'shopping-event-'+n,actorKey:q.cid,domain:'shopping',trigger:'need-changed',epochId:q.epochId,worldVersion:q.worldVersion,worldMs:q.worldMs,revision:n});
 let checkpoint={...event(revision),committed:true,q,ownerReceipt:'isolated-original-shopping-event',processedRevision:0,cooldownUntilWorldMs:0,memberRevision:2,memberEventRequestId:'fixture-original-pop-event-'+q.ordinal,candidateScopeVersion:'fixture-shopping-door-scope',regionId:'fixture-city-'+city,preferences:weights};
 let active=true,complete=true,ownerReads=0,needReads=0,candidateReads=0,sqlReads=0,doorReads=0,familyReads=0,ownerProofReads=0;
 const originId=originIdOverride??sourceDoors[0].doorId,db={prepare(sql){assert.match(sql,/^\s*(SELECT|WITH|PRAGMA)/i);sqlReads++;return f.db.prepare(sql)}};
 const proof=(q,scope,rest)=>{ownerProofReads++;return {...q,verified:true,scope,proofId:'fixture-'+scope,...rest}};
 const doors=sourceDoors.map((d,i)=>({...d,actualEntrance:true,walkable:true,route:{reachable:true,originId,doorId:d.doorId,worldVersion:q.worldVersion,metres:i?90:originIdOverride?30:0,arrivalMs:q.worldMs+(i?10000:originIdOverride?3000:0)},hours:i||originIdOverride?{...pin,verified:true,scope:'formal-store-hours-v1',proofId:'fixture-branch-window',doorId:d.doorId,opensAt:q.worldMs-1000,closesAt:q.worldMs+30000}:null}));
 // Current presence/route/time windows are explicit synthetic independent
 // original owner receipts; map door lots/registration and quote function
 // are actual original game source. Not real walking or stock/live services.
 const householdOwners={readFamily:async()=>{familyReads++;return {pin,members:[{...actor,stateHash,lifeState:'active',age:25}]}},
  readBudget:async(_db,q)=>proof(q,'formal-household-discretionary-budget-v1',{actorMayPurchase:true,complete:true,available:budget,optional:0}),
  readHousing:async(_db,q)=>proof(q,'formal-current-household-housing-right-v1',{active:true,tenure:'rented',doorId:originIdOverride??'fixture-home',city}),
  readMealInventory:async(_db,q)=>proof(q,'formal-household-meal-stock-v1',{complete:true,transferableMealUnits:mealsOnHand}),
  readPresence:async(_db,q)=>proof(q,'formal-current-actor-origin-v1',{onFoot:true,originId,city,motionRevision:1}),
  readDoors:async(_db,q)=>{doorReads++;return doors.map(d=>proof(q,'formal-map-door-route-v1',d))}};
 const deps={db,householdOwners,readOwnedEvent:async e=>{ownerReads++;return e.eventId===checkpoint.eventId?checkpoint:null},readShoppingNeed:async q=>{needReads++;return {...q,committed:true,source:'isolated-original-npc-shopping-need-owner',receiptId:'isolated-shopping-need',seekingPurchase:active,householdId:pin.householdId,manifestId:pin.manifestId,request:{days:1,requests:[]}}},
  readCandidateScope:async p=>{candidateReads++;return {authorized:true,complete,scopeKind:'owner-enumerated-exact-doors',version:checkpoint.candidateScopeVersion,q:p.q,ownerReceipt:p.ownerReceipt,needReceipt:p.needReceipt,regionId:p.regionId,pin,actor,doorIds:sourceDoors.map(d=>d.doorId),expiresAt:q.worldMs+30000}}};
 return {event,deps,doors,checkpoint:patch=>checkpoint={...checkpoint,...patch},inactive:()=>active=false,incomplete:()=>complete=false,counts:()=>({ownerReads,needReads,candidateReads,sqlReads,doorReads,familyReads,ownerProofReads})};
}
