# R1251 ordinary signed-map walking failure diagnosis
This is a source-only candidate; not deployment, gameplay acceptance, or a repaired path.

Actual R1251 entry SHA256 6a29e97463fdc029cc3d6a09d2eeb602d663e2b0bd82205d6af07d56afd2cbb9. The official QA reproduction resolved 喜乐城中心医院 (district-0-4, 银杏区旭堰路237号) but did not start its walk. Public HUD local grid 9338 · 11625 is rendered with +1 on both axes.

Exact signed shard: #1651 head 9c6c2217750f0dbd2ecf666a394e3f9157e74d86, development/map-versioning/rebuild/rail-map/districts/YD-XL-XLC-YX.json, actual R1251 signed resource SHA256 6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7 and 1,431,961 bytes (Node matched the raw file). The candidate/ variant did not match and is not used. The original target legacy id is a west-facing lot in main/0001 block [9395,11579,2,3,1,[-531,-559],[-532,-560],1]. No actual role coordinate or private trajectory is recorded.

Static geometry only: collect the union of each of the 19,149 measured blocks' outer grid edges, add the signed footways.roads and metro.links; treat junctions as ideally connected. This is intentionally optimistic and does not prove actual clearance. The resulting graph has 81,325 grid nodes; the origin tile [9337,11624] and target west boundary [9395,11579] belong to disjoint components of 8,574 and 3,719 nodes. The nearest pair lies at [9377,11579] / [9391,11579] (14 horizontal grid edges). The 29 signed footway roads and zero metro links do not bridge this gap. Actual retained modern-owner original roads may bridge it (original external checks and clearance are still required), so this is not proof that no lawful street path exists. No street or path has been invented, and no alternative game runtime was launched.

The existing actual runtime collapses failures to null: resident mismatch, start/end anchor failures after clearance, bounded A* expansion limit (ordinary 6000), and search exhaustion. The new ordinary walk-only callback records the same search's failure; it does not call any extra map, graph or auth read, and does not add any edge, change traversal, retry, raise budget, move a role or alter the default old transit adapter. The same-side apron, if attempted by the already deployed specific fallback, independently reports its failure. The finder shows only start/end anchor counts/status and visited-node count/budget, or unknown; no positions, account ids, trajectories, persistence or backend telemetry. Exhaustion of this graph is described only as such, not a national impossibility. Normal route success is unchanged. New callback is opt-in inside this ordinary walk request; buses, stations and transit calculations retain original behavior.

Exact source composer tools/compose-r1251-signed-walk-failure.mjs; four actual leaf modules, exact unique parent intervals, exact inverse and full original/candidate SHA:
```json
{
  "guide": {
    "parent": "e6034cdef3e99d09536995f9cdb33d892566bc37425910769f7dc41566075f43",
    "candidate": "22ea0c98c3214137a673e263797a03cf8c2b25d237c5e9e674d8afa8d9236740",
    "spans": [
      [
        10828,
        10873
      ],
      [
        13426,
        13531
      ]
    ],
    "inverse": true
  },
  "link": {
    "parent": "b5d267af4a13cf0797bd37a165c4292f5d24eb9a1d91567a86de7485af21cd9f",
    "candidate": "988e0c8896b2a57aa3ee062f9e16e8186669762ff7ece83f79b702ff91a3ea54",
    "spans": [
      [
        7088,
        7267
      ]
    ],
    "inverse": true
  },
  "session": {
    "parent": "828a277a3bab3407f11b5c1d0c8aa6e38241a7bd9b11cb72058f47b3512126e6",
    "candidate": "d9f2039462f4784d79287e3666e2cb36bc3aea29309a0ce7232d92eb9b689409",
    "spans": [
      [
        76297,
        76368
      ],
      [
        76468,
        76518
      ],
      [
        78108,
        78161
      ],
      [
        78664,
        78781
      ],
      [
        79009,
        79036
      ],
      [
        79295,
        79323
      ]
    ],
    "inverse": true
  },
  "streets": {
    "parent": "fad047ed48fb8c3fd0df9a4a6245f4c007670e84279f99a16c50ed049f025e6e",
    "candidate": "9e1491298dcbc051d99479e4f75733d7e7e1cd25c9c8f342ba1d822153d7355d",
    "spans": [
      [
        3055,
        3202
      ],
      [
        3417,
        3461
      ],
      [
        3922,
        3955
      ],
      [
        4211,
        4254
      ],
      [
        11788,
        11850
      ],
      [
        16154,
        16386
      ],
      [
        16939,
        17032
      ]
    ],
    "inverse": true
  }
}
```

Node24.24.0 static syntax checks on the actual complete candidate JS and wrong-parent rejection:
```json
{
  "streets": {
    "syntax": 0,
    "wrongParentRejected": true,
    "sha": "9e1491298dcbc051d99479e4f75733d7e7e1cd25c9c8f342ba1d822153d7355d"
  },
  "session": {
    "syntax": 0,
    "wrongParentRejected": true,
    "sha": "d9f2039462f4784d79287e3666e2cb36bc3aea29309a0ce7232d92eb9b689409"
  },
  "link": {
    "syntax": 0,
    "wrongParentRejected": true,
    "sha": "988e0c8896b2a57aa3ee062f9e16e8186669762ff7ece83f79b702ff91a3ea54"
  },
  "guide": {
    "syntax": 0,
    "wrongParentRejected": true,
    "sha": "22ea0c98c3214137a673e263797a03cf8c2b25d237c5e9e674d8afa8d9236740"
  }
}
```

Release cache chain: streets -> ground and link-ground, ground -> world, link-ground + world + guide -> session, session + guide -> game, game -> city2d normal/retry -> HTML. Existing link-guide uses old default link-ground/guide unchanged callable behavior; the new diagnostics are only invoked through the modern ordinary session. Shared composer must recompute all needed actual import-cache pins without overwriting other sources. Keep main_module world63-map296-entry.mjs and signed asset bundle unchanged. The release owner must verify actual latest version and 72 module inventory, preserve bindings/rollback, then repeat the ordinary official hospital query. If the genuine search reports no anchor, fix that exact geometry connection; budget exhausted, evaluate bounded search with the real evidence; exhausted, locate approved retained-road or signed-map linkage. Do not raise budget, modify signed geometry, or mark hospital navigation accepted based on this diagnostic alone.
