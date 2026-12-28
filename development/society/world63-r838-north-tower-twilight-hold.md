# R838 north-facing tower twilight candidate — HOLD performance gate

Source development only. Owner group 10. Parent has explicitly paused production publishing.

The original public world clock already yields a smooth curve (18.74/18.75/18.76h = .49000059/.5/.50999941). Original north-facing `drawElevation` consumes a Boolean, with the building window scene jumping at .5. The independent optional helper blends the original day/night rasters, preserving the original feather formula and same visible bounds, keeps only 6 mixed entries plus one feather backing within 362×8192 pixels total, reuses stable 1% light buckets, and releases every additional raster outside twilight. It leaves the original `city2d-towers.js`, `city2d-streets.js`, `city2d-projection.js`, clock, road/navigation/static-owner geometry and formal state byte-identical. No movement, vehicle rules, rights, or data writes.

**Not eligible for publication.** Actual Chromium 158.0.8127.0 on the pinned public local assets reproduced the old visual discontinuity and passed visual/geometry and additional raster cap assertions. In the first cached implementation, isolated 30-frame single tower p50 31→28.5ms, p90 66→50.9ms; the later endpoint/cache exact implementation p50 30.4→44.7ms and p90 67.1→153.5ms. Four-tower stable p50 .5→.6ms, p90 .9→1.2ms, and moving cutout 48.1→5.8ms/p90 102.6→10.4ms. Timing is noisy (single tower slower than dense) and does not justify claiming no regression. Keep this draft source isolated until a reproducible controlled full-scene performance measurement confirms no harm, or redesign while preserving the original 66-input revision. The orbit/lamp-only candidate is separately deliverable and does **not** use this north helper.

## Actual evidence

- 23/23 pinned source/candidate assets SHA256 exact; Chromium 158 local fixture only, 47 intercepted requests, zero external network.
- Six render cases passed, both endpoints bit-identical RGBA, no candidate opacity outside the day/night endpoint union. Visible channel max old jump→max adjacent 1% jump: north without mask 255→3; north with original mask 170→3; orbit 155→2; lamp 38→1. All 18 orbit hit polygons unchanged; fractional lamp alpha unchanged. Extra cache peak 2755544 pixels/7 backing canvases (limit 2965504), then 0 pixels/0 after endpoint. Native readback snapshot is attached: `r838-north-tower-twilight-before-after.png` SHA256 2871852e27c2931a4701570139698b1e9a7a2ba7f46376f39eed0918fbca94bd. It is isolated visual evidence, not official website or real FPS acceptance.

Browser runner: `tools/world63-r838-twilight-browser.mjs`. Supply the exact known public asset graph JSON `{graph:{"/path.js":{sha,text},...},candidate:{"/city2d-orbit.js":string,"/city2d-twilight-visual.js":string}}`. Runner pins every raw SHA, uses actual Playwright/Chromium with intercepted local origin, no signed account. Set `CHROMIUM_PATH`, optional `CHROMIUM_PACKAGE`, `EVIDENCE_PNG`, and pass fixture JSON. The actual result:

