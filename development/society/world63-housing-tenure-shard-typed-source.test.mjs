import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyVerifiedHousingTenure} from './world63-housing-tenure-shard.mjs';
// Pure source classification only; no game runtime/no D1 fixture.
const home={door:'road-1',floor:1,floorKey:'road-1:1',homeId:'road-1#101',exclusiveScope:'floor',district:'D',settlementClass:'main',geometrySha:'a'.repeat(64),actualIndependentBeds:1,liveGeometryVerified:true,currentLayoutPersisted:true,legacyMarketUnit:0,nativeMarketListingExact:true};
const r={home:home.homeId,nativeRights:0,titles:0,activeLeases:0,otherLeases:0,births:0,typedRights:0,typedActiveLeases:0,typedOtherLeases:0,typedOtherRights:0,typedVerifiedActiveLeases:0,typedUnknownAddressRights:0,popResidents:0,exactResidents:0,registeredCount:0,exactRegistration:0,publicAssignments:0,exactAssignments:0,assignedMembers:0,assignedMatchedResidents:0,marketProviderOpen:1};
const check=(x,kind)=>{let q=classifyVerifiedHousingTenure(home,{...r,...x});assert.equal(q.tenure,kind);assert.equal(q.authorizesWrite,false);if(kind!=='native-market-quote-possible')assert.equal(q.privateRentOrPurchaseNeedsOriginalTransaction,false)};
test('typed references protect original market and public candidates; no new tenancy or occupancy',()=>{
 check({},'native-market-quote-possible');
 check({typedRights:1,typedActiveLeases:1,typedVerifiedActiveLeases:1},'preserve-existing-typed-npc-receipt-backed-lease-reference');
 check({typedRights:1,typedActiveLeases:1},'preserve-existing-typed-npc-active-lease-unverified');
 check({typedRights:1,typedOtherLeases:1},'preserve-unresolved-typed-npc-right-reference');
 check({typedRights:1,typedActiveLeases:1,popResidents:1,exactResidents:1},'conflicting-or-ambiguous-existing-rights');
 check({typedUnknownAddressRights:1},'typed-npc-address-unresolved');
 check({nativeRights:1,activeLeases:1},'preserve-existing-active-lease');
 check({registeredCount:1,exactRegistration:1,publicAssignments:1,exactAssignments:1,assignedMembers:1,assignedMatchedResidents:1,popResidents:1,exactResidents:1},'verified-existing-public-occupancy');
 assert.equal(classifyVerifiedHousingTenure(home,{...r,typedRights:1}),null);
 const {typedRights,...missing}=r;assert.equal(classifyVerifiedHousingTenure(home,missing),null);
 const rural={...home,legacyMarketUnit:null,nativeMarketListingExact:false};
 const x=classifyVerifiedHousingTenure(rural,{...r,typedRights:1,typedOtherLeases:1});
 assert.equal(x.publicInitialEligibilityNeedsSpecificLegalApproval,false);
 assert.equal(x.actualNewAssignment,null);
});
