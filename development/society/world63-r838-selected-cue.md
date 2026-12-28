# R838 chosen destination cue behind buildings (source candidate only)

Existing #29 visual/navigation readability problem. The current renderer draws the selected yellow destination arrow in the ground-marker loop, before the opaque original building facade, vehicles and weather. In reverse cameras, the entire existing arrow disappears even while the real destination remains selected. This source candidate defers only the single already-selected arrow during the ordinary outdoor map to the late visible layer, after exterior/facade and weather. Its ground circle, waypoint/path, other POI markers, original verification of the same door/ground position, id/selection, click/hit logic, rights and navigation are unchanged. No new clickable target or teleport. Indoor, scene, first-person, cab, bridge, and sporting modes retain the original arrow timing. Existing actual `stand` projection, original triangular outline, colors, screen dimensions and transform remain. No new assets except existing cache suffix; no new canvas or backend.

## Actual render reproduction and regression

Actual Chromium 158.0.8127.0, existing exact public R838 `coreStops` and original orbit facade renderer, with a neutral synthetic frontage atlas. The map locations are public real game core geometry, not a test player's position or an invented door. Exact candidate helper extracted from the patched main source and original inline arrow extracted from R838; no fake official interaction. Twenty-one exact public dependency asset hashes, 22 intercepted fixture requests, no external requests. Seven actual camera cases:
- Bank reverse view 0→187/187 visible arrow pixels.
- School reverse view 0→187/187.
- Supermarket reverse view 0→176/176.
- Bank north-facing view 30→176/176.
- School north-facing view 30→176/176.
- East/west-facing bank controls 184/184 and 190/190 remain unchanged visible.
- Every result retains all 31 original hit polygons, the exact actual projected original door coordinate, and no changed pixels outside the selected arrow support. The ground marker remains rendered before facade and is unchanged. Six original special-mode guard cases exclude early-layer deferral.

Actual screenshot `r838-selected-cue-before-after.png`, SHA256 004bde5de15e87d61b772891c85b12a07f10b68ac2f8cf3b714bf4eec0107981. Isolated browser evidence only, not official server/mobile acceptance.

## Performance boundary (not formal game acceptance)

Initial GPU readback 20 paired frames was noisy and showed p50 43.8→111.4ms/p90 87.8→280.3ms, despite no new raster canvas. One controlled CPU-backed real Canvas rerun, 50 alternating full-scene pairs: median 85.8→85.4ms; actual synchronous draw submission p50 .5→.4ms. Exact same selected-arrow helper alone 40 batches×100 paints median 2→1.9ms (roughly .02ms per cue), no additional renderer canvas. Tail remained volatile: full-frame p90 148.5→343.2ms, old maximum 6873.8ms, new maximum774.3ms; draw submission p90 4.3→9.7ms and cue100 p90 5.9→10.2ms. This fixture cannot support a total-FPS or overall latency claim. No stable median regression was measured under controlled conditions, but full in-game performance remains unverified; not a direct release recommendation. No further repetitive test planned, and all publishing remains paused by station owner.

Runner `tools/world63-r838-selected-cue-browser.mjs` and one controlled `tools/world63-r838-selected-cue-perf.mjs` accept `{graph:{"/path.js":{sha,text},...}}` containing the exact R838 public assets. Set `CHROMIUM_PATH`, optional `CHROMIUM_PACKAGE`, optional `EVIDENCE_PNG`. Both pin original public hashes, use only intercepted local fixture responses, and do not access any official player account.

