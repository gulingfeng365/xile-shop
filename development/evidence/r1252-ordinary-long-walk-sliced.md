# R1252 ordinary long walk – real budget stop and bounded cooperative search

Official R1252 reproduction (release owner): current signed new map, 银杏区 west-side public HUD street cell 9338 · 11625, original same hospital district-0-4 at 旭堰路237号, pure walk. Exact diagnostic: 步行路线：已达本次搜索预算（6000 / 6000 个路网节点），未核实完整路径。 This identifies the actual search cap, not the absence of a road. R1251 exact signed geometry analysis (#2416) found disconnected measured-only components; retained modern streets might connect them. Neither source proof establishes a complete walk. There is no alternative environment gameplay/test.

Source candidate V3:
- Only a manually requested ordinary non-station walking query with XY lower bound over 800 real metres uses the new async search, without rerunning the 6000-node search first. Original passage reader's true bound independently rejects distances beyond 800 m; no duplicate long synchronous attempt. Short, station, bus, metro and other original synchronous shortestPath API remain. Original shortestPath body is byte-for-byte unchanged.
- The same actual original starts/anchors, goals, neighbours, path geometry, clear/collision/road restrictions, same-side connector rules and projection are retained. Existing synchronously prepared direct walk logic is shared without changing predicates. Both long selected-polyline projection and its final point accumulation/distance, apron joined continuity/clearance and the session's final apron point check now run under the same 6ms slice guard and absolute deadline, retaining exact original conditions.
- Enhanced admissible/consistent A* estimate: min over each actual goal-anchor pᵢ of Euclidean(node,pᵢ)+length(original verified final anchor pathᵢ). Triangle inequality proves it is no weaker than direct Euclidean and no greater than a completed path's cost. No artificial graph edge, no heuristic route acceptance.
- Finite search maximum 24000 distinct accepted expansion iterations (existing actual station allocation already uses that limit); 10 seconds monotonic wall-clock search budget with 6ms cooperative slices, scheduler.yield or setTimeout(0). An indivisible original synchronous expansion/anchor/clearance operation is not preemptible; no result is started after the deadline. Actual render responsiveness and route outcome still require official gameplay. No hidden repeated search.
- Each asynchronous boundary verifies current request and original exact role foot, current signed revision, resident ground object, network invalidation epoch and original retained road revision; the actual UI available(mode), live/non-hidden/accepted visualReturnScope equals the original session scope. The guide separates the supersedable long-search-only phase from the existing serialized bookmark phase. New valid selection or explicit cancel invalidates the older owner job; its finally cannot clear the newer job, its UI failure cannot replace newer intent; existing acknowledged bookmark semantics remain. Cancel appears while actively searching, without running an additional gate-preview query merely to show it. A stale scope can only cancel local work, not send a bookmark write. V3 retains a non-persisted stillValid closure for precisely the long route's original resident ground identity, map pin and route epoch, rechecked at selection, immediately before the authoritative bookmark, and after its acknowledgement before following. If the bookmark was already acknowledged, the original target update is retained but stale points are never followed. Pure walk also rechecks the original ui.travelling() native tram/train and other transport state. Moving, changed scope, map or road epoch cancels the stale result; no location write or freeze, manual recheck or retry. Same-side connector retains its exact original eligibility; if long, uses remainder of same deadline and 24000 cap (initial search failed without anchors, not already-expanded search), no public endpoint relaxation.
- Failed search reports actual budget/deadline/exhausted/anchor/cancelled status without private position or identity logging. No network requests added. A budget/deadline stop is not a route. Existing user-facing suggested route discovery remains honest.

Actual R1252 modern entry parent SHA d9bbd94fb1f4a7536f461c389f4a5100e849697fa3c8e38f704a3e7974fa147f. Six original leaf source pins and exact original spans:
```json
{
  "streets": {
    "parent": "9e1491298dcbc051d99479e4f75733d7e7e1cd25c9c8f342ba1d822153d7355d",
    "candidate": "54b6235c99c39441d9fa30b391c3ddfdc7118abf917a15fe79cc20f9bd3c41e2",
    "spans": [
      [
        4664,
        4690
      ],
      [
        5850,
        5874
      ],
      [
        16607,
        16707
      ],
      [
        16754,
        16924
      ],
      [
        17095,
        17226
      ],
      [
        17692,
        17968
      ],
      [
        18183,
        18325
      ],
      [
        20439,
        20611
      ]
    ],
    "inverse": true
  },
  "ground": {
    "parent": "344e14f3fd0821fc2066efd63189cbfc5e3badf433160c147e02af180a8a3e40",
    "candidate": "51bdb4406a6b310a7d139bc55d936a9de25f7811ef968e3770cecf887721181b",
    "spans": [
      [
        27376,
        27530
      ]
    ],
    "inverse": true
  },
  "link": {
    "parent": "f4779b59b34ab5d74471be00740d5144e99d3a3d526aeed408a52387ea5aee88",
    "candidate": "5b152a3f6379fb90a4c66866e6cc1f0f8fe53a0a6c22f867e5992df6e0ecfe4a",
    "spans": [
      [
        710,
        737
      ],
      [
        7718,
        7793
      ]
    ],
    "inverse": true
  },
  "session": {
    "parent": "74a2b133fc7eccc086d2442cce4c8856ccd711507e70e0038d51cc23185459b2",
    "candidate": "09229030a9dcad6d6be29b148d64cbfcda95c6f027c3f5a6f5b1fce991c41ebc",
    "spans": [
      [
        232,
        272
      ],
      [
        322,
        358
      ],
      [
        76146,
        76195
      ],
      [
        76583,
        76626
      ],
      [
        78404,
        78557
      ],
      [
        78849,
        79216
      ],
      [
        79217,
        79539
      ],
      [
        79550,
        79631
      ],
      [
        79798,
        79934
      ]
    ],
    "inverse": true
  },
  "guide": {
    "parent": "22ea0c98c3214137a673e263797a03cf8c2b25d237c5e9e674d8afa8d9236740",
    "candidate": "3fdff5a85717d11bb8b1035df54d77c46012242cb0ce3e336132852d026debcc",
    "spans": [
      [
        11771,
        11837
      ],
      [
        12042,
        12176
      ],
      [
        12987,
        13027
      ],
      [
        13032,
        13371
      ],
      [
        13372,
        13620
      ],
      [
        13687,
        14009
      ],
      [
        14010,
        14052
      ],
      [
        15076,
        15146
      ],
      [
        15514,
        15563
      ],
      [
        15922,
        15989
      ],
      [
        17240,
        17360
      ]
    ],
    "inverse": true
  },
  "game": {
    "parent": "03b6ea2c6be8db13b8358aced76c4d318347eebdd7806d8dc7e879708dc0fb22",
    "candidate": "aed2bbaafbb623dbb913725cad1c7953201abaec08f65e834b452133f511d0a9",
    "spans": [
      [
        5220,
        5315
      ],
      [
        46721,
        46762
      ],
      [
        47057,
        47110
      ]
    ],
    "inverse": true
  }
}
```
Exact composer tools/compose-r1252-ordinary-long-walk-sliced.mjs. Node v24.24.0 actual complete JS syntax0; parent pins, original intervals and exact inverse checked against the retained exact R1252 sources; original synchronous shortestPath body unchanged:
```json
{
  "streets": {
    "parent": "9e1491298dcbc051d99479e4f75733d7e7e1cd25c9c8f342ba1d822153d7355d",
    "candidate": "54b6235c99c39441d9fa30b391c3ddfdc7118abf917a15fe79cc20f9bd3c41e2",
    "spans": [
      [
        4664,
        4690
      ],
      [
        5850,
        5874
      ],
      [
        16607,
        16707
      ],
      [
        16754,
        16924
      ],
      [
        17095,
        17226
      ],
      [
        17692,
        17968
      ],
      [
        18183,
        18325
      ],
      [
        20439,
        20611
      ]
    ],
    "inverse": true,
    "syntax": 0,
    "wrongParentRejected": true,
    "oldShortestPathExact": true
  },
  "ground": {
    "parent": "344e14f3fd0821fc2066efd63189cbfc5e3badf433160c147e02af180a8a3e40",
    "candidate": "51bdb4406a6b310a7d139bc55d936a9de25f7811ef968e3770cecf887721181b",
    "spans": [
      [
        27376,
        27530
      ]
    ],
    "inverse": true,
    "syntax": 0,
    "wrongParentRejected": true
  },
  "link": {
    "parent": "f4779b59b34ab5d74471be00740d5144e99d3a3d526aeed408a52387ea5aee88",
    "candidate": "5b152a3f6379fb90a4c66866e6cc1f0f8fe53a0a6c22f867e5992df6e0ecfe4a",
    "spans": [
      [
        710,
        737
      ],
      [
        7718,
        7793
      ]
    ],
    "inverse": true,
    "syntax": 0,
    "wrongParentRejected": true
  },
  "session": {
    "parent": "74a2b133fc7eccc086d2442cce4c8856ccd711507e70e0038d51cc23185459b2",
    "candidate": "09229030a9dcad6d6be29b148d64cbfcda95c6f027c3f5a6f5b1fce991c41ebc",
    "spans": [
      [
        232,
        272
      ],
      [
        322,
        358
      ],
      [
        76146,
        76195
      ],
      [
        76583,
        76626
      ],
      [
        78404,
        78557
      ],
      [
        78849,
        79216
      ],
      [
        79217,
        79539
      ],
      [
        79550,
        79631
      ],
      [
        79798,
        79934
      ]
    ],
    "inverse": true,
    "syntax": 0,
    "wrongParentRejected": true
  },
  "guide": {
    "parent": "22ea0c98c3214137a673e263797a03cf8c2b25d237c5e9e674d8afa8d9236740",
    "candidate": "3fdff5a85717d11bb8b1035df54d77c46012242cb0ce3e336132852d026debcc",
    "spans": [
      [
        11771,
        11837
      ],
      [
        12042,
        12176
      ],
      [
        12987,
        13027
      ],
      [
        13032,
        13371
      ],
      [
        13372,
        13620
      ],
      [
        13687,
        14009
      ],
      [
        14010,
        14052
      ],
      [
        15076,
        15146
      ],
      [
        15514,
        15563
      ],
      [
        15922,
        15989
      ],
      [
        17240,
        17360
      ]
    ],
    "inverse": true,
    "syntax": 0,
    "wrongParentRejected": true
  },
  "game": {
    "parent": "03b6ea2c6be8db13b8358aced76c4d318347eebdd7806d8dc7e879708dc0fb22",
    "candidate": "aed2bbaafbb623dbb913725cad1c7953201abaec08f65e834b452133f511d0a9",
    "spans": [
      [
        5220,
        5315
      ],
      [
        46721,
        46762
      ],
      [
        47057,
        47110
      ]
    ],
    "inverse": true,
    "syntax": 0,
    "wrongParentRejected": true
  }
}
```

The release owner must integrate serially with other shared session/cache changes (no competing edits here), recompute all affected actual cache edges, preserve signed map/current modern entry and production rollback. For this standalone parent, streets → ground/link; ground → world; world/link/guide → session; session/guide → game; game → city normal/retry → HTML. No other production binding, field, asset, or account is changed. Repeat official hospital reproduction; measure time/movement cancellation, then actual path if found, not merely plan/diagnostic. If budget/deadline still reached, examine formal retained linkage rather than unbounded repeats.
