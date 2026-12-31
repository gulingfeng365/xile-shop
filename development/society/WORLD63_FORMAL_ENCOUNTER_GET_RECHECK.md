# #291 residual: protected formal encounter GET final read fence

## What actually remains

R797 has superseded the old R351 scene-frame module's authoritative identity, state, epoch and server physical-time core. Existing `readFormalMotionContext` re-reads the real CID, integer generation, epoch, world/processed frame and topology twice. The formal encounter owner uses server real-time duration/atomic movement, not accelerated calendar increments, and never authorizes browser coordinates, an arbitrary identity or presence. Do not deploy the old whole R351 module or mechanically impose the 1.5× dual phase protocol on existing real-time movement.

The still-live exact R797 protected GET, after initial authenticated current scene and a number of async reads, previously returned that response without re-confirming the original request's session or current scope. This source-only patch reuses the exact existing `readMotionContext` and `authorize(request,env)` immediately after the final private read; both must still agree on the current UID/CID/generation/epoch/worldVersion/processedMs/topology, current running clock with nondecreasing world/real time, and same active static revision fence where applicable. Failure returns only authorization or unavailable/stale-scope error, with no old position, NPC list, historical label or prior private recovery receipt. No additional path, session, permission or public fields; POST flow and existing owner write checks are untouched. A successful unchanged authoritative GET preserves its existing complete response, including the historical-only v2 label; #1209 static release remains default-off. This is a current authorized-read snapshot fence, not a claim that every independent real-time movement receipt or clock-internal revision is immutable at response dispatch.

## Exact isolated evidence