```json
{
  "browser": "158.0.8127.0",
  "networkOutsideFixture": 0,
  "unexpected": 0,
  "requests": 47,
  "tests": {
    "North tower without fade": {
      "endpoints": [
        {
          "count": 0,
          "sum": 0,
          "max": 0,
          "alpha": 0,
          "mask": 0,
          "raw": 0
        },
        {
          "count": 0,
          "sum": 0,
          "max": 0,
          "alpha": 0,
          "mask": 0,
          "raw": 0
        }
      ],
      "endpointsExact": true,
      "oldJump": {
        "count": 76287,
        "sum": 16527621,
        "max": 255,
        "alpha": 255,
        "mask": 70,
        "raw": 16530244
      },
      "steps": [
        {
          "count": 122356,
          "sum": 276204,
          "max": 3,
          "alpha": 3,
          "mask": 14,
          "raw": 280949
        },
        {
          "count": 124272,
          "sum": 236377,
          "max": 3,
          "alpha": 3,
          "mask": 4,
          "raw": 240402
        }
      ],
      "outside": 0,
      "maxExpectedError": 1
    },
    "North tower with existing cutout": {
      "endpoints": [
        {
          "count": 0,
          "sum": 0,
          "max": 0,
          "alpha": 0,
          "mask": 0,
          "raw": 0
        },
        {
          "count": 0,
          "sum": 0,
          "max": 0,
          "alpha": 0,
          "mask": 0,
          "raw": 0
        }
      ],
      "endpointsExact": true,
      "oldJump": {
        "count": 69872,
        "sum": 8328020,
        "max": 170,
        "alpha": 169,
        "mask": 8,
        "raw": 17785201
      },
      "steps": [
        {
          "count": 65786,
          "sum": 159339,
          "max": 3,
          "alpha": 2,
          "mask": 1,
          "raw": 300238
        },
        {
          "count": 64408,
          "sum": 113807,
          "max": 2,
          "alpha": 1,
          "mask": 0,
          "raw": 246502
        }
      ],
      "outside": 0,
      "maxExpectedError": 1.1000000000000014
    },
    "Street lamp": {
      "endpoints": [
        {
          "count": 0,
          "sum": 0,
          "max": 0,
          "alpha": 0,
          "mask": 0,
          "raw": 0
        },
        {
          "count": 0,
          "sum": 0,
          "max": 0,
          "alpha": 0,
          "mask": 0,
          "raw": 0
        }
      ],
      "endpointsExact": true,
      "oldJump": {
        "count": 42,
        "sum": 2646,
        "max": 38,
        "alpha": 0,
        "mask": 0,
        "raw": 2646
      },
      "steps": [
        {
          "count": 42,
          "sum": 42,
          "max": 1,
          "alpha": 0,
          "mask": 0,
          "raw": 42
        },
        {
          "count": 0,
          "sum": 0,
          "max": 0,
          "alpha": 0,
          "mask": 0,
          "raw": 0
        }
      ],
      "outside": 0,
      "maxExpectedError": 0
    },
    "Street lamp fractional rotated": {
      "endpoints": [
        {
          "count": 0,
          "sum": 0,
          "max": 0,
          "alpha": 0,
          "mask": 0,
          "raw": 0
        },
        {
          "count": 0,
          "sum": 0,
          "max": 0,
          "alpha": 0,
          "mask": 0,
          "raw": 0
        }
      ],
      "endpointsExact": true,
      "oldJump": {
        "count": 77,
        "sum": 4301,
        "max": 38,
        "alpha": 0,
        "mask": 0,
        "raw": 4748
      },
      "steps": [
        {
          "count": 70,
          "sum": 70,
          "max": 1,
          "alpha": 0,
          "mask": 0,
          "raw": 76
        },
        {
          "count": 0,
          "sum": 0,
          "max": 0,
          "alpha": 0,
          "mask": 0,
          "raw": 1
        }
      ],
      "outside": 0,
      "maxExpectedError": 0
    },
    "Rotated tower": {
      "endpoints": [
        {
          "count": 0,
          "sum": 0,
          "max": 0,
          "alpha": 0,
          "mask": 0,
          "raw": 0
        },
        {
          "count": 0,
          "sum": 0,
          "max": 0,
          "alpha": 0,
          "mask": 0,
          "raw": 0
        }
      ],
      "endpointsExact": true,
      "oldJump": {
        "count": 12665,
        "sum": 1786086,
        "max": 155,
        "alpha": 0,
        "mask": 0,
        "raw": 1786086
      },
      "steps": [
        {
          "count": 10088,
          "sum": 20153,
          "max": 2,
          "alpha": 0,
          "mask": 0,
          "raw": 20153
        },
        {
          "count": 10269,
          "sum": 22722,
          "max": 2,
          "alpha": 0,
          "mask": 0,
          "raw": 22734
        }
      ],
      "outside": 0,
      "maxExpectedError": 0,
      "hits": 18
    },
    "Rotated tower with fade": {
      "endpoints": [
        {
          "count": 0,
          "sum": 0,
          "max": 0,
          "alpha": 0,
          "mask": 0,
          "raw": 0
        },
        {
          "count": 0,
          "sum": 0,
          "max": 0,
          "alpha": 0,
          "mask": 0,
          "raw": 0
        }
      ],
      "endpointsExact": true,
      "oldJump": {
        "count": 12487,
        "sum": 1522390,
        "max": 155,
        "alpha": 0,
        "mask": 0,
        "raw": 1776981
      },
      "steps": [
        {
          "count": 8737,
          "sum": 16648,
          "max": 2,
          "alpha": 0,
          "mask": 0,
          "raw": 19897
        },
        {
          "count": 9001,
          "sum": 19295,
          "max": 2,
          "alpha": 0,
          "mask": 0,
          "raw": 22522
        }
      ],
      "outside": 0,
      "maxExpectedError": 0,
      "hits": 18
    }
  },
  "performance": {
    "tower": {
      "old": {
        "p50": 30.399999999906868,
        "p90": 67.10000000009313,
        "max": 597.6999999997206,
        "created": 0
      },
      "new": {
        "p50": 44.700000000186265,
        "p90": 153.5,
        "max": 610.8000000002794,
        "created": 0
      }
    },
    "orbit": {
      "old": {
        "p50": 17.5,
        "p90": 40.89999999990687,
        "max": 45.200000000186265,
        "created": 0
      },
      "new": {
        "p50": 4.899999999906868,
        "p90": 11.5,
        "max": 12.5,
        "created": 0
      }
    },
    "dense": {
      "old": {
        "p50": 0.5,
        "p90": 0.8999999999068677,
        "max": 1.6000000000931323,
        "created": 0
      },
      "new": {
        "p50": 0.599999999627471,
        "p90": 1.2000000001862645,
        "max": 1.6000000000931323,
        "created": 0
      }
    },
    "moving": {
      "old": {
        "p50": 48.10000000009313,
        "p90": 102.60000000009313,
        "max": 165,
        "created": 0
      },
      "new": {
        "p50": 5.7999999998137355,
        "p90": 10.399999999906868,
        "max": 13.699999999720603,
        "created": 0
      }
    }
  },
  "cache": {
    "peak": {
      "pixels": 2755544,
      "live": 7
    },
    "cleared": {
      "pixels": 0,
      "live": 0
    },
    "limit": 2965504
  },
  "clock": [
    0.49000059259259104,
    0.5,
    0.509999407407409
  ],
  "scratchCanvasSizes": [
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      482
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      482
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      930
    ],
    [
      362,
      1676
    ],
    [
      362,
      1676
    ],
    [
      362,
      1734
    ],
    [
      362,
      1734
    ],
    [
      362,
      1791
    ],
    [
      362,
      1791
    ],
    [
      362,
      1849
    ],
    [
      362,
      1849
    ],
    [
      362,
      1676
    ],
    [
      362,
      1676
    ],
    [
      362,
      1734
    ],
    [
      362,
      1734
    ],
    [
      362,
      1791
    ],
    [
      362,
      1791
    ],
    [
      362,
      1849
    ],
    [
      362,
      1849
    ],
    [
      362,
      1676
    ],
    [
      362,
      1676
    ],
    [
      362,
      1734
    ],
    [
      362,
      1734
    ]
  ]
}
```

