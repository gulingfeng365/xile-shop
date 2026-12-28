# QA combination of independently verified source PRs #1360 and #1371

No upload/deploy/data changes; root owns the sole serial production release. Explicitly excludes #1342 because vehicle renderer is in signed 66 and any raw byte change requires static migration; #1361 and #1389 have open performance gates. Existing #1360 helper unchanged, only 2 exterior paint paths; #1371 ordinary and true vehicle opacity paths commute byte-for-byte with it. Source branch preserves original individual PR evidence and both cache suffixes. 

Exact R838 initial in-memory proof main 1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d → 0e973f9d89c94392b9f4f5b4e076021d93c6c30fc6d30d9b660262c0f53e77c7, 43 modules, 266→267 assets, 263 previous gzip assets/42 modules untouched, full inverse. The complete signed 66 supplied by root is fixed into parameterized read-only composer. It refuses new parent without a verified exact main/raw pins, actual orbit hash must remain identical to the previous real browser evidence; all 66 compressed AND decompressed bytes must match the original parent, and expected static digest 664c1cef3a3f7143d549a76ad07591af74c6f74e8beb21bb02e49d61678252e6 must be independently reproduced. R839 pending exact new pin; do not blindly replay R838 full package. 

Actual combined Chromium158 7 ordinary/door/rear/broad vehicle/mixed/same-viewport/mirrored cases and .49/.50/.51 (ordinary and genuine vehicle at each) exactly match independent validated visual candidates. Original hit polys7, original wide driver, 60 intercepted local requests, zero network, no steady canvas allocations. 30 paired warm p50 13.5→11.9/p90 33.9→22.8ms; isolated, not website performance or official acceptance. Existing #1360 six actual color endpoints/alpha results stay applicable as helper and its three color expressions are unchanged.

Tool `tools/world63-ready-visual-combo-readonly.mjs`: exported arrow accepts `{mainSHA,assetCount,moduleCount,rawPins:{"/city2d.js":sha,"/city2d-orbit.js":sha,"/open-world.html":sha}}`. Supply exact root-owned current pin and evaluate it wrapped as `async()=>await (<exported arrow>)(<pin>)` in authorized Cloudflare connector. It only GETs public packed code, transforms memory and returns proof; no upload/deploy or database operation. Root may use exact internal patched source in own approved stage. Do not reuse prior main if changed. 

Combined Chromium isolated test `tools/world63-ready-visual-combo-browser.mjs` accepts same public R838 graph and exact two merged candidate assets plus `core` two #1360 individual assets; uses local fixture route, no production account.

