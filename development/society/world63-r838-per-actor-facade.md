# R838 per-actor facade reveal: walking next to a vehicle must not erase a building

Source-only visual regression fix for #29. Publication remains stopped; not a formal deployment/website acceptance.

Actual existing orbit painter has one scene-wide `wide` flag. Any actor with vehicle or rescue `focus` causes every ordinary pedestrian, including the player, to bypass the real existing `facadeFocus` coverage result and use a 220-unit vehicle aperture instead of the ordinary 114-unit aperture. Thus even a car elsewhere on the same screen can fade a doorway building behind someone standing in front. This patch tags each existing camera focus point with its true original paint type. Unrelated ordinary pedestrians always pass the original coverage predicate and retain the ordinary aperture. Genuine vehicle/rescue endpoints and the current actual vehicle centre retain the original wide reveal. It does not alter collision or walking geometry, navigation, hit polygons, facade sorting, route/door rights, camera, static-map files, polling or any formal records. The original crop/mask LRU and 20M-pixel cache remain; only the mask cache key includes individual paint flags.

## Actual rendering evidence

Chromium 158.0.8127.0, 21 exact original public dependency assets, 1 exact candidate, 39 intercepted local requests, zero outside network. Both endpoint atlases are warmed before capturing each real frame, so optional asynchronous ImageBitmap promotion cannot skew the captured comparison. Raw facade pixels before/after are captured without synthetic actor pixels to isolate the effect. The attached screenshot also shows clearly labelled synthetic walker/car silhouettes drawn through the actual painter ordering; they are test objects, not official character/vehicle records or new game art.

- Front-door pedestrian, existing geometry says not covered: unrelated car caused **47,435** changed facade alpha pixels, max alpha drop250, including 72 pixels opened/closed. New result exactly the ordinary original opaque frame, zero RGBA difference.
- Rear pedestrian, existing legitimate coverage: unrelated car incorrectly enlarged 43,862 alpha pixels; new result exactly the original normal pedestrian aperture; legitimate 30,785 changed feather pixels relative to fade-off preserved.
- True driver vehicle: old/new wide aperture entirely bit-identical; broad compared to normal pedestrian remains 48,108 changed alpha pixels. No loss of legitimate vehicle reveal.
- Multiple actors: original unrelated wide leak47,438 pixels; corrected0.
- Same viewport car at synthetic [220,-170], walker [0,0]: 47,435→0. The actual render screenshot includes both simple marker silhouettes through the real painter.
- Mirrored camera yaw front/rear 45,924/42,392→0.
- Exact original seven hit polygons, fade-off and ordinary single pedestrian rendering all preserved. Two unrelated cars do not enlarge the hole.
- 30 alternating warm frames first p50 15.5→15.7ms/p90 36.4→36.5. Second under substantial shared-browser load p50 88.8→80.1/p90 232.3→274.2. Both zero steady raster allocations. These are noisy fixture render/readback timings, not total production FPS; no new backing canvas, static geometry, or cache capacity is introduced.

Actual PNG `r838-per-actor-facade-before-after.png` SHA256 16bdc11611a4d71b8e9ca883142a471f020a709e29ac23e647424fbb1ecf3000. Runner `tools/world63-r838-per-actor-facade-browser.mjs` accepts exact JSON `{graph:{"/path.js":{sha,text},...},candidate:{"/city2d-orbit.js":string}}`, validates SHA-pins, intercepts all fixture browser requests, performs actual draw/readbacks and records screenshot. Set `CHROMIUM_PATH`, optional `CHROMIUM_PACKAGE`, `EVIDENCE_PNG`.