Validated read-only R797 active/latest identical `261978f8-07f0-49a1-a25f-e3ca23f9e348`. Actual in-memory module composition, unique three anchors and exact reverse. No production writes, no personal data read. Both exact compatible motion package candidates supported by the pure composer (not combined automatically with #1209 release):

```json
{
  "R797": {
    "stable": true,
    "version": "261978f8-07f0-49a1-a25f-e3ca23f9e348",
    "before": "4746f1ff240592f00a2d818ad584ca44727923d908251f1bd464fd3b0cd0962f",
    "after": "de80b21473f52d1f573e222ec3d28e2eda2660631bb455f1e9fe56a6b6cd8066",
    "inverse": true,
    "stage": "R797",
    "sourceOnly": true,
    "productionWrites": 0
  },
  "staticWiringCandidate": {
    "before": "6e53d8bf24866563d46c088a53b0e945e6cc97415656931cb869ca686d3d91e3",
    "after": "770e7464d54a6b35817dc7015464609f2c65cdb4ea65d97b8c2ffad7d5d93106",
    "inverse": true,
    "stage": "R797-static-wiring-candidate",
    "sourceOnly": true
  }
}
```

Ran the actual original R797 packed motion module and patched module functions in a separate JS isolate, injecting deterministic synthetic DB/provider callbacks only; the last private recovery read induces the change. Original actual functions returned 200 and a stale position/recovery record in all five changed cases; corrected functions refuse them without private result. Normal unchanged case remains 200. No production data is used. This is actual packed runtime code with synthetic dependencies, **not native D1 or actual browser verification**. Here `stalePosition` and `staleEncounter` indicate presence in the fixture's response, not a read of any real role. For static revision test R797 is supplied a future-shaped synthetic scope only; the original #1209 packed candidate is also replayed separately.

```json
{
  "none": {
    "before": {
      "status": 200,
      "stalePosition": true,
      "staleEncounter": true,
      "triggered": 1,
      "authCalls": 1,
      "sceneReads": 1
    },
    "after": {
      "status": 200,
      "stalePosition": true,
      "staleEncounter": true,
      "triggered": 1,
      "authCalls": 2,
      "sceneReads": 2
    }
  },
  "session": {
    "before": {
      "status": 200,
      "stalePosition": true,
      "staleEncounter": true,
      "triggered": 1,
      "authCalls": 1,
      "sceneReads": 1
    },
    "after": {
      "status": 401,
      "stalePosition": false,
      "staleEncounter": false,
      "error": "session-changed",
      "triggered": 1,
      "authCalls": 2,
      "sceneReads": 2
    }
  },
  "generation": {
    "before": {
      "status": 200,
      "stalePosition": true,
      "staleEncounter": true,
      "triggered": 1,
      "authCalls": 1,
      "sceneReads": 1
    },
    "after": {
      "status": 409,
      "stalePosition": false,
      "staleEncounter": false,
      "error": "scene-changed",
      "triggered": 1,
      "authCalls": 2,
      "sceneReads": 2
    }
  },
  "pause": {
    "before": {
      "status": 200,
      "stalePosition": true,
      "staleEncounter": true,
      "triggered": 1,
      "authCalls": 1,
      "sceneReads": 1
    },
    "after": {
      "status": 409,
      "stalePosition": false,
      "staleEncounter": false,
      "error": "scene-changed",
      "triggered": 1,
      "authCalls": 2,
      "sceneReads": 2
    }
  },
  "frame": {
    "before": {
      "status": 200,
      "stalePosition": true,
      "staleEncounter": true,
      "triggered": 1,
      "authCalls": 1,
      "sceneReads": 1
    },
    "after": {
      "status": 409,
      "stalePosition": false,
      "staleEncounter": false,
      "error": "scene-changed",
      "triggered": 1,
      "authCalls": 2,
      "sceneReads": 2
    }
  },
  "staticRevision": {
    "before": {
      "status": 200,
      "stalePosition": true,
      "staleEncounter": true,
      "triggered": 1,
      "authCalls": 1,
      "sceneReads": 1
    },
    "after": {
      "status": 409,
      "stalePosition": false,
      "staleEncounter": false,
      "error": "scene-changed",
      "triggered": 1,
      "authCalls": 2,
      "sceneReads": 2
    }
  }
}
```

Exact #1209 future compiled module proof: normal historical-only response still returns no historical target CID or position; same-hash revision or session change suppresses stale response.

```json
{
  "none": {
    "old": {
      "status": 200,
      "historical": {
        "status": "historical-position-reverification-required",
        "historicalOnly": true,
        "formalPresence": false,
        "authorizesMotion": false
      },
      "position": true,
      "pending": true,
      "changed": 1,
      "auth": 1,
      "check": 1
    },
    "next": {
      "status": 200,
      "historical": {
        "status": "historical-position-reverification-required",
        "historicalOnly": true,
        "formalPresence": false,
        "authorizesMotion": false
      },
      "position": true,
      "pending": true,
      "changed": 1,
      "auth": 2,
      "check": 2
    }
  },
  "revision": {
    "old": {
      "status": 200,
      "historical": {
        "status": "historical-position-reverification-required",
        "historicalOnly": true,
        "formalPresence": false,
        "authorizesMotion": false
      },
      "position": true,
      "pending": true,
      "changed": 1,
      "auth": 1,
      "check": 1
    },
    "next": {
      "status": 409,
      "position": false,
      "pending": false,
      "changed": 1,
      "auth": 2,
      "check": 2,
      "error": "scene-changed"
    }
  },
  "session": {
    "old": {
      "status": 200,
      "historical": {
        "status": "historical-position-reverification-required",
        "historicalOnly": true,
        "formalPresence": false,
        "authorizesMotion": false
      },
      "position": true,
      "pending": true,
      "changed": 1,
      "auth": 1,
      "check": 1
    },
    "next": {
      "status": 401,
      "position": false,
      "pending": false,
      "changed": 1,
      "auth": 2,
      "check": 2,
      "error": "session-changed"
    }
  }
}
```

Native test source included; actual native execution not completed because cloud environment went offline after exact production source hash verification (exec-server recovery timed out). Native Workerd D1 and browser remain required before deployment. Test purpose is exact original/next GET on two synthetic sessions/role generations, clock pause and world frame changes with genuine native fixture. Codes 401/409 must not include old positions/encounter receipts. No production test records, no new credentials, no authority expansion.

To reproduce once environment is available: save the exact reviewed R797 scene and motion mjs code to an isolated directory from the authorized release artifact, with pins above and scene SHA `5715b38922dab82f2e61c9579ccdab21ec47c655aea6134021692647fea93748`. Save the existing #1209 compiled motion to separate directory; then run

```sh
R797_FORMAL_MOTION_PACKED_DIR=/isolated/r797 \
R797_STATIC_MOTION_PACKED_DIR=/isolated/future \
R797_FORMAL_MOTION_NATIVE=1 \
node --test development/society/world63-formal-encounter-get-recheck.test.mjs
```

The test will skip when prerequisites are absent; do not count a skipped test as passed. Preserve original gate default-off. If a live GET release occurs first, the exact #1209 composer must be re-pinned to this additional reviewed read-only hunk rather than blindly reusing its original R797 motion hash. Conversely the supplied independent composer can apply after exact #1209 motion candidate. Sole release integrator must coordinate this ordering. No user identity or stored motion alteration, no schema, no new owner bindings or gate activation.