```json
{
  "originalPin": {
    "mainSHA": "1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d",
    "assetCount": 266,
    "moduleCount": 43,
    "rawPins": {
      "/city2d.js": "3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719",
      "/city2d-orbit.js": "920b72a37215df5bdaba1f0e0dd37b19676932b143286d7bbba91d9dc037b798",
      "/open-world.html": "8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6"
    }
  },
  "staticNames": [
    "/city2d-alignment.js",
    "/city2d-associations.js",
    "/city2d-atlas.js",
    "/city2d-boulevard.js",
    "/city2d-catalog.js",
    "/city2d-cities.js",
    "/city2d-coachwork.js",
    "/city2d-corridors.js",
    "/city2d-depot-title.js",
    "/city2d-development.js",
    "/city2d-district-infill-geography.js",
    "/city2d-district-infill-manifest.js",
    "/city2d-district-infill-polygons.js",
    "/city2d-district-infill.js",
    "/city2d-drive-ground.js",
    "/city2d-engine.mjs",
    "/city2d-farm-sites.js",
    "/city2d-fleet.js",
    "/city2d-g102-cabin.js",
    "/city2d-geometry.js",
    "/city2d-grid.js",
    "/city2d-hubs.js",
    "/city2d-institutions.js",
    "/city2d-jobs.js",
    "/city2d-junction.js",
    "/city2d-landscape.js",
    "/city2d-law.js",
    "/city2d-market.js",
    "/city2d-nation-data.js",
    "/city2d-nation.js",
    "/city2d-national-cover.js",
    "/city2d-network.js",
    "/city2d-parcels.js",
    "/city2d-projection.js",
    "/city2d-rail-cover.js",
    "/city2d-rail-land.js",
    "/city2d-rail-resume.js",
    "/city2d-rail-time.js",
    "/city2d-reading.js",
    "/city2d-region.js",
    "/city2d-residential-units.js",
    "/city2d-roam.js",
    "/city2d-rural-district-shard-loader.js",
    "/city2d-rural-existing-manifest.js",
    "/city2d-rural-existing.js",
    "/city2d-rural-family-interior.js",
    "/city2d-rural-feeder-manifest.js",
    "/city2d-rural-feeder-mount.js",
    "/city2d-rural-feeder.js",
    "/city2d-rural-housing-manifest.js",
    "/city2d-rural-housing-mount.js",
    "/city2d-rural-housing.js",
    "/city2d-rural-interior.js",
    "/city2d-rural-parcel-mount.js",
    "/city2d-rural-shard-index.js",
    "/city2d-rural-terrain-gate.js",
    "/city2d-schools.js",
    "/city2d-service.js",
    "/city2d-streets.js",
    "/city2d-territories.js",
    "/city2d-towers.js",
    "/city2d-traffic-panic.js",
    "/city2d-traffic.js",
    "/city2d-vehicle-lights.js",
    "/city2d-vehicles.js",
    "/city2d-works.js"
  ],
  "initialR838": {
    "mainBefore": "1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d",
    "mainAfter": "0e973f9d89c94392b9f4f5b4e076021d93c6c30fc6d30d9b660262c0f53e77c7",
    "modules": 43,
    "assetBefore": 266,
    "assetAfter": 267,
    "unchanged": 263,
    "otherModules": 42,
    "inverseExact": true,
    "patchOrderCommutes": true,
    "rows": [
      {
        "name": "/city2d.js",
        "before": "3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719",
        "after": "33e35a46429233f683355d934d339009270695c233f1f4d95bd97f9ef7bfc9f0",
        "gzipBefore": "d658af6490908a267e03abd711bef441044173a7b1431c2220f19e646a3df0c3",
        "gzipAfter": "07a044f12afaeafaf1a6bfe8e8a10cd0699272fa8b7c7b2243992540a57f27ff"
      },
      {
        "name": "/city2d-orbit.js",
        "before": "920b72a37215df5bdaba1f0e0dd37b19676932b143286d7bbba91d9dc037b798",
        "after": "38dc575ef27e1b7fc345e7ac1efc7d4e9646e9509dbca701fa4cfd8a7775e911",
        "gzipBefore": "cd120b83ebb258aa8fe15d6098b8bc37b3d15b2b80bb164a8e3cc9ea7c0b2389",
        "gzipAfter": "0fe952161f5885146e8501ecb28c9a49c823f8699308ba9ea98f487ffb49501a"
      },
      {
        "name": "/open-world.html",
        "before": "8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6",
        "after": "ddc66087e37cf1525b90097c9605eaa3bac47dd905da0a0268b74bc8dc302624",
        "gzipBefore": "50a3a7cced1885648aae33825ec1c0b68c260a06034f35d759c79d981488c832",
        "gzipAfter": "39eb25db7a206f8d4e0fd7e32f6dac8ceb7f20939465b38e836bde20e0161334"
      },
      {
        "name": "/city2d-twilight-visual.js",
        "before": null,
        "after": "50abb47b752a48acc5346482568ba1c4ae3ec6ac964871bb5bcb734da9b9d26e",
        "gzipAfter": "8a38d0c3caa4ae1c3859cd873b97817d523ed58abf0b9a653abd5e4381f13464"
      }
    ],
    "static": {
      "count": 62,
      "derivedDigest": "cc289a36aef6b91dfe3088d17e188b69d166734205d52b2736b7f5615ba40e7b",
      "alternative": "2a6b34d5fa58de3b6d802261facac1fc6243a6cfaf13e88b1aae10800c2048cc",
      "allOriginalCompressedExactly": true,
      "includesVehicles": true,
      "excludedChanges": true,
      "names": [
        "/city2d-alignment.js",
        "/city2d-associations.js",
        "/city2d-atlas.js",
        "/city2d-boulevard.js",
        "/city2d-catalog.js",
        "/city2d-cities.js",
        "/city2d-coachwork.js",
        "/city2d-corridors.js",
        "/city2d-depot-title.js",
        "/city2d-development.js",
        "/city2d-district-infill-geography.js",
        "/city2d-district-infill-manifest.js",
        "/city2d-district-infill-polygons.js",
        "/city2d-district-infill.js",
        "/city2d-drive-ground.js",
        "/city2d-farm-sites.js",
        "/city2d-fleet.js",
        "/city2d-g102-cabin.js",
        "/city2d-geometry.js",
        "/city2d-grid.js",
        "/city2d-hubs.js",
        "/city2d-institutions.js",
        "/city2d-jobs.js",
        "/city2d-junction.js",
        "/city2d-landscape.js",
        "/city2d-law.js",
        "/city2d-market.js",
        "/city2d-nation-data.js",
        "/city2d-nation.js",
        "/city2d-national-cover.js",
        "/city2d-network.js",
        "/city2d-parcels.js",
        "/city2d-projection.js",
        "/city2d-rail-cover.js",
        "/city2d-rail-land.js",
        "/city2d-rail-resume.js",
        "/city2d-rail-time.js",
        "/city2d-reading.js",
        "/city2d-region.js",
        "/city2d-residential-units.js",
        "/city2d-roam.js",
        "/city2d-rural-existing-manifest.js",
        "/city2d-rural-existing.js",
        "/city2d-rural-family-interior.js",
        "/city2d-rural-feeder-manifest.js",
        "/city2d-rural-feeder-mount.js",
        "/city2d-rural-feeder.js",
        "/city2d-rural-housing-manifest.js",
        "/city2d-rural-housing-mount.js",
        "/city2d-rural-housing.js",
        "/city2d-rural-interior.js",
        "/city2d-rural-parcel-mount.js",
        "/city2d-schools.js",
        "/city2d-service.js",
        "/city2d-streets.js",
        "/city2d-territories.js",
        "/city2d-towers.js",
        "/city2d-traffic-panic.js",
        "/city2d-traffic.js",
        "/city2d-vehicle-lights.js",
        "/city2d-vehicles.js",
        "/city2d-works.js"
      ]
    },
    "excluded": [
      "#1342 static vehicle lens",
      "#1361 north tower performance hold",
      "#1389 cue performance pending"
    ],
    "source": "R838 exact source-only composition, no write"
  },
  "browser": {
    "browser": "158.0.8127.0",
    "outside": 0,
    "miss": 0,
    "requests": 60,
    "candidate": "38dc575ef27e1b7fc345e7ac1efc7d4e9646e9509dbca701fa4cfd8a7775e911",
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
      },
      "combinedTwilightMask": [
        {
          "mix": 0.49,
          "ordinaryExact": {
            "pixels": 0,
            "sum": 0,
            "max": 0,
            "raw": 0,
            "support": 0
          },
          "driverExact": {
            "pixels": 0,
            "sum": 0,
            "max": 0,
            "raw": 0,
            "support": 0
          },
          "hits": 7
        },
        {
          "mix": 0.5,
          "ordinaryExact": {
            "pixels": 0,
            "sum": 0,
            "max": 0,
            "raw": 0,
            "support": 0
          },
          "driverExact": {
            "pixels": 0,
            "sum": 0,
            "max": 0,
            "raw": 0,
            "support": 0
          },
          "hits": 7
        },
        {
          "mix": 0.51,
          "ordinaryExact": {
            "pixels": 0,
            "sum": 0,
            "max": 0,
            "raw": 0,
            "support": 0
          },
          "driverExact": {
            "pixels": 0,
            "sum": 0,
            "max": 0,
            "raw": 0,
            "support": 0
          },
          "hits": 7
        }
      ]
    },
    "perf": {
      "old": {
        "p50": 13.5,
        "p90": 33.9000000001397,
        "max": 40.5
      },
      "new": {
        "p50": 11.899999999906868,
        "p90": 22.800000000046566,
        "max": 29.5
      },
      "newCanvases": 0
    }
  }
}
```
