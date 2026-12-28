import test from 'node:test';
import assert from 'node:assert/strict';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
import {readMealChoice,readJobChoice} from './xl-choice-01-adapters.mjs';
import {address} from '../../site/city2d-jobs.js';
const scope={epochId:'test-epoch',worldVersion:10,worldMs:100,regionId:'district-fixture'};
const option=(id,metrics,extra={})=>({id,version:'r1',source:'test-owner',label:id,availability:'available',scope,updatedAt:90,expiresAt:120,metrics,...extra});
let options, complete, version;
const reader=createChoiceReader({readSnapshot:async({query})=>({authorized:true,scope,query,options,complete,version}),readCurrentOption:async({id})=>({authorized:true,option:options.find(o=>o.id===id)})},choiceReadAuthority);
const search=(extra={})=>reader.search({domain:'shopping',scope,query:'meal',...extra},choiceReadAuthority);
test('complete scoped minimum across pages, independent self-choice and stale cursor',async()=>{
 options=[option('a',{totalCost:20,metres:100}),option('z',{totalCost:9,metres:500}),option('b',{totalCost:15,metres:60})];complete=true;version='v1';
 const a=await search({limit:1});assert.equal(a.lowestTotalCost,9);assert.equal(a.options[0].id,'z');
 assert.equal((await search({cursor:a.nextCursor,limit:1})).options[0].id,'b');
 assert.equal((await search({mode:'self'})).options[0].id,'a');
 const ranking=await search({preferences:{metres:1}});assert.equal(ranking.options[0].id,'b');
 version='v2';assert.equal((await search({cursor:a.nextCursor,limit:1})).code,'cursor-stale');
 complete=false;assert.equal((await search()).lowestTotalCost,null);
});
test('unknown, expiry, hard limits, wrong scope and private data never masquerade',async()=>{
 options=[option('a',{totalCost:20,metres:100},{secret:'other actor'}),option('b',{totalCost:1},{expiresAt:100}),option('c',{totalCost:3},{availability:'unknown'})];complete=true;
 const a=await search();assert.equal(a.lowestTotalCost,null);assert.equal(a.options[0].id,'a');assert.equal(a.options[1].availability,'unknown');assert(!JSON.stringify(a).includes('other actor'));
 assert.equal((await search({filters:{metres:150}})).matched,1);
 assert.equal((await reader.search({domain:'shopping',scope,query:'meal'})).code,'invalid-scope');
 options.push(option('d',{totalCost:1},{scope:{...scope,regionId:'other'}}));assert.equal((await search()).code,'malformed-or-duplicate-option');
});
test('selected version is re-read and never authorizes confirmation',async()=>{
 options=[option('a',{totalCost:20})];
 const q={domain:'shopping',scope,id:'a',query:'meal',version:'r1'};
 const a=await reader.validateSelection(q,choiceReadAuthority);assert.equal(a.ok,true);assert.equal(a.authorizesWrite,false);assert.equal(a.requiresOriginalOwnerConfirmation,true);
 options[0].version='r2';assert.equal((await reader.validateSelection(q,choiceReadAuthority)).code,'selection-changed');
});
test('actual canonical meal door adapter, synthetic firm, route and quote; tour/closed/other sku denied',()=>{
 const doorId=address(0,6).id,lot={plotId:doorId,city:0,use:'retail',sector:6,name:'fixture'};
 const firms=[];firms[6]={city:0,sector:6,open:true,price:18,stock:3};
 const route={reachable:true,originId:doorId,doorId,worldVersion:10,metres:0,arrivalMs:100};
 const q={scope,city:0,originId:doorId,doorId,lot,firms,kind:'firm',route,hours:null,version:'r1',expiresAt:120,budget:50,sku:'city-commodity:6'};
 const r=readMealChoice(q);assert.equal(r.availability,'available');assert.equal(r.metrics.totalCost,18);
 assert.equal(readMealChoice({...q,lot:{...lot,site:true}}),null);
 assert.equal(readMealChoice({...q,sku:'enterprise-food:1'}),null);
 assert.equal(readMealChoice({...q,route:{...route,metres:10,arrivalMs:110}}).availability,'unknown');
 firms[6].stock=0;assert.equal(readMealChoice(q).availability,'unavailable');
 firms[6].open=false;assert.equal(readMealChoice(q),null);
});
test('job hiring flag/wage does not become a verified vacancy',()=>{
 const v={ok:true,scope:'formal-game-job-opportunity-v1',worldVersion:10,writes:0,authorizesEmployment:false,firmKey:'2',roleIndex:1,roleTitle:'role',advertisedRecruitment:true,postedGeneratedShiftVerified:true,wageQuote:50,budgetCanCoverQuote:true};
 const q={scope,view:v,version:'r1',expiresAt:120};
 assert.equal(readJobChoice(q).availability,'unknown');assert.equal(readJobChoice({...q,view:{...v,existingHumanRoleOccupied:true}}).availability,'unavailable');
 assert.equal(readJobChoice({...q,view:{...v,worldVersion:9}}),null);
});