```json
{
  "browser": "158.0.8127.0",
  "outside": 0,
  "miss": 0,
  "requests": 39,
  "candidate": "24f05afdcf0130081fc56de114c87cba83011a01d8e6950b62ab824973a8938f",
  "results": {
    "door-front": {
      "world": [
        0,
        -10
      ],
      "coversPerson": false,
      "hits": 7,
      "originalLeak": {
        "pixels": 47435,
        "sum": 8265846,
        "max": 250,
        "raw": 9009187,
        "support": 72
      },
      "correctedLeak": {
        "pixels": 0,
        "sum": 0,
        "max": 0,
        "raw": 0,
        "support": 0
      },
      "ordinaryExact": true,
      "vehiclePlusTwoExact": true,
      "fadeOffExact": true,
      "maskOpacity": {
        "pixels": 0,
        "sum": 0,
        "max": 0,
        "raw": 0,
        "support": 0
      }
    },
    "behind-facade": {
      "world": [
        0,
        130
      ],
      "coversPerson": true,
      "hits": 7,
      "originalLeak": {
        "pixels": 43862,
        "sum": 4656846,
        "max": 227,
        "raw": 5360620,
        "support": 127
      },
      "correctedLeak": {
        "pixels": 0,
        "sum": 0,
        "max": 0,
        "raw": 0,
        "support": 0
      },
      "ordinaryExact": true,
      "vehiclePlusTwoExact": true,
      "fadeOffExact": true,
      "maskOpacity": {
        "pixels": 30785,
        "sum": 5117295,
        "max": 250,
        "raw": 5488144,
        "support": 2
      }
    },
    "genuineVehicle": {
      "exact": {
        "pixels": 0,
        "sum": 0,
        "max": 0,
        "raw": 0,
        "support": 0
      },
      "broadVsPedestrian": {
        "pixels": 48108,
        "sum": 6176430,
        "max": 255,
        "raw": 22617169,
        "support": 31092
      },
      "hits": 7
    },
    "multiActor": {
      "actualOldLeak": {
        "pixels": 47438,
        "sum": 10087376,
        "max": 255,
        "raw": 24431914,
        "support": 23672
      },
      "after": {
        "pixels": 0,
        "sum": 0,
        "max": 0,
        "raw": 0,
        "support": 0
      },
      "hits": 7
    },
    "sameViewport": {
      "car": [
        220,
        -170
      ],
      "person": [
        0,
        0
      ],
      "originalLeak": {
        "pixels": 47435,
        "sum": 8265846,
        "max": 250,
        "raw": 9009187,
        "support": 72
      },
      "after": {
        "pixels": 0,
        "sum": 0,
        "max": 0,
        "raw": 0,
        "support": 0
      },
      "hits": 7
    },
    "mirror-front": {
      "world": [
        0,
        -10
      ],
      "covers": false,
      "old": {
        "pixels": 45924,
        "sum": 8203022,
        "max": 250,
        "raw": 8911872,
        "support": 87
      },
      "after": {
        "pixels": 0,
        "sum": 0,
        "max": 0,
        "raw": 0,
        "support": 0
      },
      "hits": 7
    },
    "mirror-rear": {
      "world": [
        0,
        130
      ],
      "covers": true,
      "old": {
        "pixels": 42392,
        "sum": 4601362,
        "max": 227,
        "raw": 5187102,
        "support": 49
      },
      "after": {
        "pixels": 0,
        "sum": 0,
        "max": 0,
        "raw": 0,
        "support": 0
      },
      "hits": 7
    }
  },
  "perf": {
    "old": {
      "p50": 88.79999999981374,
      "p90": 232.29999999981374,
      "max": 450.79999999981374
    },
    "new": {
      "p50": 80.09999999962747,
      "p90": 274.20000000018626,
      "max": 945.4000000003725
    },
    "newCanvases": 0
  }
}
```


## Exact same-version candidate and source integration

`tools/world63-r838-per-actor-facade-compose.mjs` is read-only and pin-gated, no upload/deploy/database operation. R838 parent SHA 1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d → exact independent candidate d1a95a955acfc8287393a9137b984323350c0391046b30d43b96f99053f09c0e, 43 modules and 266 gzip assets both unchanged count, 42 server modules/263 other assets byte-identical, three asset deltas only (orbit, city import cache, shell city cache); exact byte-for-byte inverse. Original verified 66-static-source digest remains 664c1cef3a3f7143d549a76ad07591af74c6f74e8beb21bb02e49d61678252e6. Its orbit paint slots commute byte-exactly with #1360 twilight interpolation in either order. Source `site/city2d-orbit.js` and shell cache suffix only; after root selects integration order, preserve both unique visual changes and combine cache suffixes rather than overwriting the other branch. Do not replay old complete bundle. No staging, deploy, actual production write, or permissions changed.

```json
{
  "mainBefore": "1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d",
  "mainAfter": "d1a95a955acfc8287393a9137b984323350c0391046b30d43b96f99053f09c0e",
  "modules": 43,
  "assetBefore": 266,
  "assetAfter": 266,
  "unchanged": 263,
  "otherModules": 42,
  "inverseExact": true,
  "commutesWith1360Orbit": true,
  "rows": [
    {
      "name": "/city2d.js",
      "before": "3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719",
      "after": "467e7b78443286164d2381efbc64468d62ba7dd42a7f2908074b438f2a7586de",
      "gzipBefore": "d658af6490908a267e03abd711bef441044173a7b1431c2220f19e646a3df0c3",
      "gzipAfter": "72cbf9836fa9d12ce572809b31f348ca9474307dc958c040da0755d032b0b699"
    },
    {
      "name": "/city2d-orbit.js",
      "before": "920b72a37215df5bdaba1f0e0dd37b19676932b143286d7bbba91d9dc037b798",
      "after": "24f05afdcf0130081fc56de114c87cba83011a01d8e6950b62ab824973a8938f",
      "gzipBefore": "cd120b83ebb258aa8fe15d6098b8bc37b3d15b2b80bb164a8e3cc9ea7c0b2389",
      "gzipAfter": "2379278b67fb2fb826dd72867a25ee5c81087e4511089adc863d053b46659dd2"
    },
    {
      "name": "/open-world.html",
      "before": "8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6",
      "after": "ed6ddc4c8495ae1a1f348e4da1d8e7c184ba3caa4819bd88e68e5ba38c871893",
      "gzipBefore": "50a3a7cced1885648aae33825ec1c0b68c260a06034f35d759c79d981488c832",
      "gzipAfter": "f237334e92cb699ae64cdee2e51916eb70acf349e33ed7dbc83e9b7b24f65a77"
    }
  ],
  "staticOriginal": [
    {
      "name": "/city2d-towers.js",
      "unchanged": true
    },
    {
      "name": "/city2d-streets.js",
      "unchanged": true
    },
    {
      "name": "/city2d-projection.js",
      "unchanged": true
    },
    {
      "name": "/city2d-world-calendar.js",
      "unchanged": true
    }
  ]
}
```
