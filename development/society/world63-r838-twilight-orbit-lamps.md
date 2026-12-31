# R838 exterior twilight — orbit and street lamps

Source-only fix for #29's abrupt day/night transition. Publication paused by the site owner. This independent candidate leaves the north-facing `drawElevation` path unchanged; its more expensive optional transition remains in a separate performance-hold draft.

The authoritative clock already returns a smooth light curve. At the existing .5 rendering threshold, the normal street lamps and orbit-facing windows, real side service entrances and fallback street lamps instead used a Boolean. This change keeps the old daytime/nighttime colors and original lens drawing and geometry, interpolates only those painted colors, and caps the existing orbit raster key to 101 shared 1% levels rather than creating an unbounded per-frame cache. Existing 20M-pixel orbit LRU, 1024 bounds cap, occlusion, camera, roads, static geometry, world clock, actual vehicle automatic/manual lamp states, legal behavior and server data remain unchanged. Main has only two paint call sites plus import/cache; source builder adds one asset after the existing orbit entry; shell cache revision follows. No production operation.

## Isolated actual Chromium acceptance

Chromium 158.0.8127.0 with 21 exact actual public R838 assets + 2 candidate assets (23/23 SHA256), 47 intercepted fixture requests, 0 outside requests. Six true Canvas drawing cases:
- regular street lamp and fractional rotated lamp: old visible channel jump 38 → at most 1 adjacent 1% step.
- rotated tower with/without existing feather: 155 → at most 2; exact 18 original hit polygons.
- rotated fallback lamp: 53 → at most 1.
- rotated side service entrance: 172 → at most 2; exact 7 original hit polygons.
- All day/night endpoints byte-identical RGBA, no new alpha silhouette, and alpha maximum error zero across both transitional steps. Actual clock at 18.74/18.75/18.76h matches .49/.5/.51. 30 paired/interleaved warm orbital frames p50 52.3→48.5ms, p90 127.8→139.3 (shared-software timing variation), zero additional steady raster canvases. Two earlier same-orbit-path warm measurements also reduced p50 (22.6→8.8 and 17.5→4.9ms). Not a claim of total game FPS.

Actual screenshot `r838-twilight-orbit-lamps-before-after.png` SHA256 2efe7bb39ea73f53a7c2128228349b3f0e5e970ecc6fa890da85329946179993, captured by the isolated actual Chromium; no official website acceptance.

Runner `tools/world63-r838-twilight-orbit-lamps-browser.mjs` accepts the exact public asset graph `{graph:{"/path.js":{sha,text},...},candidate:{"/city2d-orbit.js":string,"/city2d-twilight-visual.js":string}}`, validates all fixed SHA256s, and opens only a synthetic intercepted origin. Give fixture path, `CHROMIUM_PATH` (optionally `CHROMIUM_PACKAGE`), optional `EVIDENCE_PNG`. No account or production writes.

```json
{
  "browser": "158.0.8127.0",
  "networkOutsideFixture": 0,
  "unexpected": 0,
  "requests": 47,
  "tests": {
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
    },
    "Rotated fallback street lamp": {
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
        "count": 195,
        "sum": 11245,
        "max": 53,
        "alpha": 0,
        "mask": 0,
        "raw": 11245
      },
      "steps": [
        {
          "count": 0,
          "sum": 0,
          "max": 0,
          "alpha": 0,
          "mask": 0,
          "raw": 0
        },
        {
          "count": 182,
          "sum": 325,
          "max": 1,
          "alpha": 0,
          "mask": 0,
          "raw": 325
        }
      ],
      "outside": 0,
      "maxExpectedError": 0
    },
    "Rotated side service entrance": {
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
        "count": 4789,
        "sum": 609157,
        "max": 172,
        "alpha": 0,
        "mask": 0,
        "raw": 609157
      },
      "steps": [
        {
          "count": 4142,
          "sum": 7765,
          "max": 2,
          "alpha": 0,
          "mask": 0,
          "raw": 7765
        },
        {
          "count": 573,
          "sum": 1114,
          "max": 2,
          "alpha": 0,
          "mask": 0,
          "raw": 1146
        }
      ],
      "outside": 0,
      "maxExpectedError": 0,
      "hits": 7
    }
  },
  "performance": {
    "old": {
      "p50": 52.299999999813735,
      "p90": 127.79999999981374,
      "max": 211.10000000009313
    },
    "new": {
      "p50": 48.5,
      "p90": 139.29999999981374,
      "max": 252.29999999981374
    },
    "newCanvases": 0
  },
  "clock": [
    0.49000059259259104,
    0.5,
    0.509999407407409
  ]
}
```


## Candidate identity and rollback

Read-only `tools/world63-r838-twilight-orbit-lamps-compose.mjs` evaluates exact current Cloudflare R838 public packed code in memory, rejects any parent mismatch, modifies only 3 existing assets and inserts one visual helper, with exact byte-for-byte inverse. Source static 66 digest remains 664c1cef3a3f7143d549a76ad07591af74c6f74e8beb21bb02e49d61678252e6. Main R838 pin 1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d → candidate 7ca639f83743579934ac2b0f005eba646dc4a7436d7dfcd9f3a8427624db6f64; 43 modules intact, 42 unrelated modules untouched, 266→267 gzip assets, 263 unchanged. Only actual `/city2d.js` invokes the orbit renderer; actual city→orbit and shell→city cache references are changed. Existing `city2d-towers.js`, `city2d-streets.js`, `city2d-projection.js`, calendar bytes exact. No new binding, route, real time, map or user-data mutation. **Not staged, not deployed, not officially tested**. Root alone queues a later release when authorized; exact parent must be revalidated if production changes.

```json
{
  "mainBefore": "1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d",
  "mainAfter": "7ca639f83743579934ac2b0f005eba646dc4a7436d7dfcd9f3a8427624db6f64",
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
      "after": "71a8e4293c74aa1398dc9ce53946e0ea90d3daf224b72f374a13be755fba3301",
      "gzipBefore": "d658af6490908a267e03abd711bef441044173a7b1431c2220f19e646a3df0c3",
      "gzipAfter": "71a64b3ce2d5482e9cdc3d716f79da4f30ceca80c2a60fdfd5c34e53cfb7194b"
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
      "after": "50abb47b752a48acc5346482568ba1c4ae3ec6ac964871bb5bcb734da9b9d26e",
      "gzipAfter": "8a38d0c3caa4ae1c3859cd873b97817d523ed58abf0b9a653abd5e4381f13464"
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