```json
{
  "browser": "158.0.8127.0",
  "outside": 0,
  "miss": 0,
  "requests": 22,
  "specialModesUnchanged": 6,
  "result": [
    {
      "label": "bank reverse view",
      "id": "bank",
      "site": [
        640,
        520,
        "银行"
      ],
      "camera": [
        640,
        300,
        3.141592653589793
      ],
      "shapePixels": 187,
      "oldVisible": 0,
      "newVisible": 187,
      "extra": 0,
      "bounds": [
        349,
        155,
        370,
        169
      ],
      "screen": [
        360,
        183.6
      ],
      "oldPercent": 0,
      "newPercent": 1,
      "hits": 31
    },
    {
      "label": "school reverse view",
      "id": "school",
      "site": [
        190,
        520,
        "学校"
      ],
      "camera": [
        190,
        300,
        3.141592653589793
      ],
      "shapePixels": 187,
      "oldVisible": 0,
      "newVisible": 187,
      "extra": 0,
      "bounds": [
        349,
        155,
        370,
        169
      ],
      "screen": [
        360,
        183.6
      ],
      "oldPercent": 0,
      "newPercent": 1,
      "hits": 31
    },
    {
      "label": "shop reverse view",
      "id": "shop",
      "site": [
        640,
        200,
        "超市"
      ],
      "camera": [
        640,
        0,
        3.141592653589793
      ],
      "shapePixels": 176,
      "oldVisible": 0,
      "newVisible": 176,
      "extra": 0,
      "bounds": [
        349,
        168,
        370,
        182
      ],
      "screen": [
        360,
        196
      ],
      "oldPercent": 0,
      "newPercent": 1,
      "hits": 31
    },
    {
      "label": "bank north-facing view",
      "id": "bank",
      "site": [
        640,
        520,
        "银行"
      ],
      "camera": [
        640,
        620,
        6.283185307179586
      ],
      "shapePixels": 176,
      "oldVisible": 30,
      "newVisible": 176,
      "extra": 0,
      "bounds": [
        349,
        230,
        370,
        244
      ],
      "screen": [
        360,
        258
      ],
      "oldPercent": 0.17045454545454544,
      "newPercent": 1,
      "hits": 31
    },
    {
      "label": "school north-facing view",
      "id": "school",
      "site": [
        190,
        520,
        "学校"
      ],
      "camera": [
        190,
        620,
        6.283185307179586
      ],
      "shapePixels": 176,
      "oldVisible": 30,
      "newVisible": 176,
      "extra": 0,
      "bounds": [
        349,
        230,
        370,
        244
      ],
      "screen": [
        360,
        258
      ],
      "oldPercent": 0.17045454545454544,
      "newPercent": 1,
      "hits": 31
    },
    {
      "label": "bank east-facing view",
      "id": "bank",
      "site": [
        640,
        520,
        "银行"
      ],
      "camera": [
        820,
        500,
        1.5707963267948966
      ],
      "shapePixels": 184,
      "oldVisible": 184,
      "newVisible": 184,
      "extra": 0,
      "bounds": [
        329,
        180,
        350,
        194
      ],
      "screen": [
        340,
        208.4
      ],
      "oldPercent": 1,
      "newPercent": 1,
      "hits": 31
    },
    {
      "label": "bank west-facing view",
      "id": "bank",
      "site": [
        640,
        520,
        "银行"
      ],
      "camera": [
        380,
        500,
        -1.5707963267948966
      ],
      "shapePixels": 190,
      "oldVisible": 190,
      "newVisible": 190,
      "extra": 0,
      "bounds": [
        369,
        130,
        390,
        144
      ],
      "screen": [
        380,
        158.8
      ],
      "oldPercent": 1,
      "newPercent": 1,
      "hits": 31
    }
  ],
  "hidden": 5,
  "clear": 2,
  "perf": {
    "old": {
      "p50": 43.800000000046566,
      "p90": 87.79999999993015,
      "max": 148.69999999995343
    },
    "new": {
      "p50": 111.40000000002328,
      "p90": 280.30000000004657,
      "max": 450.19999999995343
    },
    "newCanvases": 0
  }
}
```

```json
{
  "browser": "158.0.8127.0",
  "outside": 0,
  "miss": 0,
  "requests": 22,
  "mode": "CPU-backed actual scene and exact selected arrow",
  "frames": {
    "old": {
      "p50": 85.80000000004657,
      "p90": 148.5,
      "max": 6873.79999999993
    },
    "new": {
      "p50": 85.39999999990687,
      "p90": 343.19999999995343,
      "max": 774.3000000000466
    }
  },
  "drawCalls": {
    "old": {
      "p50": 0.5,
      "p90": 4.300000000046566,
      "max": 20.300000000046566
    },
    "new": {
      "p50": 0.4000000001396984,
      "p90": 9.699999999953434,
      "max": 179
    }
  },
  "cue100": {
    "old": {
      "p50": 2,
      "p90": 5.900000000139698,
      "max": 69.89999999990687
    },
    "new": {
      "p50": 1.8999999999068677,
      "p90": 10.199999999953434,
      "max": 16.799999999813735
    }
  },
  "newCanvases": 0
}
```


## Exact release preflight (read-only; not release-ready)

`tools/world63-r838-selected-cue-compose.mjs` rejects a changed actual R838 main, modifies only exact city2d and shell cache references in memory, no deploy/upload/database call. Parent main 1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d → candidate 1032df8e6aa2cd0f5f0fdd98e552efa1a368d7acf48a6bc22797ea15030cfb59, all 43 modules, 266 gzip assets, 264 other assets and 42 server modules unchanged and full inverse exact. Its city paint slots commute byte-identically with #1360. The map geometry/static 66 SHA digest remains 664c1cef3a3f7143d549a76ad07591af74c6f74e8beb21bb02e49d61678252e6. Root combines independently changed cache suffixes at the final exact current version, never replay an old whole artifact. No source merge, production deploy, user data, permission or binding change is performed here.

```json
{
  "mainBefore": "1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d",
  "mainAfter": "1032df8e6aa2cd0f5f0fdd98e552efa1a368d7acf48a6bc22797ea15030cfb59",
  "modules": 43,
  "assets": 266,
  "unchanged": 264,
  "otherModules": 42,
  "inverseExact": true,
  "commutesWith1360City": true,
  "rows": [
    {
      "name": "/city2d.js",
      "before": "3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719",
      "after": "a063c96d253b3f394dba8d5f5d96b8c1762e626951bed420b16d228142e9c5a7",
      "gzipBefore": "d658af6490908a267e03abd711bef441044173a7b1431c2220f19e646a3df0c3",
      "gzipAfter": "d94ef7bafbd537df9a7f74675ae3010a01cd460201df06d9ceea0117db807f49"
    },
    {
      "name": "/open-world.html",
      "before": "8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6",
      "after": "fedc89efdd916cddaf62deb612732c42b0076167e68698015e9436300980f04d",
      "gzipBefore": "50a3a7cced1885648aae33825ec1c0b68c260a06034f35d759c79d981488c832",
      "gzipAfter": "70305b6fd561660c5179f358232068201e7c8f9e287dcb16ef94f67d5e943a8c"
    }
  ]
}
```
