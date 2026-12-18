# R136 Metro 2 → Silver Ginkgo 1: executable Chromium fixture

This is the `QA-METRO-SILVER` claim from #32. It is not a deployment or a live ride.
It drives the production-shaped Finder and game canvas with a fresh normal
role in a memory-only, loopback Worker. No official browser, accounts, service,
wallet, tickets, or production time. The harness neither creates received
passages nor substitutes DOM, route calculation, player input, or painted state.

## One invocation

Use Node 24+ and an installed Chromium (not a launcher with a missing binary).
Build a **local Worker MJS** using the release team's existing Worker packer
(the same bundle-type input as `tools/verify-world63-browser-one-navigation.mjs`).
Its input is R136 Git source `54c21074aa3a2de26297b827200d48522b43a1e2`
overlaid with the independent `41b3ab3` site code. Check the site-only diff
against that base; do not replace unrelated map changes if it doesn't apply.
In this disposable bundle only, replace the unique
`const r134MetroSilverTransferPilot=false;` with `=true;`. The tool checks
that the app indeed serves that enabled declaration. Keep the repository
default false and do not upload the local bundle. This is an R136 **Git**
fixture; a supplied bundle is not proof of the active Cloudflare bytes.

```sh
CITY_NATIONAL=1 XILE_QA_R136_BASE=54c21074aa3a2de26297b827200d48522b43a1e2 \
  node tools/r136-metro-silver-loopback.mjs /absolute/path/local-worker.mjs /absolute/path/chromium
```

The app bootstraps a fresh ordinary role with the established isolated Worker
schema and zero synthetic deposit; its accepted visual-return scope seeds only
the existing street camera cache, with the real exterior station entrance. The
client still walks through the actual gate, uses actual presence at (420,220),
and requests the real Metro 2 board/arrival actions. The isolated authoritative
clock runs at the same dual-phase rates; the adapter waits a real bounded
cycle (rather than faking departure/arrival or freezing the app). The receipts
are read from the Worker responses for the original service ID and role, not
synthesized by the harness. Only native presence and society `metro2/pulse/stride`
writes reach the local Worker. Bus boarding and all purchases are blocked at
the relay; the test asserts that the actual rendered control is not usable
before the bus reaches the curb, rather than silently succeeding on a write.

Forward: 喜乐市政厅 → 银杏路, same receipt, A entrance leads only by foot to
the authenticated Silver 1 right curb. Do not click bus boarding. Reverse:
银杏路 → 喜乐市政厅, metro-only filter, same receipt, correct A exit and no bus.
The bus not being in a docked window is an observed assertion: if the app
naturally reaches an open door first, report that observation and resample the
case rather than overriding bus movement. The run times out at the first
missing browser/Worker/route step.

Precheck performed in the seat: Node syntax and actual 127.0.0.1 socket with a
separate test endpoint: forwarding, captured exact receipt, per-role reset, and
payment/bus-write denial. The socket smoke is not real Worker or Chromium
execution. The cloud seat lacks a runnable Chromium binary, writeable tmp and a
prepared R136 local bundle; original Worker and CDP scenario remain unverified
there. No part is counted as official acceptance.
