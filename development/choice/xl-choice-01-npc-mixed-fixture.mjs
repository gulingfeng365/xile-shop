import assert from 'node:assert/strict';
import {fixture} from './xl-choice-01-original-job-fixture.mjs';
import {direct as job} from './xl-choice-01-npc-job-fixture.mjs';
import {direct as rent} from './xl-choice-01-npc-rent-fixture.mjs';
import {direct as shopping,install,shoppingSource} from './xl-choice-01-npc-shopping-fixture.mjs';
import {transportFixture} from './xl-choice-01-npc-transport-fixture.mjs';
import {mapCities} from '../../site/city2d-cities.js';
export const names=['jobs','housing','shopping','transport'];
const keys=['jobs','housing','housingOther','shopping','transport'];
// Same primary role across four domains; the primary has a current housing
// right and cannot pass the isolated NPC rental policy. The independent
// second role has no existing right and may review a rental. Original
// shopping and transport use the same primary origin/clock. One DB.
export async function mixedFixture(t,transportArgs,revision=2){
 const f=await fixture(t,{npcEvent:true,extraNpcMember:true,jobFirms:[7,10,8],jobDurations:[1800000,2700000,3600000]});
 const cityId=transportArgs.origin.districtId?.split('-').slice(0,-1).join('-'),city=mapCities.findIndex(x=>x.id===cityId);assert(city>=0,cityId);
 install(f,city);
 const parts={jobs:job(f,{revision,weights:{wage:100}}),
  housing:rent(f,{revision,city,weights:{bedCapacity:100},hasHomeRight:true}),
  housingOther:rent(f,{revision,city,weights:{bedCapacity:100},whoQ:f.extraQ,eventPrefix:'rent-secondary-event'}),
  shopping:shopping(f,{revision,weights:{totalCost:100},city,originIdOverride:transportArgs.origin.id}),
  transport:transportFixture(f,{...transportArgs,revision,preferences:{durationMs:100}})};
 parts.transport.activateDynamic(transportArgs.targets.map(t=>t.id));
 const events=n=>Array.from({length:n},(_,i)=>parts[keys[i%5]].event(Math.floor(i/5)+1));
 const selection=()=>keys.map(d=>parts[d].event(revision));
 assert.equal(new Set(selection().map(e=>e.actorKey)).size,2);
 assert.equal(parts.jobs.event(revision).actorKey,parts.shopping.event(revision).actorKey);assert.equal(parts.shopping.event(revision).actorKey,parts.transport.event(revision).actorKey);
 const domains=Object.fromEntries(names.map(d=>[d,parts[d].deps]));
 // Existing two distinct POP receipts use one original DB handle and the
 // same rental source adapter. Only test-local read counters are combined.
 let housingSqlReads=0;
 const which=cid=>cid===f.extraQ.cid?parts.housingOther.deps:parts.housing.deps;
 domains.housing={db:{prepare(sql){assert.match(sql,/^\s*(SELECT|WITH|PRAGMA)/i);housingSqlReads++;return f.db.prepare(sql)}},
  readOwnedEvent:(e,...rest)=>which(e.actorKey).readOwnedEvent(e,...rest),
  readRentNeed:(q,...rest)=>which(q.cid).readRentNeed(q,...rest),
  readCandidateScope:(p,...rest)=>which(p.q.cid).readCandidateScope(p,...rest)};
 const count=()=>{const counts=Object.fromEntries(names.map(d=>[d,parts[d].counts()])),other=parts.housingOther.counts();
  counts.housing={...Object.fromEntries(Object.entries(counts.housing).map(([k,v])=>[k,v+(other[k]??0)])),sqlReads:housingSqlReads};return counts};
 const changes=()=>f.raw.prepare('SELECT total_changes() n').get().n,before=changes(),rentBefore=JSON.stringify([parts.housing.state,parts.housingOther.state]);
 const assertUnchanged=async()=>{
  assert.equal(changes(),before);assert.equal(f.receipts().length,0);assert.equal(await f.currentOccupation(),null);assert.deepEqual(f.cash(),[100,100,100]);assert.equal(JSON.stringify([parts.housing.state,parts.housingOther.state]),rentBefore);
  assert.equal(f.raw.prepare('SELECT count(*) n FROM world63_formal_motion_receipts').get().n,1);
 };
 const expected={housing:'native-rent:'+parts.housingOther.chosen[1][0],shopping:shoppingSource(city).doors[1].doorId,transport:transportArgs.targets.at(-1).id};
 return {f,parts,domains,events,selection,count,expected,assertUnchanged,processed:()=>{for(const p of Object.values(parts))p.checkpoint({processedRevision:revision})},roleCount:2,actorDomainCount:5,blockedHousingEvent:parts.housing.event(revision).eventId,positiveHousingEvent:parts.housingOther.event(revision).eventId};
}