Read-only exact R838 composer `tools/world63-r838-north-tower-twilight-compose.mjs` (stored separately from the core-only composer). Its input main must still be 1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d; candidate eacb10cdfb6c20cf55f4c695fdeac5753905f3e53e92287d8a2fe1c81fa8f14c (includes the independent core). 43 modules, 42 unrelated byte-identical, assets 266→267, 263 unaffected and exact inverse. Neither staged nor published. Root's verified static dependency digest remains 664c1cef3a3f7143d549a76ad07591af74c6f74e8beb21bb02e49d61678252e6. If core later publishes, repin once on actual new baseline; do not replay old bundle or force deployment.

```json
{
  "mainBefore": "1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d",
  "mainAfter": "eacb10cdfb6c20cf55f4c695fdeac5753905f3e53e92287d8a2fe1c81fa8f14c",
  "modules": 43,
  "assetBefore": 266,
  "assetAfter": 267,
  "unchanged": 263,
  "otherModules": 42,
  "inverseExact": true,
  "rows": [
    {
      "name": "/city2d.js",
      "before": "3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719",
      "after": "903082cedec5b566dd901b62a9c1b1a45efbd47badd263033b501c8ed876b817",
      "gzipBefore": "d658af6490908a267e03abd711bef441044173a7b1431c2220f19e646a3df0c3",
      "gzipAfter": "e0ea4bd7cddecbe7d7b954b6cc936e96122f6cce3c6123a3338045c0508470c2"
    },
    {
      "name": "/city2d-orbit.js",
      "before": "920b72a37215df5bdaba1f0e0dd37b19676932b143286d7bbba91d9dc037b798",
      "after": "3268d611d9ea8ac8a35880dadafb61e97d73cdf52ea5f2895eecf63f31d7411d",
      "gzipBefore": "cd120b83ebb258aa8fe15d6098b8bc37b3d15b2b80bb164a8e3cc9ea7c0b2389",
      "gzipAfter": "97a02aa1e0c8af9e85a9373bf7d9b76c645ef467bd303f06f1cdf899ae4cd1a5"
    },
    {
      "name": "/open-world.html",
      "before": "8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6",
      "after": "495081f71c127e1af3fcfa39dc2da7e81790ad1ddd91c546c3bedf1d8d2d75c7",
      "gzipBefore": "50a3a7cced1885648aae33825ec1c0b68c260a06034f35d759c79d981488c832",
      "gzipAfter": "630e412364bf3b03964fa815a15003cf59b5b504a3f9eee5cedddcd187eaa635"
    },
    {
      "name": "/city2d-twilight-visual.js",
      "before": null,
      "after": "11e5a27d3bbd15ddb66309f4a88b519f809b4131442bd6a936d66808a35c7fa1",
      "gzipAfter": "ef5dfecd49add0676b5889d4ea0415567186c615e14a2870b3b891ec8d275fb3"
    }
  ],
  "streetscapeRefs": [
    "/city2d.js"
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
