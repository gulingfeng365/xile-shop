import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyVerifiedHousingTenure,tenureShardSQL} from './world63-housing-tenure-shard.mjs';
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
 check({nativeRights:1,activeLeases:1,typedUnknownAddressRights:1},'preserve-existing-active-lease');
 check({nativeRights:1,titles:1,typedUnknownAddressRights:2},'preserve-existing-title');
 check({registeredCount:1,exactRegistration:1,publicAssignments:1,exactAssignments:1,assignedMembers:1,assignedMatchedResidents:1,popResidents:1,exactResidents:1},'verified-existing-public-occupancy');
 assert.equal(classifyVerifiedHousingTenure(home,{...r,typedRights:1}),null);
 const {typedRights,...missing}=r;assert.equal(classifyVerifiedHousingTenure(home,missing),null);
 const rural={...home,legacyMarketUnit:null,nativeMarketListingExact:false};
 const x=classifyVerifiedHousingTenure(rural,{...r,typedRights:1,typedOtherLeases:1});
 assert.equal(x.publicInitialEligibilityNeedsSpecificLegalApproval,false);
 assert.equal(x.actualNewAssignment,null);
});

// Static SQL-only CTE; no persisted fixture, no alternate game runtime.
export const typedAddressFixtureSQL="WITH h(home,door,floor,floorKey,unit,marketExact,whole) AS (VALUES ('road-1#101','road-1',1,'road-1:1',0,1,0),('road-1#201','road-1',2,'road-1:2',1,1,0),('road-2#101','road-2',1,'road-2:1',2,1,0)), typed_rights(principal_key,epoch_id,epoch_at,ordinal,cid,generation,actor_revision,kind,v,type) AS (SELECT key,'e',0,0,'c',1,1,'lease',value,type FROM json_each(?1)),\n"+tenureShardSQL.slice(tenureShardSQL.indexOf(' typed_safe_objects'),tenureShardSQL.indexOf('\n typed AS(')).replace(/,$/,'')+" SELECT h.home,(SELECT count(*) FROM typed_hits t WHERE t.home=h.home) hits,(SELECT unknownAddressRights FROM typed_unknown) unknown FROM h ORDER BY h.home";
export const typedAddressFixtureCases=[
  {
    "name": "invalid-floor",
    "value": [
      {
        "door": "road-1",
        "floor": -1
      }
    ],
    "expect": [
      [
        1,
        1
      ],
      [
        1,
        1
      ],
      [
        0,
        1
      ]
    ]
  },
  {
    "name": "contradictory",
    "value": [
      {
        "door": "road-1",
        "floor": 1,
        "home": "road-2#101",
        "unit": 2,
        "room": "101",
        "city": 0
      }
    ],
    "expect": [
      [
        1,
        1
      ],
      [
        1,
        1
      ],
      [
        1,
        1
      ]
    ]
  },
  {
    "name": "exact",
    "value": [
      {
        "door": "road-1",
        "home": "road-1#101",
        "floor": 1,
        "room": "101",
        "unit": 0,
        "city": 0
      }
    ],
    "expect": [
      [
        1,
        0
      ],
      [
        0,
        0
      ],
      [
        0,
        0
      ]
    ]
  },
  {
    "name": "syntactic-only",
    "value": [
      {
        "door": "road-99",
        "floor": 1,
        "room": "101",
        "unit": 99,
        "city": 3,
        "home": "road-99#101"
      }
    ],
    "expect": [
      [
        0,
        1
      ],
      [
        0,
        1
      ],
      [
        0,
        1
      ]
    ]
  },
  {
    "name": "scalar",
    "value": [
      "not-json"
    ],
    "expect": [
      [
        0,
        1
      ],
      [
        0,
        1
      ],
      [
        0,
        1
      ]
    ]
  }
];
