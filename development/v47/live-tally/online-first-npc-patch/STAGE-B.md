# Private NPC online-first native release overlay

The directory mirrors the module basenames used by the separate Cloudflare
bundles. It is not by itself an enabled route or deployment recipe. This overlay
changes neither the original form entry nor ballot admission. Without a real
`xile_ref_station_v3_online_release` row and its same-transaction native
publication seal, the already deployed scheduled-before-opening rules remain
in force. No silent fallback to a legacy signature is permitted for a marker.

## Exact private links by bundle

- **Projection/authority**: `official-v3-projection-preparation-worker.mjs`,
  `official-v3-projection-preparation.mjs`, `official-r-launch-projection-v3.mjs`,
  `official-v3-station-index-builder.mjs`; preserve the independently maintained
  `C38V3NativePublicationSeal.readOnlineRelease`. Include the existing
  `c38-v3-source-station-seal.mjs` import if rebuilding the optional cache-aware
  compiler from the repository. The two new private authorities are
  `C38V3CrosswalkAuthority.readOnlinePin(id)` and
  `C38V3StationIndexAuthority.readOnlineCandidate(kind,id)` /
  `registerOnline(kind,id,proofs)`. `projectPart`, `missingParts` and
  `assemble` explicitly opt in using `{online:true}`.
- **Two role bundles**: exact independently bound directory and roll-witness
  signers call `attestOnline(kind,id)`; they have no generic signing method
  for this domain. Use `XILE_C38_V3_ONLINE_STATION_SIGNING='1'` only for
  this intended station-signing capability after authenticated end-to-end
  checks. The existing preopening methods keep their original guard.
- **Turnout worker**: overlay `official-c38-v3-turnout-preparation-worker.mjs`,
  `official-station-turnout-authority-v3.mjs`,
  `official-national-station-authority-v3.mjs`,
  `official-c38-release-source-v3.mjs`, and `c38-v3-turnout-coordinator.mjs`.
  Also include the three new `v3-online-station-*.mjs` runtime modules and
  `c38-v3-forecast-warehouse.mjs`. The physical queue still excludes completions
  at/after the originally signed cutoff, regardless of processing time.
- **Wall publication read worker**: overlay
  `official-c38-v3-wall-publication-read-worker.mjs`, the same authority and
  release sources, and the new station-evidence reader dependencies. It has no
  wall private key, no signing method, and no timeline preparation method.
- **Wall closure role**: overlay `wall-role.mjs` and
  `c38-v3-wall-closure.mjs`. It holds its own existing role key, reads the
  exact immutable native close and the signed evidence-backed station roots
  through `WALL_PUBLICATION`, reads the exact NPC timeline, uses actual
  primary D1 UTC, and refuses writes at/after that contest's authorization
  expiry. This does not change the fixed UTC ballot cutoff.
- **Certified publication**: overlay `publication.mjs` (deployment basename)
  and `c38-v3-forecast-warehouse.mjs`; alias `turnout-workflow.mjs` as
  `workflow.mjs` in the turnout workflow bundle only. The existing form flow
  must start the marker release's RESULTS as soon as it verifies native
  publication; TURNOUT waits for all three station evidence kinds. RESULTS
  puts native closure first, waits for the deterministic NPC timeline, checks
  the separate wall receipt, locks turnout, then verifies and publishes
  stations in small batches. A missing timeline or station is not an
  abstention or a zero result.

## Schema and checks

`v3-online-station-evidence.sql` before `v3-online-projection-gates.sql`.
The latter extends only projection/artifact insertion alternatives; it
references the existing exact historical-roster alias view and leaves that
view untouched. Evidence stores real signing times, rejects replacement even
with SQLite recursive triggers off, and remains private.

Tests in this directory use real Node 24 WebCrypto Ed25519 and SQLite fixtures
or the normal production algorithms on synthetic rows; they do not create
real polls or access production. Run from the repository root, using the
fixture-only overlay loader for tests whose import graph combines bundle and
base paths:

```
p=development/v47/live-tally/online-first-npc-patch
for f in "$p"/*.test.mjs "$p"/test-npc-background.mjs; do
  node --import "./$p/test-overlay-loader.mjs" "$f" || exit
done
```

Production acceptance still requires signed exact source custody, the broker
and signer capabilities, separately verified role/authority deployments, and
authorised per-contest data. Deploying inert code does not create or activate
a contest. Never use a test profile/certificate/ballot to claim production.
